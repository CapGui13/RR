let _popupTrapCleanup = null;
        let _popupOpener = null;

        const REDUCED_MOTION_MEDIA = window.matchMedia('(prefers-reduced-motion: reduce)');
        function prefersReducedMotion() {
            return REDUCED_MOTION_MEDIA.matches;
        }

        const _resizeImmediateHandlers = new Set();
        const _resizeDebouncedHandlers = new Set();
        let _resizeDebounceTimer = null;
        let _resizeTransitionTimer = null;

        function registerResizeHandler(handler, options = {}) {
            if (typeof handler !== 'function') return;
            if (options.immediate) _resizeImmediateHandlers.add(handler);
            else _resizeDebouncedHandlers.add(handler);
        }

        window.addEventListener('resize', function() {
            if (document.body) document.body.classList.add('no-transition');

            _resizeImmediateHandlers.forEach(function(handler) {
                try { handler(); } catch (error) { console.error('Erreur resize immédiat :', error); }
            });

            clearTimeout(_resizeDebounceTimer);
            _resizeDebounceTimer = setTimeout(function() {
                _resizeDebouncedHandlers.forEach(function(handler) {
                    try { handler(); } catch (error) { console.error('Erreur resize différé :', error); }
                });
            }, 80);

            clearTimeout(_resizeTransitionTimer);
            _resizeTransitionTimer = setTimeout(function() {
                if (document.body) document.body.classList.remove('no-transition');
            }, 100);
        }, { passive: true });

        function closePopup() {
            var popup = document.getElementById('welcomePopup');
            if (!popup) return;
            popup.classList.remove('active');
            popup.classList.add('closing');
            setModalA11yState(popup, false);
            if (_popupTrapCleanup) { _popupTrapCleanup(); _popupTrapCleanup = null; }
            const returnTarget = getFocusReturnTarget(_popupOpener, null);
            _popupOpener = null;
            if (returnTarget) returnTarget.focus({ preventScroll: true });
            setTimeout(function(){ if (popup.parentNode) popup.remove(); }, 300);
        }

        function showPopup() {
            var popup = document.getElementById('welcomePopup');
            if (!popup) return;
            popup.setAttribute('role', 'dialog');
            popup.setAttribute('aria-modal', 'true');
            popup.setAttribute('aria-label', 'Annonce du club');
            _popupOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            setModalA11yState(popup, true);
            popup.classList.remove('popup-hidden');
            popup.style.display = 'flex';
            requestAnimationFrame(function() {
                requestAnimationFrame(function() {
                    popup.classList.add('active');
                    setTimeout(() => { _popupTrapCleanup = trapFocus(popup); }, 50);
                });
            });
        }

        // Popup désactivé
        // if (document.readyState === 'loading') {
        //     document.addEventListener('DOMContentLoaded', showPopup);
        // } else {
        //     showPopup();
        // }
    

        // Désactive la restauration native du scroll par le navigateur (mobile Safari/Chrome)
        if ('scrollRestoration' in history) {
            history.scrollRestoration = 'manual';
        }
        // Force le retour en haut au chargement et au refresh
        window.addEventListener('pageshow', function() {
            window.scrollTo(0, 0);
        });
    


document.getElementById('currentYear').textContent = new Date().getFullYear();

        // ================================================================
        // ╔══════════════════════════════════════════════════════════════╗
        // ║              CONFIGURATION DU SITE — À MODIFIER ICI         ║
        // ╚══════════════════════════════════════════════════════════════╝
        // Les données du club sont dans _data/club.json (source unique).
        // Jekyll les injecte dans le HTML et dans le bloc JSON rr-config.
        // ================================================================

        const CONFIG = JSON.parse(document.getElementById('rr-config').textContent);
    

        // === SCROLL-TO-TOP IN MODALS ===
        (function() {
            const scrollTopBtn = document.getElementById('modalScrollTop');
            if (!scrollTopBtn) return;

            // Scrollable containers to watch
            const scrollableSelectors = [
                '.dropdown-modal',
                '.contact-modal-content'
            ];

            function checkScroll(el) {
                if (el.scrollTop > 80) {
                    scrollTopBtn.classList.add('visible');
                } else {
                    scrollTopBtn.classList.remove('visible');
                }
            }

            scrollableSelectors.forEach(sel => {
                document.querySelectorAll(sel).forEach(el => {
                    el.addEventListener('scroll', () => checkScroll(el), { passive: true });
                });
            });

            scrollTopBtn.addEventListener('click', () => {
                // Find the visible scrollable container
                scrollableSelectors.forEach(sel => {
                    document.querySelectorAll(sel).forEach(el => {
                        if (el.scrollTop > 0) {
                            el.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                        }
                    });
                });
            });

            // Hide button when all modals close
            const observer = new MutationObserver(() => {
                const anyActive = document.querySelector('.dropdown-overlay.active, .contact-modal.active');
                if (!anyActive) scrollTopBtn.classList.remove('visible');
            });
            document.querySelectorAll('.dropdown-overlay, .contact-modal').forEach(el => {
                observer.observe(el, { attributes: true, attributeFilter: ['class'] });
            });
        })();

        // === DATE UTILITIES ===
        function formatDate(dateStr) {
            const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(String(dateStr).trim());
            if (!match) return new Date(NaN);
            const day = Number(match[1]), month = Number(match[2]), explicitYear = Number(match[3]);
            const validDate = year => {
                const date = new Date(year, month - 1, day);
                return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : new Date(NaN);
            };
            if (explicitYear) return validDate(explicitYear);

            const today = new Date();
            const currentMonth = today.getMonth();
            const currentYear = today.getFullYear();

            let dateYear = currentYear;
            if (currentMonth >= 8) {
                if (month - 1 < 8) dateYear = currentYear + 1;
            } else {
                if (month - 1 >= 8) dateYear = currentYear - 1;
            }

            return validDate(dateYear);
        }

        function isDatePassed(dateStr) {
            const date = formatDate(dateStr);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            date.setHours(0, 0, 0, 0);
            return date < today;
        }

        // Les actualités restent visibles jusqu'au 14e jour inclus.
        // Comparaison en jours calendaires pour éviter les écarts liés aux changements d'heure.
        function isNewsExpired(dateStr, today = new Date()) {
            if (!dateStr) return false;
            const date = formatDate(dateStr);
            if (!Number.isFinite(date.getTime())) return false;
            const dayKey = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
            return dayKey(today) - dayKey(date) > 14 * 86400000;
        }

        function visibleNews(news, today = new Date()) {
            const visible = news.flatMap(a => {
                if (a.type !== 'ateliers') return isNewsExpired(a.dateTri, today) ? [] : [a];
                const lignes = a.lignes || [];
                if (!lignes.length) return isNewsExpired(a.dateTri, today) ? [] : [a];
                const remaining = lignes.filter(l => !isNewsExpired(l.dateTri, today));
                return remaining.length ? [{ ...a, lignes: remaining }] : [];
            });

            // Au-delà de trois annonces, retirer les plus anciennes déjà passées.
            // Ne jamais retirer une annonce du jour, à venir ou sans date valide.
            const excess = visible.length - 3;
            if (excess <= 0) return visible;
            const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
            const expired = visible.map((a, index) => {
                const dates = a.type === 'ateliers' && a.lignes?.length
                    ? a.lignes.map(l => formatDate(l.dateTri).getTime())
                    : [formatDate(a.dateTri).getTime()];
                const lastDate = dates.every(Number.isFinite) ? Math.max(...dates) : NaN;
                return { index, lastDate };
            }).filter(a => a.lastDate < todayStart)
                .sort((a, b) => a.lastDate - b.lastDate || a.index - b.index);
            const hidden = new Set(expired.slice(0, excess).map(a => a.index));
            return visible.filter((a, index) => !hidden.has(index));
        }

        function updateDates() {
            // Mark past dates avec classe CSS
            document.querySelectorAll('[data-date]').forEach(el => {
                const past = isDatePassed(el.getAttribute('data-date'));
                el.classList.toggle('date-passee', past);
                if (past) {
                    el.style.textDecoration = '';
                    el.style.color = '';
                }
            });

            // Mark past events
            document.querySelectorAll('[data-event-date]').forEach(event => {
                event.classList.toggle('past', isDatePassed(event.getAttribute('data-event-date')));
            });

            highlightNextDates();
        }

        function highlightNextDates() {
            const infoBlocks = document.querySelectorAll('.info-block');
            let clubsBlock, provinceBlock;
            
            for (let block of infoBlocks) {
                const h3 = block.querySelector('h3');
                if (!h3) continue;
                if (h3.textContent.includes('Coupe des Clubs')) clubsBlock = block;
                if (h3.textContent.includes('Coupe de Provence')) provinceBlock = block;
            }

            [clubsBlock, provinceBlock].forEach(block => {
                if (!block) return;
                let found = false;
                for (let p of block.querySelectorAll('[data-date]')) {
                    const next = !found && !isDatePassed(p.getAttribute('data-date'));
                    p.classList.toggle('date-prochaine', next);
                    if (next) {
                        if (!p.querySelector('.badge-prochain')) {
                            const badge = document.createElement('span');
                            badge.className = 'badge-prochain';
                            badge.textContent = 'Prochain';
                            p.appendChild(badge);
                        }
                        found = true;
                    } else {
                        p.querySelectorAll('.badge-prochain').forEach(badge => badge.remove());
                    }
                }
            });
        }


        // === SCROLL LOCK ===
        //
        // Mécanisme voulu : quand une modale s'ouvre, le fond est verrouillé (pas de scroll
        // en arrière-plan). La scrollbar reste visible et devient grisée/inactive — c'est
        // intentionnel, grâce à :
        //   html { overflow-y: scroll; scrollbar-gutter: stable; }
        // Ces deux règles CSS empêchent le layout shift (saut de page) qui se produirait
        // si la scrollbar disparaissait à l'ouverture de la modale.
        //
        // ⚠️ COUPLAGE CRITIQUE avec le parallaxe header (updateParallax) :
        // Quand body passe en position:fixed, le navigateur déclenche un faux événement
        // "scroll" avec window.scrollY === 0. Sans protection, updateParallax() réinitialise
        // le translateY du logo à 0 → la carte du Roi, le BCRR et le titre "Bridge Club du
        // Roy René" sautent visuellement vers le haut.
        //
        // Solution : le flag _scrollLocked.
        //   - lockScroll() le passe à true AVANT de fixer le body.
        //   - unlockScroll() le repasse à false AVANT de restaurer la position.
        //   - updateParallax() sort immédiatement si _scrollLocked === true,
        //     ignorant ainsi le faux scroll déclenché par position:fixed.
        //
        // Ne pas supprimer _scrollLocked ni le check dans updateParallax sans remplacer
        // ce mécanisme, sous peine de réintroduire le saut du header à l'ouverture des modales.

        let _scrollY = 0;
        let _scrollLocked = false; // ← voir commentaire ci-dessus, couplé à updateParallax()
        let _scrollLockDepth = 0; // Supporte les modales imbriquées (galerie + lightbox/admin).
        let _scrollFixedForLock = false; // Mémoriser le mode au verrouillage, même si l'écran pivote.

        function _preventScroll(e) {
            if (e.target.closest('.dropdown-modal, .lightbox, .contact-modal')) return;
            e.preventDefault();
        }

        function lockScroll() {
            _scrollLockDepth += 1;
            // Le premier verrou fait le travail DOM. Les suivants ne font qu'incrémenter
            // le compteur afin qu'une sous-modale ne déverrouille pas son parent.
            if (_scrollLockDepth > 1) return;

            _scrollY = window.scrollY;
            _scrollLocked = true;
            window._scrollLocked = true;
            window.addEventListener('wheel', _preventScroll, { passive: false });
            window.addEventListener('touchmove', _preventScroll, { passive: false });
            // Sur mobile (≤480px) : _preventScroll suffit, pas de modification DOM
            // (position:fixed sur body et overflow:hidden sur html causent un zoom du fond)
            _scrollFixedForLock = window.innerWidth > 480;
            if (_scrollFixedForLock) {
                document.body.style.position = 'fixed';
                document.body.style.top = `-${_scrollY}px`;
                document.body.style.width = '100%';
                // Tablette : bloquer le scroll latéral du body
                document.body.style.overflowX = 'hidden';
            }
        }

        function unlockScroll() {
            if (_scrollLockDepth === 0) return;
            _scrollLockDepth -= 1;
            if (_scrollLockDepth > 0) return;

            _scrollLocked = false;
            window._scrollLocked = false;
            window.removeEventListener('wheel', _preventScroll);
            window.removeEventListener('touchmove', _preventScroll);
            if (_scrollFixedForLock) {
                _scrollFixedForLock = false;
                document.body.style.position = '';
                document.body.style.top = '';
                document.body.style.width = '';
                document.body.style.overflowX = '';
                window.scrollTo(0, _scrollY);
            }
        }

        // === MODAL ACCESSIBILITY STATE ===
        // Closed dialogs stay out of the accessibility tree and keyboard navigation.
        function setModalA11yState(element, isOpen) {
            if (!element) return;
            element.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
            if (isOpen) element.removeAttribute('inert');
            else element.setAttribute('inert', '');
        }

        function getFocusReturnTarget(preferred, fallback) {
            if (preferred && preferred.isConnected && typeof preferred.focus === 'function') return preferred;
            if (fallback && fallback.isConnected && typeof fallback.focus === 'function') return fallback;
            return null;
        }

        // === FOCUS TRAP ===
        // Keeps keyboard focus inside an active modal.
        // Returns a cleanup function to call when the modal closes.
        function trapFocus(container) {
            const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
            function getFocusable() {
                return Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => {
                    if (el.tabIndex < 0 || el.disabled || el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
                    const style = window.getComputedStyle(el);
                    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
                });
            }

            // Focus the first focusable element (e.g. close button)
            const first = getFocusable()[0];
            if (first) first.focus({ preventScroll: true });

            function onKeyDown(e) {
                if (e.key !== 'Tab') return;
                const focusable = getFocusable();
                if (!focusable.length) { e.preventDefault(); return; }
                const firstEl = focusable[0];
                const lastEl = focusable[focusable.length - 1];
                if (e.shiftKey) {
                    if (document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
                } else {
                    if (document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
                }
            }

            container.addEventListener('keydown', onKeyDown);
            return function cleanup() { container.removeEventListener('keydown', onKeyDown); };
        }

        // === OVERLAY MANAGEMENT ===
        const _overlayCleanup = {};
        const _overlayFocusTimers = {};
        const _overlayCloseTimers = {};
        const _overlayOpener = {};

        let _locationMapConnectionPrepared = false;

        function prepareLocationMapConnection() {
            if (_locationMapConnectionPrepared) return;
            const mapIframe = document.querySelector('#locationDropdown iframe[data-src]');
            if (!mapIframe) return;
            const link = document.createElement('link');
            link.rel = 'preconnect';
            link.href = new URL(mapIframe.dataset.src).origin;
            document.head.appendChild(link);
            _locationMapConnectionPrepared = true;
        }

        function loadLocationMap() {
            const mapIframe = document.querySelector('#locationDropdown iframe[data-src]');
            if (!mapIframe) return;
            // Le chargement à la demande est déjà assuré par data-src.
            // Une fois la modale ouverte, ne plus différer le chargement natif.
            mapIframe.setAttribute('loading', 'eager');
            mapIframe.src = mapIframe.dataset.src;
            mapIframe.removeAttribute('data-src');
        }

        // La carte reste chargée uniquement à l'ouverture de « Nous trouver ».
        // Préparer la connexion seulement sur un signe d'intérêt pour ce bouton.

        function toggleOverlay(id) {
            const overlay = document.getElementById(id);
            const btn = document.querySelector(`[data-overlay="${id}"]`);
            if (!overlay) return;
            clearTimeout(_overlayFocusTimers[id]);
            clearTimeout(_overlayCloseTimers[id]);

            if (overlay.classList.contains('active')) {
                overlay.classList.remove('active');
                overlay.classList.add('closing');
                setModalA11yState(overlay, false);
                _overlayCloseTimers[id] = setTimeout(() => overlay.classList.remove('closing'), 300);
                unlockScroll();
                if (_overlayCleanup[id]) { _overlayCleanup[id](); delete _overlayCleanup[id]; }
                if (btn) { btn.classList.remove('nav-active'); btn.setAttribute('aria-expanded', 'false'); }
                const form = document.getElementById('contactForm');
                if (form) clearContactFormValidation(form);
                const returnTarget = getFocusReturnTarget(_overlayOpener[id], btn);
                delete _overlayOpener[id];
                if (returnTarget) returnTarget.focus({ preventScroll: true });
            } else {
                _overlayOpener[id] = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                setModalA11yState(overlay, true);
                overlay.classList.remove('closing');
                overlay.classList.add('active');
                lockScroll();
                const modal = overlay.querySelector('.dropdown-modal');
                if (modal) modal.scrollTop = 0;
                if (btn) { btn.classList.add('nav-active'); btn.setAttribute('aria-expanded', 'true'); }

                if (id === 'galleryDropdown') {
                    filterGallery('all');
                    if (!galleryLoaded) loadGalleryPublic().then(() => initGallery());
                }

                // Charger la carte immédiatement lors de la première ouverture.
                if (id === 'locationDropdown') {
                    loadLocationMap();
                }

                // Activate focus trap after a short delay to let the modal render
                _overlayFocusTimers[id] = setTimeout(() => {
                    if (overlay.classList.contains('active') &&
                        !document.getElementById('lightbox')?.classList.contains('active')) {
                        _overlayCleanup[id] = trapFocus(overlay);
                    }
                }, 50);
            }
        }

        // === CONTACT MANAGEMENT ===
        let _contactTrapCleanup = null;
        let _contactOpener = null;

        function setContactFormStatus(message, isError) {
            const status = document.getElementById('contactFormStatus');
            if (!status) return;
            status.textContent = message || '';
            status.classList.toggle('is-error', Boolean(isError));
        }

        function setFieldValidationState(el, errEl, isValid, message) {
            if (!el) return;
            el.classList.toggle('invalid', !isValid);
            el.classList.toggle('valid', isValid && !!el.value.trim());
            el.setAttribute('aria-invalid', isValid ? 'false' : 'true');
            if (errEl) errEl.textContent = isValid ? '' : (message || '');
        }

        function clearContactFormValidation(form) {
            ['name', 'phone', 'email', 'message'].forEach((name) => {
                const el = form.elements[name];
                if (!el) return;
                el.classList.remove('invalid', 'valid');
                el.setAttribute('aria-invalid', 'false');
            });
            ['err-name', 'err-phone', 'err-email', 'err-message'].forEach((id) => {
                const errEl = document.getElementById(id);
                if (errEl) errEl.textContent = '';
            });
            setContactFormStatus('', false);
        }

        function toggleContact() {
            const modal = document.getElementById('contactModal');
            const panel = document.getElementById('contactInfoPanel');
            const btn = document.querySelector('[data-overlay="contactModal"]');

            if (modal.classList.contains('active')) {
                modal.classList.remove('active');
                modal.classList.add('closing');
                panel.classList.remove('active');
                setModalA11yState(modal, false);
                setModalA11yState(panel, false);
                setTimeout(() => modal.classList.remove('closing'), 300);
                unlockScroll();
                if (_contactTrapCleanup) { _contactTrapCleanup(); _contactTrapCleanup = null; }
                if (btn) { btn.classList.remove('nav-active'); btn.setAttribute('aria-expanded', 'false'); }
                const form = document.getElementById('contactForm');
                if (form) clearContactFormValidation(form);
                const returnTarget = getFocusReturnTarget(_contactOpener, btn);
                _contactOpener = null;
                if (returnTarget) returnTarget.focus({ preventScroll: true });
            } else {
                _contactOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                setModalA11yState(modal, true);
                setModalA11yState(panel, true);
                modal.classList.remove('closing');
                modal.classList.add('active');
                panel.classList.add('active');
                lockScroll();
                const modalContent = modal.querySelector('.contact-modal-content');
                if (modalContent) modalContent.scrollTop = 0;
                if (btn) { btn.classList.add('nav-active'); btn.setAttribute('aria-expanded', 'true'); }
                setTimeout(() => { if (modal.classList.contains('active') && !_contactTrapCleanup) _contactTrapCleanup = trapFocus(modal); }, 50);
            }
        }

        // === FORM HANDLING ===
        let contactSending = false;
        async function handleSubmit(e) {
            e.preventDefault();
            const form = e.target;
            const submitBtn = form.querySelector('.submit-btn');
            if (contactSending) return;
            const fallbackLink = document.getElementById('contactMailFallback');
            if (fallbackLink) fallbackLink.hidden = true;

            // === 1. HONEYPOT — si le champ caché est rempli, c'est un bot ===
            if (form.elements['website'] && form.elements['website'].value !== '') {
                // Silence total : on fait semblant que ça marche
                showSuccessMessage('✓ Message envoyé avec succès !');
                form.reset();
                clearContactFormValidation(form);
                setContactFormStatus('Message envoyé avec succès.', false);
                return;
            }

            // === 2. VALIDATION CÔTÉ CLIENT ===
            const fields = [
                {
                    el: form.elements['name'],
                    errId: 'err-name',
                    test: v => v.trim().length >= 2,
                    msg: 'Veuillez entrer votre nom et prénom.'
                },
                {
                    el: form.elements['phone'],
                    errId: 'err-phone',
                    test: v => (v.replace(/\D/g, '').length >= 10),
                    msg: 'Numéro invalide (min. 10 chiffres).'
                },
                {
                    el: form.elements['email'],
                    errId: 'err-email',
                    test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
                    msg: 'Adresse e-mail invalide.'
                },
                {
                    el: form.elements['message'],
                    errId: 'err-message',
                    test: v => v.trim().length >= 10,
                    msg: 'Le message doit faire au moins 10 caractères.'
                }
            ];

            let valid = true;
            let firstInvalidField = null;
            fields.forEach(({ el, errId, test, msg }) => {
                const errEl = document.getElementById(errId);
                const isValid = test(el.value);
                setFieldValidationState(el, errEl, isValid, msg);
                if (!isValid) {
                    valid = false;
                    if (!firstInvalidField) firstInvalidField = el;
                }
            });

            if (!valid) {
                setContactFormStatus('Le formulaire contient des erreurs. Vérifiez les champs indiqués.', true);
                if (firstInvalidField) firstInvalidField.focus();
                return;
            }

            setContactFormStatus('', false);
            // Effacer les erreurs résiduelles et feedback valid
            fields.forEach(({ el }) => el.classList.remove('valid'));

            // === 3. ANTI-DOUBLE-ENVOI ===
            contactSending = true;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Envoi en cours…';
            setContactFormStatus('Envoi en cours…', false);

            // === 4. ENVOI ===
            const formData = new FormData(form);
            const jsonBody = {
                name:     formData.get('name'),
                phone:    formData.get('phone'),
                email:    formData.get('email'),
                message:  formData.get('message'),
                _subject: 'Nouveau message depuis le site du BCRR',
                _captcha: 'false'
            };

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15000);
            // Conserver les données du visiteur en cas d'échec ou de délai dépassé.
            try {
                const response = await fetch('https://formsubmit.co/ajax/royrenebridge@gmail.com', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify(jsonBody),
                    signal: controller.signal
                });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const data = await response.json();
                if (data.success !== 'true' && data.success !== true) throw new Error('Envoi non confirmé');
                const unchanged = ['name','phone','email','message'].every(key => form.elements[key].value === formData.get(key));
                if (unchanged) {
                    form.reset();
                    clearContactFormValidation(form);
                }
                showSuccessMessage('✓ Message envoyé avec succès !');
                setContactFormStatus(unchanged ? 'Message envoyé avec succès.' : 'Message initial envoyé. Vos nouvelles modifications sont conservées.', false);
            } catch (error) {
                console.error('Échec de confirmation de l’envoi :', error.name);
                const body = encodeURIComponent(
                    'Nom : ' + (form.elements.name.value || '') + '\n' +
                    'Téléphone : ' + (form.elements.phone.value || '') + '\n' +
                    'Email : ' + (form.elements.email.value || '') + '\n\n' +
                    (form.elements.message.value || '')
                );
                if (fallbackLink) {
                    fallbackLink.href = 'mailto:royrenebridge@gmail.com?subject=' +
                        encodeURIComponent('Message depuis le site BCRR') + '&body=' + body;
                    fallbackLink.hidden = false;
                }
                setContactFormStatus('L’envoi n’a pas pu être confirmé. Votre message est conservé. Vous pouvez réessayer ou utiliser votre messagerie.', true);
            } finally {
                clearTimeout(timer);
                contactSending = false;
                submitBtn.disabled = false;
                submitBtn.textContent = 'Envoyer';
            }
        }

        // Validation en temps réel — feedback immédiat dès que l'utilisateur quitte un champ
        document.addEventListener('DOMContentLoaded', function() {
            const form = document.getElementById('contactForm');
            if (!form) return;
            form.addEventListener('input', () => {
                const link = document.getElementById('contactMailFallback');
                if (link) link.hidden = true;
            });
            const realTimeRules = [
                { name: 'name',    errId: 'err-name',    test: v => v.trim().length >= 2,                             msg: 'Veuillez entrer votre nom et prénom.' },
                { name: 'phone',   errId: 'err-phone',   test: v => (v.replace(/\D/g, '').length >= 10),             msg: 'Numéro invalide (min. 10 chiffres).' },
                { name: 'email',   errId: 'err-email',   test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),  msg: 'Adresse e-mail invalide.' },
                { name: 'message', errId: 'err-message', test: v => v.trim().length >= 10,                            msg: 'Le message doit faire au moins 10 caractères.' }
            ];
            realTimeRules.forEach(({ name, errId, test, msg }) => {
                const el = form.elements[name];
                const errEl = document.getElementById(errId);
                if (!el || !errEl) return;
                el.addEventListener('blur', function() {
                    if (el.value === '') {
                        el.classList.remove('invalid', 'valid');
                        el.setAttribute('aria-invalid', 'false');
                        errEl.textContent = '';
                        return;
                    }
                    setFieldValidationState(el, errEl, test(el.value), msg);
                });
                el.addEventListener('input', function() {
                    if (el.classList.contains('invalid') && test(el.value)) {
                        setFieldValidationState(el, errEl, true, '');
                    }
                    if (el.value === '') {
                        el.classList.remove('invalid', 'valid');
                        el.setAttribute('aria-invalid', 'false');
                        errEl.textContent = '';
                    }
                });
            });
        });
        
        function showSuccessMessage(text = '✓ Message envoyé avec succès !') {
            const message = document.createElement('div');
            message.className = 'success-message';
            message.textContent = text;
            message.setAttribute('role', 'status');
            message.setAttribute('aria-live', 'polite');
            document.body.appendChild(message);
            
            setTimeout(() => message.remove(), 3000);
        }

        // === CLICK OUTSIDE HANDLING ===
        document.addEventListener('click', (e) => {
            const overlays = ['locationDropdown', 'equipeDropdown', 'tarifsDropdown', 'galleryDropdown', 'adminPanel'];
            
            overlays.forEach(overlayId => {
                const overlay = document.getElementById(overlayId);
                if (!overlay || !overlay.classList.contains('active')) return;
                
                if (e.target === overlay) {
                    toggleOverlay(overlayId);
                }
            });

            // Contact modal — fermeture au clic sur le fond
            const modal = document.getElementById('contactModal');
            if (modal && modal.classList.contains('active')) {
                if (e.target === modal) {
                    toggleContact();
                }
            }
        });

        function bindMainUiActions() {
            document.querySelectorAll('.nav-card button[data-overlay]').forEach((btn) => {
                if (btn.getAttribute('data-overlay') === 'locationDropdown') {
                    btn.addEventListener('pointerenter', prepareLocationMapConnection, { passive: true });
                    btn.addEventListener('focus', prepareLocationMapConnection);
                    btn.addEventListener('pointerdown', prepareLocationMapConnection, { passive: true });
                }
                btn.addEventListener('click', function() {
                    const overlayId = btn.getAttribute('data-overlay');
                    if (!overlayId) return;
                    if (overlayId === 'contactModal') {
                        toggleContact();
                    } else {
                        toggleOverlay(overlayId);
                    }
                });
            });

            document.querySelectorAll('[data-close-overlay]').forEach((btn) => {
                btn.addEventListener('click', function() {
                    const overlayId = btn.getAttribute('data-close-overlay');
                    if (overlayId) toggleOverlay(overlayId);
                });
            });

            document.querySelectorAll('[data-contact-toggle]').forEach((btn) => {
                btn.addEventListener('click', function() {
                    toggleContact();
                });
            });

            const popup = document.getElementById('welcomePopup');
            if (popup) {
                popup.addEventListener('click', function(e) {
                    if (e.target === popup) closePopup();
                });
            }

            const popupClose = document.getElementById('welcomePopupClose');
            if (popupClose) popupClose.addEventListener('click', closePopup);

            const contactForm = document.getElementById('contactForm');
            if (contactForm) {
                contactForm.addEventListener('submit', handleSubmit);
            }
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bindMainUiActions);
        } else {
            bindMainUiActions();
        }

        // === POPUP ACCUEIL ===
        // closePopup défini dans le <head>


        // ================================================================
        // RENDU DEPUIS CONFIG — Ne pas modifier cette section
        // ================================================================
        function renderNews() {
            // --- ACTUALITÉS ---
            const actContainer = document.getElementById('actualites-container');
            if (actContainer) {
                // Événements à venir : du plus proche au plus éloigné.
                // Événements passés : du plus récent au plus ancien.
                const newsSortKey = a => {
                    const dates = (a.type === 'ateliers' ? (a.lignes || []).map(l => l.dateTri) : [a.dateTri])
                        .filter(Boolean)
                        .map(dateTri => ({ date: formatDate(dateTri), past: isDatePassed(dateTri) }))
                        .filter(d => Number.isFinite(d.date.getTime()));
                    const upcoming = dates.filter(d => !d.past);
                    if (upcoming.length) return [0, Math.min(...upcoming.map(d => d.date.getTime()))];
                    if (dates.length) return [1, -Math.max(...dates.map(d => d.date.getTime()))];
                    return [2, 0];
                };
                const sortedNews = visibleNews(CONFIG.actualites).sort((a, b) => {
                    const [groupA, dateA] = newsSortKey(a);
                    const [groupB, dateB] = newsSortKey(b);
                    return groupA - groupB || dateA - dateB;
                });
                const hasUpcomingNews = sortedNews.some(a => newsSortKey(a)[0] === 0);
                const newsHtml = sortedNews.map(a => {
                    if (a.type === 'ateliers') {
                        const lignes = (a.lignes || []).map(l => `
                            <li class="atelier-line" data-event-date="${escapeHtml(l.dateTri)}">
                                <span class="atelier-date">${escapeHtml(l.dateAffichee)} :</span>
                                <span class="atelier-theme">${escapeHtml(l.description)}</span>
                            </li>
                        `).join('');

                        const intro = (a.introLignes || []).map(line => `<span>${escapeHtml(line)}</span>`).join('');

                        return `<div class="event-item ateliers-item">
                            <h4>${escapeHtml(a.titre)}</h4>
                            <p class="atelier-intro">${intro}</p>
                            <ul class="atelier-list">${lignes}</ul>
                        </div>`;
                    }

                    const detail = a.detail ? `<p class="event-detail${a.variant === 'festival-highlight' ? ' event-detail-emphasis' : ''}">${escapeHtml(a.detail)}</p>` : '';
                    const note = a.note ? `<p><strong>${escapeHtml(a.note)}</strong></p>` : '';
                    const inscriptions = a.inscriptions?.length ? `
                        <div class="festival-registration" aria-label="Inscriptions au Festival">
                            ${a.inscriptions.map(lien => `<a class="festival-registration-link" href="${escapeHtml(lien.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lien.label)}</a>`).join('')}
                        </div>` : '';
                    const descriptionClass = a.variant === 'festival-highlight' ? ' class="event-title"' : '';
                    const posterSrc = a.image
                        ? a.image + (a.image.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(window.RR_BUILD || '0')
                        : '';
                    const visual = a.image ? `
                        <a class="event-visual-link" href="${escapeHtml(posterSrc)}" data-event-poster="${escapeHtml(posterSrc)}" data-event-poster-alt="${escapeHtml(a.imageAlt || a.description)}" aria-label="Voir l’affiche du Festival en grand">
                            <img class="event-visual" src="${escapeHtml(posterSrc)}" alt="${escapeHtml(a.imageAlt || a.description)}" loading="lazy" decoding="async">
                            <span class="event-visual-cta">Voir l’affiche</span>
                        </a>` : '';
                    const dateClass = a.dateRouge ? ' class="event-date-red"' : '';
                    const itemClasses = ['event-item'];
                    if (a.image) itemClasses.push('event-item-with-visual');
                    if (a.variant) itemClasses.push(a.variant);
                    return `<div class="${itemClasses.join(' ')}" data-event-date="${escapeHtml(a.dateTri)}">
                        <div class="event-item-copy">
                            <h4${dateClass}>${escapeHtml(a.dateAffichee)}</h4>
                            <p${descriptionClass}>${escapeHtml(a.description)}</p>${detail}${note}${inscriptions}
                        </div>${visual}
                    </div>`;
                }).join('');
                releaseThumbnailObservers(actContainer);
                const galleryHtml = `
                    <section id="newsPhotoPreview" class="news-photo-preview" aria-label="Galerie" hidden>
                        <h3 id="newsGalleryTitle" class="section-title news-recent-title" hidden>Galerie</h3>
                        <div id="newsPhotoGrid" class="news-photo-grid"></div>
                        <button type="button" id="newsPhotoAll" class="news-photo-all">Voir toute la galerie <span aria-hidden="true">→</span></button>
                    </section>`;
                const recentHtml = `
                    <section id="newsRecent" class="news-recent">
                        ${newsHtml ? '<h3 id="newsRecentTitle" class="section-title news-recent-title" hidden>Actualités</h3>' + newsHtml : '<p id="newsEmpty">Aucune actualité pour le moment.</p>'}
                    </section>`;
                actContainer.dataset.upcomingNews = String(hasUpcomingNews);
                actContainer.innerHTML = hasUpcomingNews ? recentHtml + galleryHtml : galleryHtml + recentHtml;
                renderNewsPhotoPreview();
                if (!galleryLoaded) {
                    loadGalleryPublic().then(() => initGallery());
                }
                // Affiches des événements : ouverture en surimpression sur la page, sans nouvel onglet.
                if (actContainer.dataset.posterBound) return;
                actContainer.dataset.posterBound = '1';
                const posterModal = document.getElementById('eventPosterModal');
                const posterImg = document.getElementById('eventPosterImg');
                const posterClose = document.getElementById('eventPosterClose');
                let posterOpener = null;
                let posterTrapCleanup = null;
                let posterFocusTimer = null;
                let posterCloseTimer = null;

                const closeEventPoster = () => {
                    if (!posterModal || !posterModal.classList.contains('active')) return;
                    clearTimeout(posterFocusTimer);
                    clearTimeout(posterCloseTimer);
                    posterModal.classList.remove('active');
                    posterModal.classList.add('closing');
                    setModalA11yState(posterModal, false);
                    unlockScroll();
                    if (posterTrapCleanup) { posterTrapCleanup(); posterTrapCleanup = null; }
                    const returnTarget = getFocusReturnTarget(posterOpener, null);
                    posterOpener = null;
                    if (returnTarget) returnTarget.focus({ preventScroll: true });
                    posterCloseTimer = setTimeout(() => posterModal.classList.remove('closing'), 250);
                };

                document.addEventListener('click', (event) => {
                        const link = event.target.closest('[data-event-poster]');
                        if (!link || !posterModal || !posterImg || event.defaultPrevented ||
                            event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                        event.preventDefault();
                        if (posterModal.classList.contains('active')) return;
                        clearTimeout(posterCloseTimer);
                        clearTimeout(posterFocusTimer);
                        posterOpener = link;
                        posterImg.src = link.getAttribute('data-event-poster') || '';
                        posterImg.alt = link.getAttribute('data-event-poster-alt') || 'Affiche de l’événement';
                        posterModal.setAttribute('aria-label', posterImg.alt);
                        setModalA11yState(posterModal, true);
                        posterModal.classList.remove('closing');
                        posterModal.classList.add('active');
                        lockScroll();
                        posterFocusTimer = setTimeout(() => {
                            if (!posterModal.classList.contains('active')) return;
                            posterClose?.focus({ preventScroll: true });
                            posterTrapCleanup = trapFocus(posterModal);
                        }, 50);
                });

                posterClose?.addEventListener('click', closeEventPoster);
                posterModal?.addEventListener('click', (event) => {
                    if (event.target === posterModal) closeEventPoster();
                });
                document.addEventListener('keydown', (event) => {
                    if (event.key === 'Escape' && posterModal?.classList.contains('active')) closeEventPoster();
                });
            }

        }

        function localNewsDay() {
            const now = new Date();
            return [now.getFullYear(), now.getMonth(), now.getDate()].join('-');
        }

        function startNewsDateRefresh() {
            let day = localNewsDay();
            const check = () => {
                const next = localNewsDay();
                if (day === next) return;
                // Ne pas reconstruire une galerie ouverte ou une affiche pendant la consultation.
                if (document.getElementById('lightbox')?.classList.contains('active') ||
                    document.getElementById('eventPosterModal')?.classList.contains('active')) return;
                day = next;
                renderNews();
                updateDates();
            };
            setInterval(check, 60000);
            document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
        }

        function renderFromConfig() {

            // --- COURS ---
            const coursContainer = document.getElementById('cours-container');
            if (coursContainer) {
                const repriseEl = document.getElementById('cours-reprise');
                if (repriseEl) repriseEl.textContent = CONFIG.reprise;

                // Organisation par jour puis par créneau horaire.
                // Les enseignants restent une information secondaire dans chaque cours.
                const dayOrder = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
                const groupedCourses = {};

                CONFIG.enseignants.forEach(ens => {
                    ens.cours.forEach(c => {
                        c.horaires.forEach(h => {
                            if (!groupedCourses[h.jour]) groupedCourses[h.jour] = {};
                            if (!groupedCourses[h.jour][h.heure]) groupedCourses[h.jour][h.heure] = [];
                            groupedCourses[h.jour][h.heure].push({
                                niveau: c.niveau,
                                enseignant: ens.nom,
                                programme: c.programme || null
                            });
                        });
                    });
                });

                const timeToMinutes = (label) => {
                    const match = String(label).match(/(\d{1,2})\s*h(?:\s*(\d{1,2}))?/i);
                    if (!match) return 9999;
                    return Number(match[1]) * 60 + Number(match[2] || 0);
                };

                const renderAtelierLine = (line, isNext = false) => {
                    const isPast = isDatePassed(line.dateTri);
                    const theme = line.inscriptionUrl && !isPast
                        ? `<a class="atelier-program-theme atelier-program-link" href="${escapeHtml(line.inscriptionUrl)}" target="_blank" rel="noopener noreferrer" aria-label="S’inscrire à l’atelier ${escapeHtml(line.description)} sur le site FFB">${escapeHtml(line.description)}<span class="atelier-link-icon" aria-hidden="true">↗</span></a>`
                        : `<span class="atelier-program-theme">${escapeHtml(line.description)}</span>`;
                    return `
                    <li class="atelier-program-line" data-event-date="${escapeHtml(line.dateTri)}">
                        <span class="atelier-program-date">${escapeHtml(line.dateAffichee)}</span>
                        ${theme}
                        ${isNext ? '<span class="atelier-next-label">Prochain</span>' : ''}
                    </li>`;
                };

                const renderAtelierProgramme = (programmeKey) => {
                    const programme = CONFIG[programmeKey];
                    const allLines = (programme?.lignes || []).slice()
                        .sort((a, b) => formatDate(a.dateTri) - formatDate(b.dateTri));
                    const upcoming = allLines.filter(line => !isDatePassed(line.dateTri));
                    const preview = upcoming.slice(0, 3);
                    const previewDates = new Set(preview.map(line => line.dateTri));
                    const remaining = upcoming.filter(line => !previewDates.has(line.dateTri));
                    const panelId = `atelier-program-full-${programmeKey}`;

                    const previewHtml = preview.length
                        ? preview.map((line, index) => renderAtelierLine(line, index === 0)).join('')
                        : '<li class="atelier-program-empty">Le programme des ateliers sera bientôt disponible.</li>';

                    return `<aside class="atelier-program-card" aria-label="Programme des ateliers d’enchères">
                        <h3>Ateliers à venir</h3>
                        <ul class="atelier-program-list">${previewHtml}</ul>
                        ${remaining.length ? `
                            <button type="button" class="atelier-program-toggle" aria-expanded="false" aria-controls="${escapeHtml(panelId)}">Voir les autres dates</button>
                            <div class="atelier-program-full" id="${escapeHtml(panelId)}" hidden>
                                <ul class="atelier-program-list">${remaining.map(line => renderAtelierLine(line)).join('')}</ul>
                            </div>` : ''}
                    </aside>`;
                };

                let html = '';
                dayOrder.forEach(day => {
                    const slots = groupedCourses[day];
                    if (!slots) return;

                    html += `<div class="course-day-section">`;
                    html += `<h3 class="course-day-title">${escapeHtml(day)}</h3>`;

                    Object.keys(slots)
                        .sort((a, b) => timeToMinutes(a) - timeToMinutes(b))
                        .forEach(time => {
                            const workshopCourse = slots[time].length === 1 && slots[time][0].programme ? slots[time][0] : null;
                            const singleCourseClass = slots[time].length === 1 && !workshopCourse ? ' single-course' : '';
                            const workshopClass = workshopCourse ? ' course-list-workshop' : '';

                            html += `<div class="course-timeslot">`;
                            html += `<div class="course-time">${escapeHtml(time)}</div>`;
                            html += `<div class="course-list${singleCourseClass}${workshopClass}">`;

                            slots[time].forEach(c => {
                                html += `<div class="info-block course-info${c.programme ? ' workshop-course-info' : ''}">`;
                                html += `<h3>${escapeHtml(c.niveau)}</h3>`;
                                html += `<p class="course-teacher">Avec <strong>${escapeHtml(c.enseignant)}</strong></p>`;
                                if (c.programme && CONFIG[c.programme]?.note) {
                                    const programme = CONFIG[c.programme];
                                    const pauseNote = programme.pauseNote ? `<span class="workshop-pause-note">${escapeHtml(programme.pauseNote)}</span>` : '';
                                    html += `<p class="workshop-course-note">${escapeHtml(programme.note)}${pauseNote}</p>`;
                                }
                                html += `</div>`;
                                if (c.programme) html += renderAtelierProgramme(c.programme);
                            });

                            html += `</div></div>`;
                        });

                    html += `</div>`;
                });

                coursContainer.innerHTML = html;

                coursContainer.querySelectorAll('.atelier-program-toggle').forEach(toggle => {
                    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
                    if (!panel) return;

                    const originalParent = panel.parentNode;
                    const originalNextSibling = panel.nextSibling;
                    const programmeCard = toggle.closest('.atelier-program-card');
                    let closeTimer = null;
                    let desktopTracking = false;
                    let desktopPositionRAF = null;
                    let closeEndHandler = null;

                    const cancelPendingClose = () => {
                        if (closeTimer) {
                            clearTimeout(closeTimer);
                            closeTimer = null;
                        }
                        if (closeEndHandler) {
                            panel.removeEventListener('transitionend', closeEndHandler);
                            closeEndHandler = null;
                        }
                        panel.classList.remove('is-closing');
                    };

                    const movePanelHome = () => {
                        if (panel.parentNode !== originalParent) {
                            originalParent.insertBefore(panel, originalNextSibling);
                        }
                        panel.classList.remove('atelier-program-full--portal');
                        panel.style.removeProperty('left');
                        panel.style.removeProperty('top');
                        panel.style.removeProperty('max-height');
                    };

                    const restorePanelHome = () => {
                        movePanelHome();
                        panel.classList.remove('is-open', 'is-closing');
                        panel.style.removeProperty('--atelier-panel-height');
                    };

                    const positionDesktopPanel = () => {
                        if (!programmeCard || panel.parentNode !== document.body) return;

                        const anchor = programmeCard.getBoundingClientRect();
                        const viewportPadding = 12;
                        const gap = 14;
                        const panelWidth = Math.min(390, window.innerWidth * 0.34);
                        const naturalLeft = anchor.right + gap;
                        const left = Math.min(
                            naturalLeft,
                            Math.max(viewportPadding, window.innerWidth - panelWidth - viewportPadding)
                        );
                        const top = Math.max(viewportPadding, Math.min(anchor.top, window.innerHeight - 190));
                        const availableHeight = Math.max(180, window.innerHeight - top - viewportPadding);

                        panel.style.left = `${Math.round(left)}px`;
                        panel.style.top = `${Math.round(top)}px`;
                        panel.style.maxHeight = `${Math.floor(availableHeight)}px`;
                    };

                    const scheduleDesktopPanelPosition = () => {
                        if (desktopPositionRAF !== null) return;
                        desktopPositionRAF = requestAnimationFrame(() => {
                            desktopPositionRAF = null;
                            positionDesktopPanel();
                        });
                    };

                    const startDesktopTracking = () => {
                        if (desktopTracking) return;
                        window.addEventListener('scroll', scheduleDesktopPanelPosition, { passive: true });
                        window.addEventListener('resize', scheduleDesktopPanelPosition, { passive: true });
                        desktopTracking = true;
                    };

                    const stopDesktopTracking = () => {
                        if (desktopTracking) {
                            window.removeEventListener('scroll', scheduleDesktopPanelPosition);
                            window.removeEventListener('resize', scheduleDesktopPanelPosition);
                            desktopTracking = false;
                        }
                        if (desktopPositionRAF !== null) {
                            cancelAnimationFrame(desktopPositionRAF);
                            desktopPositionRAF = null;
                        }
                    };

                    const hideWhenTransitionFinishes = (propertyName, fallbackMs, onDone) => {
                        cancelPendingClose();
                        panel.classList.add('is-closing');

                        const finish = () => {
                            if (closeEndHandler) {
                                panel.removeEventListener('transitionend', closeEndHandler);
                                closeEndHandler = null;
                            }
                            if (closeTimer) {
                                clearTimeout(closeTimer);
                                closeTimer = null;
                            }
                            panel.classList.remove('is-closing');
                            if (toggle.getAttribute('aria-expanded') === 'false') onDone();
                        };

                        closeEndHandler = (event) => {
                            if (event.target !== panel || event.propertyName !== propertyName) return;
                            finish();
                        };
                        panel.addEventListener('transitionend', closeEndHandler);
                        closeTimer = setTimeout(finish, fallbackMs);
                    };

                    toggle.addEventListener('click', () => {
                        const open = toggle.getAttribute('aria-expanded') !== 'true';
                        const desktopFlyout = window.matchMedia('(min-width: 1201px)').matches;

                        toggle.setAttribute('aria-expanded', String(open));
                        toggle.textContent = open ? 'Masquer les autres dates' : 'Voir les autres dates';
                        cancelPendingClose();

                        if (!desktopFlyout) {
                            stopDesktopTracking();
                            movePanelHome();

                            if (open) {
                                panel.hidden = false;
                                panel.classList.remove('is-open', 'is-closing');
                                panel.style.setProperty('--atelier-panel-height', `${panel.scrollHeight}px`);
                                void panel.offsetHeight;
                                requestAnimationFrame(() => panel.classList.add('is-open'));
                            } else {
                                panel.style.setProperty('--atelier-panel-height', `${panel.scrollHeight}px`);
                                void panel.offsetHeight;
                                panel.classList.remove('is-open');
                                hideWhenTransitionFinishes('max-height', 520, () => {
                                    panel.hidden = true;
                                    panel.style.removeProperty('--atelier-panel-height');
                                });
                            }
                            return;
                        }

                        if (open) {
                            panel.hidden = false;
                            panel.classList.remove('is-open', 'is-closing');
                            panel.classList.add('atelier-program-full--portal');
                            document.body.appendChild(panel);
                            positionDesktopPanel();
                            startDesktopTracking();
                            void panel.offsetWidth;
                            requestAnimationFrame(() => panel.classList.add('is-open'));
                        } else {
                            panel.classList.remove('is-open');
                            stopDesktopTracking();
                            hideWhenTransitionFinishes('transform', 430, () => {
                                panel.hidden = true;
                                restorePanelHome();
                            });
                        }
                    });

                    window.matchMedia('(min-width: 1201px)').addEventListener?.('change', () => {
                        if (toggle.getAttribute('aria-expanded') === 'true') {
                            toggle.setAttribute('aria-expanded', 'false');
                            toggle.textContent = 'Voir les autres dates';
                            cancelPendingClose();
                            stopDesktopTracking();
                            panel.hidden = true;
                            restorePanelHome();
                        }
                    });
                });
            }

            // --- TOURNOIS : Rondes de France ---
            const rdfHeure = document.getElementById('rdf-heure');
            const rdfJours = document.getElementById('rdf-jours');
            const rdfBtn   = document.getElementById('rdf-btn');
            if (rdfHeure) rdfHeure.textContent = CONFIG.rondesDeFrance.heure;
            if (rdfJours) rdfJours.textContent = CONFIG.rondesDeFrance.jours;
            if (rdfBtn)   rdfBtn.href = CONFIG.rondesDeFrance.inscriptionsUrl;

            // --- TOURNOIS : Coupes ---
            const renderCoupe = (dates, containerId) => {
                const el = document.getElementById(containerId);
                if (!el) return;
                el.innerHTML = dates.map(d => {
                    if (d.placeholder) return `<p>- ${escapeHtml(d.placeholder)}</p>`;
                    const dateTri = d.dateTri || d.date;
                    if (d.finale) return `<p data-date="${escapeHtml(dateTri)}"><strong>Finale : ${escapeHtml(d.date)}</strong></p>`;
                    return `<p data-date="${escapeHtml(dateTri)}">- ${escapeHtml(d.date)}</p>`;
                }).join('');
            };
            renderCoupe(CONFIG.coupeDesClubs,   'coupe-clubs-dates');
            renderCoupe(CONFIG.coupeDeProvence, 'coupe-provence-dates');

            renderNews();

            // --- TARIFS ---
            const t = CONFIG.tarifs;
            const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
            setT('tarif-licence',           t.licenceFFB);
            setT('tarif-cotis-indiv',       t.cotisationIndiv);
            setT('tarif-cotis-couple',      t.cotisationCouple);
            setT('tarif-table-membre',      t.droitTableMembre);
            setT('tarif-carnet-membre',     t.carnetMembre);
            setT('tarif-table-nonmembre',   t.droitTableNonMembre);
            setT('tarif-carnet-nonmembre',  t.carnetNonMembre);

            // --- ÉQUIPE ---
            const eq = CONFIG.equipe;
            const equipeIntro = document.getElementById('equipe-intro');
            if (equipeIntro) equipeIntro.textContent = `Entièrement composée de bénévoles, élus le ${eq.electionDate}, pour une durée de 4 ans.`;

            const bureauEl = document.getElementById('equipe-bureau');
            if (bureauEl) bureauEl.innerHTML = eq.bureau.map(m => `<p><strong>${escapeHtml(m.role)} :</strong> ${escapeHtml(m.nom)}</p>`).join('');

            const caEl = document.getElementById('equipe-ca');
            if (caEl) caEl.innerHTML = `<p><strong>Membres du bureau :</strong></p>` + eq.ca.map(m => `<p>${escapeHtml(m)}</p>`).join('');

            const ethEl = document.getElementById('equipe-ethique');
            if (ethEl) ethEl.innerHTML = `<p><strong>Présidée par :</strong> ${escapeHtml(eq.ethique.president)}</p>
                <p style="margin-top:1rem;"><strong>Assisté de :</strong></p>` +
                eq.ethique.membres.map(m => `<p>${escapeHtml(m)}</p>`).join('');
        }

        document.addEventListener('DOMContentLoaded', async () => {
            renderFromConfig();
            startNewsDateRefresh();

            initUploadListeners();
            updateDates();

            // Figer tous les éléments du header après leur animation d'apparition
            const animatedEls = [
                { sel: '.logo-img img',                          finalTransform: '', restoreTransition: 'transform 0.3s ease, box-shadow 0.3s ease' },
                { sel: '.logo-title',                            finalTransform: '', restoreTransition: 'none' },
                { sel: '.logo-subtitle-main',                    finalTransform: '', restoreTransition: 'none' },
                { sel: '.logo-right-inner',                      finalTransform: '', restoreTransition: 'none' },
                { sel: '.nav-facebook-wrap > .facebook-icon',    finalTransform: '', restoreTransition: 'none' },
            ];
            animatedEls.forEach(({ sel, finalTransform, restoreTransition }) => {
                const el = document.querySelector(sel);
                if (!el) return;
                if (prefersReducedMotion()) {
                    el.style.animation = 'none';
                    el.style.opacity = '1';
                    el.style.transform = finalTransform;
                    el.style.transition = 'none';
                    if (el.classList.contains('anim-pending')) el.classList.remove('anim-pending');
                    return;
                }
                el.addEventListener('animationend', () => {
                    if (el.classList.contains('anim-pending')) {
                        el.classList.remove('anim-pending');
                    } else {
                        el.style.animation = 'none';
                    }
                    el.style.opacity = '1';
                    el.style.transform = finalTransform;
                    el.style.transition = restoreTransition;
                }, { once: true });
            });

            // Nav : transition opacity, on coupe après
            const navEl = document.querySelector('.nav-card-container');
            if (navEl) {
                navEl.addEventListener('transitionend', () => {
                    navEl.style.transition = '';
                }, { once: true });
            }

            // === PARALLAXE HEADER ===
            //
            // Effet de parallaxe sur .logo-section (carte du Roi, BCRR, titre) :
            // translateY monte lentement (×0.25) et le logo devient transparent passé 220px.
            //
            // ⚠️ COUPLAGE CRITIQUE avec lockScroll / _scrollLocked :
            // position:fixed sur le body (posé par lockScroll) génère un faux événement
            // "scroll" avec window.scrollY === 0 côté navigateur. Sans le guard ci-dessous,
            // updateParallax() remettrait translateY à 0 → saut visible du header à chaque
            // ouverture de modale après avoir scrollé.
            //
            // Le guard `if (_scrollLocked) return;` est la seule protection contre ce bug.
            // Ne pas le supprimer. Ne pas remplacer updateParallax par une version qui
            // lirait window.scrollY sans ce check.
            //
            // updateParallax accepte aussi un paramètre forceScrollY (inutilisé en pratique
            // depuis l'ajout du flag, conservé pour usage éventuel).

            const logoSection = document.querySelector('.logo-section');
            const navCard = document.querySelector('.nav-card-container');

            let _parallaxRAF = null;
            let pendingParallaxY = 0;
            let lastParallaxY = null;
            function updateParallax(forceScrollY) {
                const isMobile = window.innerWidth <= 599;
                const isTablet = window.innerWidth >= 600 && window.innerWidth <= 1024;
                if (prefersReducedMotion() || isMobile || isTablet) {
                    if (_parallaxRAF !== null) cancelAnimationFrame(_parallaxRAF);
                    _parallaxRAF = null;
                    if (logoSection && lastParallaxY !== null) {
                        logoSection.style.transform = '';
                        logoSection.style.opacity = '';
                    }
                    lastParallaxY = null;
                    return;
                }
                // ⚠️ Guard anti-saut header : position:fixed déclenche un faux scroll à 0.
                // Sans ce return, le logo saute vers le haut à chaque ouverture de modale.
                if (_scrollLocked) return;
                pendingParallaxY = Math.min(220, Math.max(0, typeof forceScrollY === 'number' ? forceScrollY : window.scrollY));
                if (_parallaxRAF !== null || pendingParallaxY === lastParallaxY) return;
                _parallaxRAF = requestAnimationFrame(function() {
                    _parallaxRAF = null;
                    if (_scrollLocked || window.innerWidth <= 1024 || prefersReducedMotion()) return;
                    if (!logoSection || pendingParallaxY === lastParallaxY) return;
                    lastParallaxY = pendingParallaxY;
                    logoSection.style.transform = `translateY(${lastParallaxY * 0.25}px)`;
                    logoSection.style.opacity = Math.max(0, 1 - lastParallaxY / 220);
                });
            }

            window.addEventListener('scroll', updateParallax, { passive: true });
            // Recalcul différé via le répartiteur resize central.
            registerResizeHandler(updateParallax);

            // === BOUTON RETOUR EN HAUT ===
            const backToTop = document.getElementById('backToTop');

            let _scrollingToTop = false;

            let _scrollUIFrame = null;
            function updateScrollUI() {
                if (_scrollingToTop) return;
                if (_scrollUIFrame) return;
                _scrollUIFrame = requestAnimationFrame(() => {
                    _scrollUIFrame = null;
                    const scrollY = window.scrollY;
                    if (backToTop) {
                        if (scrollY > 300) {
                            backToTop.classList.add('visible');
                        } else {
                            backToTop.classList.remove('visible');
                        }
                    }
                });
            }

            window.addEventListener('scroll', updateScrollUI, { passive: true });

            if (backToTop) {
                backToTop.addEventListener('click', () => {
                    _scrollingToTop = true;
                    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                    setTimeout(() => {
                        _scrollingToTop = false;
                        backToTop.classList.remove('visible');
                    }, 800);
                });
            }

            // === SCROLL REVEAL ===
            const sectionCards = document.querySelectorAll('.section-card');
            sectionCards.forEach((el, i) => {
                if (i === 1) {
                    el.classList.add('reveal-down');
                } else {
                    el.classList.add('reveal');
                }
            });

            const revealEls = document.querySelectorAll('.section-card, .info-block, .event-item, .highlight');
            revealEls.forEach((el) => {
                if (!el.classList.contains('reveal') && !el.classList.contains('reveal-down')) {
                    el.classList.add('reveal');
                }
            });

            const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const el = entry.target;
                        observer.unobserve(el);

                        // Révèle l'élément lui-même
                        el.classList.add('visible');

                        // Révèle aussi tous les enfants reveal de cette section en cascade
                        const children = [...el.querySelectorAll('.reveal:not(.visible), .reveal-down:not(.visible)')];
                        children.forEach((child, idx) => {
                            observer.unobserve(child);
                            setTimeout(() => {
                                child.classList.add('visible');
                            }, Math.min(idx * 60, 300));
                        });
                    }
                });
            }, { threshold: 0.05 }) : { observe(el) { el.classList.add('visible'); }, unobserve() {} };

            // Lancer l'observer seulement quand le site est révélé
            window._startReveal = function() {
                const isSmallScreen = window.innerWidth <= 1024; // tablette + mobile

                const triggerAll = () => {
                    if (isSmallScreen) {
                        /*
                         * Sur tablette et mobile : révéler toutes les cards instantanément,
                         * sans stagger ni translateY (neutralisé en CSS via @media max-width:1024px).
                         * La nav étant dans le flux normal, le translateY provoquerait un
                         * layout shift visible. On passe directement à visible + content-reveal
                         * avec une simple transition d'opacité.
                         */
                        sectionCards.forEach((el) => {
                            el.classList.add('visible');
                            el.classList.add('content-reveal');
                        });
                        document.body.classList.add('logo-go');
                        revealEls.forEach(el => observer.observe(el));
                        return;
                    }

                    // Desktop : comportement original avec stagger
                    const CARD_STAGGER  = 200;
                    const CONTENT_DELAY = 350;
                    sectionCards.forEach((el, i) => {
                        const cardStart = i * CARD_STAGGER;
                        setTimeout(() => el.classList.add('visible'), cardStart);
                        setTimeout(() => el.classList.add('content-reveal'), cardStart + CONTENT_DELAY);
                    });

                    setTimeout(() => {
                        document.body.classList.add('logo-go');
                    }, 600);

                    revealEls.forEach(el => observer.observe(el));
                };
                // Les cartes mobiles sont déjà stables dans le flux : pas de délai artificiel.
                if (isSmallScreen || prefersReducedMotion()) triggerAll();
                else setTimeout(triggerAll, 250);

            };

            // Si on redimensionne vers mobile après que le site soit déjà révélé en desktop,
            // s'assurer que .mobile-revealed est bien appliqué.
            registerResizeHandler(function() {
                if (window.innerWidth <= 1024) {
                    const mainContainer = document.querySelector('.main-container');
                    if (mainContainer && !mainContainer.classList.contains('mobile-revealed')) {
                        mainContainer.classList.add('mobile-revealed');
                    }
                }
            });

            // Signale que _startReveal est prêt (pour le cas où le cover se charge avant DOMContentLoaded)
            document.dispatchEvent(new Event('_startRevealReady'));
        });
    

        // === ACCORDÉON MOBILE ===
        (function() {
            function isMobile() {
                return window.innerWidth <= 599;
            }

            const accordionMotions = new WeakMap();
            function cancelCardMotion(content) {
                const state = accordionMotions.get(content);
                if (!state) return;
                cancelAnimationFrame(state.frame);
                clearTimeout(state.timer);
                if (state.finish) content.removeEventListener('transitionend', state.finish);
                accordionMotions.delete(content);
            }

            function animateCard(card, open) {
                const content = card.querySelector('.card-content');
                const btn = card.querySelector('.section-card-toggle');
                const currentH = content.getBoundingClientRect().height;
                const currentPadding = getComputedStyle(content).paddingTop;
                cancelCardMotion(content);
                if (!open && content.contains(document.activeElement)) btn.focus({ preventScroll:true });
                card.classList.toggle('accordion-open', open);
                btn.setAttribute('aria-expanded', String(open));
                if (open) content.removeAttribute('inert');
                else content.setAttribute('inert', '');
                content.style.transition = 'none';
                content.style.overflow = 'hidden';
                content.style.maxHeight = 'none';
                content.style.paddingTop = open ? '18px' : '0px';
                const targetH = open ? content.scrollHeight : 0;
                if (prefersReducedMotion()) {
                    content.style.maxHeight = open ? 'none' : '0px';
                    content.style.overflow = open ? 'visible' : 'hidden';
                    return;
                }
                content.style.maxHeight = currentH + 'px';
                content.style.paddingTop = currentPadding;
                void content.offsetHeight;
                const state = { frame:0, timer:0, finish:null };
                accordionMotions.set(content,state);
                const finish = event => {
                    if (event && (event.target !== content || event.propertyName !== 'max-height')) return;
                    if (accordionMotions.get(content) !== state) return;
                    cancelCardMotion(content);
                    content.style.transition = '';
                    content.style.maxHeight = open ? 'none' : '0px';
                    content.style.paddingTop = open ? '18px' : '0px';
                    content.style.overflow = open ? 'visible' : 'hidden';
                };
                state.finish = finish;
                content.addEventListener('transitionend',finish);
                state.frame = requestAnimationFrame(() => {
                    content.style.transition = open
                        ? 'max-height 1.45s cubic-bezier(0.22, 1, 0.36, 1), padding-top 1.1s cubic-bezier(0.22, 1, 0.36, 1)'
                        : 'max-height 0.7s cubic-bezier(0.22, 1, 0.36, 1), padding-top 0.5s cubic-bezier(0.22, 1, 0.36, 1)';
                    content.style.maxHeight = targetH + 'px';
                    content.style.paddingTop = open ? '18px' : '0px';
                    state.timer = setTimeout(finish, open ? 1600 : 850);
                });
            }

            function openCard(card) { animateCard(card,true); }
            function closeCard(card) { animateCard(card,false); }

            function initAccordion() {
                if (!isMobile()) return;
                document.querySelectorAll('.section-card-toggle').forEach(function(btn) {
                    var card = btn.closest('.section-card');
                    var content = card.querySelector('.card-content');
                    if (content) {
                        if (card.classList.contains('accordion-open')) content.removeAttribute('inert');
                        else content.setAttribute('inert', '');
                    }
                    if (btn._accordionInit) return;
                    btn._accordionInit = true;

                    var _accStartX = 0, _accStartY = 0;
                    var _touchHandled = false;

                    btn.addEventListener('touchstart', function(e) {
                        var t = e.touches[0];
                        _accStartX = t.clientX;
                        _accStartY = t.clientY;
                        _touchHandled = false;
                    }, { passive: true });

                    btn.addEventListener('touchend', function(e) {
                        var t = e.changedTouches[0];
                        if (Math.abs(t.clientX - _accStartX) > 10 || Math.abs(t.clientY - _accStartY) > 10) return;
                        e.preventDefault();
                        _touchHandled = true;
                        var card = btn.closest('.section-card');
                        if (card.classList.contains('accordion-open')) {
                            closeCard(card);
                        } else {
                            openCard(card);
                        }
                    }, { passive: false });

                    // Fallback click pour appareils hybrides / DevTools mobile
                    btn.addEventListener('click', function() {
                        if (_touchHandled) { _touchHandled = false; return; }
                        var card = btn.closest('.section-card');
                        if (card.classList.contains('accordion-open')) {
                            closeCard(card);
                        } else {
                            openCard(card);
                        }
                    });
                });
            }

            function handleResize() {
                if (!isMobile()) {
                    document.querySelectorAll('.section-card').forEach(function(card) {
                        card.classList.remove('accordion-open');
                        var content = card.querySelector('.card-content');
                        if (content) {
                            cancelCardMotion(content);
                            content.removeAttribute('inert');
                            card.querySelector('.section-card-toggle')?.setAttribute('aria-expanded', 'false');
                            content.style.maxHeight = '';
                            content.style.padding = '';
                            content.style.overflow = '';
                            content.style.transition = '';
                        }
                    });
                } else {
                    initAccordion();
                }
            }

            // Fix : DOMContentLoaded ne se déclenche jamais si le script s'exécute après le parsing.
            // On vérifie readyState et on appelle directement si déjà chargé.
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initAccordion);
            } else {
                initAccordion();
            }
            registerResizeHandler(handleResize, { immediate: true });
        })();
    

        // === FIX TOUCH MOBILE — boutons de navigation ===
        // Certains mobiles ignorent onclick inline quand touch-action interfère.
        // On utilise touchend + preventDefault pour garantir le déclenchement.
        (function() {
            var TOUCH_MOVE_THRESHOLD = 10; // px — en dessous = tap, au dessus = scroll

            function bindNavButton(btn) {
                if (!btn) return;
                btn.style.touchAction = 'manipulation';

                var touchStartX = 0, touchStartY = 0;

                btn.addEventListener('touchstart', function(e) {
                    var t = e.touches[0];
                    touchStartX = t.clientX;
                    touchStartY = t.clientY;
                }, { passive: true });

                btn.addEventListener('touchend', function(e) {
                    var t = e.changedTouches[0];
                    var dx = Math.abs(t.clientX - touchStartX);
                    var dy = Math.abs(t.clientY - touchStartY);
                    if (dx > TOUCH_MOVE_THRESHOLD || dy > TOUCH_MOVE_THRESHOLD) return; // c'était un scroll
                    e.preventDefault();
                    e.stopPropagation();
                    var overlayId = btn.getAttribute('data-overlay');
                    if (!overlayId) return;
                    if (overlayId === 'contactModal') {
                        toggleContact();
                    } else {
                        toggleOverlay(overlayId);
                    }
                }, { passive: false });
            }

            function initNavTouch() {
                document.querySelectorAll('.nav-card button[data-overlay]').forEach(bindNavButton);
                // Bouton fermer dans la modale contact
                var closeContact = document.querySelector('#contactModal .close-btn');
                if (closeContact) {
                    closeContact.style.touchAction = 'manipulation';
                    var cStartX = 0, cStartY = 0;
                    closeContact.addEventListener('touchstart', function(e) {
                        var t = e.touches[0];
                        cStartX = t.clientX;
                        cStartY = t.clientY;
                    }, { passive: true });
                    closeContact.addEventListener('touchend', function(e) {
                        var t = e.changedTouches[0];
                        var dx = Math.abs(t.clientX - cStartX);
                        var dy = Math.abs(t.clientY - cStartY);
                        if (dx > TOUCH_MOVE_THRESHOLD || dy > TOUCH_MOVE_THRESHOLD) return;
                        e.preventDefault();
                        toggleContact();
                    }, { passive: false });
                }
            }

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initNavTouch);
            } else {
                initNavTouch();
            }
        })();
    

        /* Les transitions pendant resize sont gérées par le répartiteur central. */
    

        /* Empêche le hover CSS de "coller" pendant le scroll uniquement sur écrans tactiles. */
        (function() {
            var coarsePointer = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
            if (!coarsePointer) return;

            var scrollTimer;
            window.addEventListener('scroll', function() {
                document.body.classList.add('is-scrolling');
                clearTimeout(scrollTimer);
                scrollTimer = setTimeout(function() {
                    document.body.classList.remove('is-scrolling');
                }, 150);
            }, { passive: true });

        })();
    

        /* === CENTRAGE ADAPTATIF DU LOGO-TEXT ENTRE CARTE DU ROI ET BOUTON FB === */
        (function() {
            function isTablet() { return window.innerWidth >= 481 && window.innerWidth <= 1024; }

            function centerLogoText() {
                if (!isTablet()) return;
                var logoText = document.querySelector('.logo-text');
                var roi = document.querySelector('.logo-img');
                var fb = document.querySelector('.logo-right-inner a:first-child');
                var logoSection = document.querySelector('.logo-section');
                if (!logoText || !roi || !fb || !logoSection) return;
                var roiRect = roi.getBoundingClientRect();
                var fbRect = fb.getBoundingClientRect();
                var sectionRect = logoSection.getBoundingClientRect();
                var centerX = (roiRect.right + (fbRect.left + fbRect.width / 2)) / 2;
                var centerRelative = centerX - sectionRect.left;
                logoText.style.position = 'absolute';
                logoText.style.left = centerRelative + 'px';
                logoText.style.transform = 'translateX(-50%)';
                logoText.style.bottom = '0';
                logoText.style.textAlign = 'center';
                logoText.classList.add('positioned');
            }

            function reset() {
                var logoText = document.querySelector('.logo-text');
                if (logoText) {
                    logoText.style.position = '';
                    logoText.style.left = '';
                    logoText.style.transform = '';
                    logoText.style.bottom = '';
                    logoText.style.opacity = '';
                    logoText.classList.remove('positioned');
                }
            }

            const refreshTabletLogoText = () => {
                if (isTablet()) centerLogoText();
                else reset();
            };

            document.addEventListener('DOMContentLoaded', function() {
                refreshTabletLogoText();

                // Au tout premier affichage, le logo Comité peut ne pas encore avoir
                // sa largeur définitive. On recentre dès son chargement pour éviter
                // que « Bridge Club du Roy René » parte derrière le bouton Facebook.
                const committeeLogo = document.querySelector('.logo-right-inner img');
                if (committeeLogo && !committeeLogo.complete) {
                    committeeLogo.addEventListener('load', refreshTabletLogoText, { once: true });
                }

                if (document.fonts && document.fonts.ready) {
                    document.fonts.ready.then(refreshTabletLogoText).catch(() => {});
                }
            });

            window.addEventListener('load', refreshTabletLogoText, { once: true });
            registerResizeHandler(refreshTabletLogoText);
        })();
    

        /*
         * === BLOQUER LE DÉPASSEMENT EN BAS SUR SAFARI iOS ===
         *
         * Problème : Safari iOS ignore overscroll-behavior-y: none (non supporté).
         * Résultat : l'utilisateur peut scroller au-delà du bas de la page et voir
         * le fond (vert sombre) derrière le contenu.
         *
         * Solution : écouter touchmove et appeler preventDefault() UNIQUEMENT quand
         * on est déjà tout en bas (atBottom) ET qu'on continue à glisser vers le bas
         * (dy < 0 = doigt qui monte = scroll vers le bas).
         * Dans tous les autres cas le scroll natif est préservé, y compris le bounce en haut.
         *
         * ⚠️ Ne pas utiliser passive: true ici — preventDefault() exige passive: false.
         * ⚠️ Ne pas étendre ce preventDefault() au haut de page (atTop && dy > 0) :
         *    cela casse le bounce natif iOS vers le haut et crée des glitches visuels.
         */

    

// === DESCRIPTION « NOUS TROUVER » : UNE SEULE OCCURRENCE DOM ===
// Sur tablette la description devient un item direct de la grille ; ailleurs
// elle revient dans le bloc des coordonnées. Aucun texte n'est dupliqué.
(function () {
    function placeLocationDescription() {
        var desc = document.getElementById('location-description');
        var content = document.querySelector('#locationDropdown .location-content');
        var coords = content && content.querySelector('.dropdown-info-coords');
        var photo = content && content.querySelector('.dropdown-photo');
        if (!desc || !content || !coords || !photo) return;

        var tablet = window.innerWidth >= 600 && window.innerWidth <= 1199;
        if (tablet) {
            if (desc.parentElement !== content) content.insertBefore(desc, photo);
        } else if (desc.parentElement !== coords) {
            coords.appendChild(desc);
        }
    }

    document.addEventListener('DOMContentLoaded', placeLocationDescription);
    registerResizeHandler(placeLocationDescription, { immediate: true });
})();
