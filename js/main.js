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
        // Toutes les données du club sont ici. Inutile de chercher
        // ailleurs dans le code pour mettre à jour le site.
        // ================================================================

        const CONFIG = {

            // --- Informations générales ---
            club: {
                nom:       "Bridge Club Roy René",
                adresse:   "Boulevard du Maréchal Juin",
                codePostal:"13090",
                ville:     "Aix-en-Provence",
                tel:       "04 42 95 62 03",
                telHref:   "tel:+33442956203",
                // EMAIL EN CLAIR — ne pas laisser Cloudflare obfusquer cette ligne
                email:     "royrenebridge@gmail.com",
                facebook:  "https://www.facebook.com/profile.php?id=100008045747478",
                fondation: "Octobre 1967",
            },

            // --- Cours ---
            reprise: "14 septembre 2026",

            enseignants: [
                {
                    nom: "Muriel Trouillez",
                    cours: [
                        { niveau: "Débutants", horaires: [{ jour: "Lundi", heure: "10 h à 12 h" }] },
                        { niveau: "3ème année", horaires: [{ jour: "Mercredi", heure: "10 h à 12 h" }] },
                    ]
                },
                {
                    nom: "Frédéric Le Gall",
                    cours: [
                        { niveau: "2ème année", horaires: [{ jour: "Lundi", heure: "10 h à 12 h" }] },
                        { niveau: "1ère année avancé\n/ 2ème année", horaires: [{ jour: "Mercredi", heure: "18 h à 20 h" }] },
                    ]
                },
                {
                    nom: "William Audibert",
                    cours: [
                        { niveau: "Jeu de la carte\n(perfectionnement)", horaires: [{ jour: "Mercredi", heure: "10 h à 12 h" }] },
                    ]
                },
                {
                    nom: "Frédéric Le Gall\n& Muriel Trouillez",
                    cours: [
                        { niveau: "Ateliers enchères\n(perfectionnement)", horaires: [{ jour: "Vendredi", heure: "10 h à 12 h" }], programme: "ateliersEncheres" },
                    ]
                },
            ],

            ateliersEncheres: {
                note: "Ateliers ouverts à tous. Inscription sur le site de la Fédération, comme pour un tournoi du club.",
                lignes: [
                    { dateAffichee: "06/11", dateTri: "06/11/2026", description: "Développements après une répétition à saut de l’ouverture", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/509212/enter" },
                    { dateAffichee: "13/11", dateTri: "13/11/2026", description: "Donnes d’entraînement", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/509219/enter" },
                    { dateAffichee: "20/11", dateTri: "20/11/2026", description: "Les enchères d’essai : partielle ou manche ?", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/509226/enter" },
                    { dateAffichee: "27/11", dateTri: "27/11/2026", description: "Les enchères déclic, espoir de chelem", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/509236/enter" },
                    { dateAffichee: "04/12", dateTri: "04/12/2026", description: "Donnes d’entraînement", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/533918/enter" },
                    { dateAffichee: "11/12", dateTri: "11/12/2026", description: "Réponses sur la redemande de l’ouvreur à 2 SA après 1 sur 1", inscriptionUrl: "https://www.ffbridge.fr/competitions/entries/club-tournaments/533921/enter" },
                ],
            },

            // --- Tournois ---
            rondesDeFrance: {
                heure: "14 H 30",
                jours: "Lundi, Mercredi, Vendredi",
                inscriptionsUrl: "https://www.ffbridge.fr/competitions/entries?competitionType=club&page=1&itemsPerPage=80&clubId=1302",
            },

            // Remplacer ce contenu d'attente par les nouvelles dates dès publication.
            // Utiliser { date: "JJ/MM", dateTri: "JJ/MM/AAAA" } : le badge « PROCHAIN »
            // se replace automatiquement sur la première date future, sans ambiguïté d'année.
            coupeDesClubs: [
                { date: "07/10", dateTri: "07/10/2026" },
                { date: "28/10", dateTri: "28/10/2026" },
                { date: "11/11", dateTri: "11/11/2026" },
                { date: "18/11", dateTri: "18/11/2026" },
                { date: "09/12", dateTri: "09/12/2026" },
                { date: "16/12", dateTri: "16/12/2026" },
                { date: "06/01", dateTri: "06/01/2027" },
                { date: "20/01", dateTri: "20/01/2027" },
                { date: "10/02", dateTri: "10/02/2027" },
                { date: "17/02", dateTri: "17/02/2027" },
                { date: "03/03", dateTri: "03/03/2027" },
                { date: "07/04", dateTri: "07/04/2027" },
                { date: "28/04", dateTri: "28/04/2027" },
                { date: "19/06", dateTri: "19/06/2027", finale: true },
            ],

            coupeDeProvence: [
                { date: "25/11", dateTri: "25/11/2026" },
                { date: "27/01", dateTri: "27/01/2027" },
                { date: "24/02", dateTri: "24/02/2027" },
                { date: "24/03", dateTri: "24/03/2027" },
                { date: "14/04", dateTri: "14/04/2027" },
                { date: "05/05", dateTri: "05/05/2027" },
                { date: "23/06", dateTri: "23/06/2027", finale: true },
            ],

            // --- Actualités ---
            actualites: [
                {
                    dateAffichee: "Mercredi 18 novembre à 18 h 15",
                    dateTri: "18/11/2026",
                    description: "Simultané des élèves",
                },
                {
                    dateAffichee: "Vendredi 20 novembre",
                    dateTri: "20/11/2026",
                    description: "Tutorat, suivi d’un apéritif",
                },
                {
                    dateAffichee: "Lundi 14 décembre",
                    dateTri: "14/12/2026",
                    description: "Tournoi de Noël, suivi d’un buffet dînatoire",
                },
            ],

            // --- Tarifs ---
            tarifs: {
                licenceFFB:         "41€",
                cotisationIndiv:    "50€",
                cotisationCouple:   "85€",
                droitTableMembre:   "6€",
                carnetMembre:       "60€",  // carnet de 11
                droitTableNonMembre:"8€",
                carnetNonMembre:    "80€",  // carnet de 11
            },

            // --- Équipe ---
            equipe: {
                electionDate: "29 Septembre 2025",
                bureau: [
                    { role: "Président",       nom: "Jean-Michel Huc de Bat" },
                    { role: "Vice-Présidente", nom: "Marie-José Maître"       },
                    { role: "Secrétaire",      nom: "Frédéric Le Gall"        },
                    { role: "Trésorier",       nom: "Gaël Aizier"             },
                ],
                ca: [
                    "Dominique Bourdelet",
                    "Yann Briancourt",
                    "Martine Caille",
                    "Guillaume Capron",
                    "Hélène Gonzales",
                    "Muriel Trouillez",
                ],
                ethique: {
                    president: "Gaël Aizier",
                    membres: ["Lucile Blin", "Bernard Zocco"],
                },
            },
        };
    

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
            const [day, month, explicitYear] = String(dateStr).split('/').map(Number);
            if (explicitYear) return new Date(explicitYear, month - 1, day);

            const today = new Date();
            const currentMonth = today.getMonth();
            const currentYear = today.getFullYear();

            let dateYear = currentYear;
            if (currentMonth >= 8) {
                if (month - 1 < 8) dateYear = currentYear + 1;
            } else {
                if (month - 1 >= 8) dateYear = currentYear - 1;
            }

            return new Date(dateYear, month - 1, day);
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
            return news.flatMap(a => {
                if (a.type !== 'ateliers') return isNewsExpired(a.dateTri, today) ? [] : [a];
                const lignes = a.lignes || [];
                if (!lignes.length) return isNewsExpired(a.dateTri, today) ? [] : [a];
                const remaining = lignes.filter(l => !isNewsExpired(l.dateTri, today));
                return remaining.length ? [{ ...a, lignes: remaining }] : [];
            });
        }

        function updateDates() {
            // Mark past dates avec classe CSS
            document.querySelectorAll('[data-date]').forEach(el => {
                if (isDatePassed(el.getAttribute('data-date'))) {
                    el.classList.add('date-passee');
                    el.style.textDecoration = '';
                    el.style.color = '';
                }
            });

            // Mark past events
            document.querySelectorAll('[data-event-date]').forEach(event => {
                if (isDatePassed(event.getAttribute('data-event-date'))) {
                    event.classList.add('past');
                }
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
                    if (!found && !isDatePassed(p.getAttribute('data-date'))) {
                        p.classList.add('date-prochaine');
                        if (!p.querySelector('.badge-prochain')) {
                            const badge = document.createElement('span');
                            badge.className = 'badge-prochain';
                            badge.textContent = 'Prochain';
                            p.appendChild(badge);
                        }
                        found = true;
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
            if (window.innerWidth > 480) {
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
            if (window.innerWidth > 480) {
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
                    if (el.closest('[inert]')) return false;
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

        function loadLocationMap() {
            const mapIframe = document.querySelector('#locationDropdown iframe[data-src]');
            if (!mapIframe) return;
            mapIframe.src = mapIframe.dataset.src;
            mapIframe.removeAttribute('data-src');
        }

        // Précharge Google Maps peu après l'arrivée sur le site afin que « Nous trouver »
        // s'ouvre rapidement. Le clic reste un fallback si l'utilisateur ouvre la modale avant.
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() {
                setTimeout(loadLocationMap, 1200);
            }, { once: true });
        } else {
            setTimeout(loadLocationMap, 1200);
        }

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

                // Si l'utilisateur ouvre « Nous trouver » avant le préchargement différé,
                // on charge immédiatement la carte.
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
                setTimeout(() => { _contactTrapCleanup = trapFocus(modal); }, 50);
            }
        }

        // === FORM HANDLING ===
        function handleSubmit(e) {
            e.preventDefault();
            const form = e.target;
            const submitBtn = form.querySelector('.submit-btn');

            // === 1. HONEYPOT — si le champ caché est rempli, c'est un bot ===
            if (form.elements['website'] && form.elements['website'].value !== '') {
                // Silence total : on fait semblant que ça marche
                showSuccessMessage('✓ Message envoyé avec succès !');
                form.reset();
                clearContactFormValidation(form);
                setContactFormStatus('Message envoyé avec succès.', false);
                setTimeout(() => toggleContact(), 1500);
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

            // EMAIL EN CLAIR — ne pas laisser Cloudflare obfusquer cette ligne
            fetch('https://formsubmit.co/ajax/royrenebridge@gmail.com', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(jsonBody)
            })
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then(data => {
                if (data.success === "true" || data.success === true) {
                    showSuccessMessage('✓ Message envoyé avec succès !');
                    form.reset();
                    clearContactFormValidation(form);
                    setContactFormStatus('Message envoyé avec succès.', false);
                    setTimeout(() => toggleContact(), 1500);
                } else {
                    throw new Error('Erreur d\'envoi');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                // Fallback : ouvrir le client mail
                const name    = formData.get('name') || '';
                const phone   = formData.get('phone') || '';
                const email   = formData.get('email') || '';
                const message = formData.get('message') || '';
                const body = encodeURIComponent(
                    'Nom : ' + name + '\n' +
                    'Téléphone : ' + phone + '\n' +
                    'Email : ' + email + '\n\n' +
                    message
                );
                const mailto = 'mailto:royrenebridge@gmail.com?subject=' +
                    encodeURIComponent('Message depuis le site BCRR') +
                    '&body=' + body;
                window.location.href = mailto;
                showSuccessMessage('📧 Ouverture de votre messagerie…');
                form.reset();
                clearContactFormValidation(form);
                setContactFormStatus('Ouverture de votre messagerie…', false);
                setTimeout(() => toggleContact(), 2000);
            })
            .finally(() => {
                // On ne réactive le bouton que si la modale est encore ouverte
                if (document.getElementById('contactModal') &&
                    document.getElementById('contactModal').classList.contains('active')) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Envoyer';
                }
            });
        }

        // Validation en temps réel — feedback immédiat dès que l'utilisateur quitte un champ
        document.addEventListener('DOMContentLoaded', function() {
            const form = document.getElementById('contactForm');
            if (!form) return;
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
                if (hasUpcomingNews) {
                    setNewsSectionLabel('Actualités');
                    actContainer.innerHTML = newsHtml;
                } else {
                    actContainer.innerHTML = `
                        <section id="newsPhotoPreview" class="news-photo-preview" aria-label="Galerie" hidden>
                            <div id="newsPhotoGrid" class="news-photo-grid"></div>
                            <button type="button" id="newsPhotoAll" class="news-photo-all">Voir toute la galerie <span aria-hidden="true">→</span></button>
                        </section>
                        <section id="newsRecent" class="news-recent">
                            ${newsHtml ? '<h3 id="newsRecentTitle" class="section-title news-recent-title" hidden>Actualités</h3>' + newsHtml : '<p id="newsEmpty">Aucune actualité pour le moment.</p>'}
                        </section>`;
                }

                renderNewsPhotoPreview();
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

                actContainer.addEventListener('click', (event) => {
                        const link = event.target.closest('[data-event-poster]');
                        if (!link || !posterModal || !posterImg) return;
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
                                    html += `<p class="workshop-course-note">${escapeHtml(CONFIG[c.programme].note)}</p>`;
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

            // Synchronise les données structurées (JSON-LD) avec CONFIG.tarifs,
            // seule source de vérité pour les prix — évite d'avoir à modifier
            // les tarifs à 3 endroits différents à chaque changement.
            (function syncJsonLdPrices() {
                try {
                    const sportsScript = document.getElementById('jsonld-sports-location');
                    if (sportsScript) {
                        const data = JSON.parse(sportsScript.textContent);
                        data.priceRange = `${t.licenceFFB}-${t.cotisationCouple}`;
                        sportsScript.textContent = JSON.stringify(data);
                    }

                    const faqScript = document.getElementById('jsonld-faq');
                    if (faqScript) {
                        const data = JSON.parse(faqScript.textContent);
                        const tarifQ = data.mainEntity && data.mainEntity.find(q =>
                            q.name && q.name.toLowerCase().includes('tarif')
                        );
                        if (tarifQ) {
                            tarifQ.acceptedAnswer.text =
                                `La licence FFB coûte ${t.licenceFFB}. La cotisation annuelle est de ${t.cotisationIndiv} en individuel ou ${t.cotisationCouple} en couple. ` +
                                `Le droit de table est de ${t.droitTableMembre} pour les membres (carnet de 11 : ${t.carnetMembre}) et ${t.droitTableNonMembre} pour les non-membres (carnet de 11 : ${t.carnetNonMembre}).`;
                        }
                        faqScript.textContent = JSON.stringify(data);
                    }
                } catch (e) {
                    console.error('Erreur synchronisation JSON-LD tarifs :', e);
                }
            })();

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
            loadGalleryPublic().then(() => initGallery());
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
            function updateParallax(forceScrollY) {
                const isMobile = window.innerWidth <= 599;
                const isTablet = window.innerWidth >= 600 && window.innerWidth <= 1024;
                if (prefersReducedMotion() || isMobile || isTablet) {
                    if (logoSection) {
                        logoSection.style.transform = '';
                        logoSection.style.opacity = '';
                    }
                    return;
                }
                // ⚠️ Guard anti-saut header : position:fixed déclenche un faux scroll à 0.
                // Sans ce return, le logo saute vers le haut à chaque ouverture de modale.
                if (_scrollLocked) return;
                const scrollY = (typeof forceScrollY === 'number') ? forceScrollY : window.scrollY;
                if (_parallaxRAF) return; // déjà planifié ce cycle
                _parallaxRAF = requestAnimationFrame(function() {
                    _parallaxRAF = null;
                    if (logoSection) {
                        logoSection.style.transform = `translateY(${scrollY * 0.25}px)`;
                        if (window.innerWidth > 1024) {
                            logoSection.style.opacity = Math.max(0, 1 - scrollY / 220);
                        }
                    }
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

            const observer = new IntersectionObserver((entries) => {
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
            }, { threshold: 0.05 });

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
                setTimeout(triggerAll, 400);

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

            function openCard(card) {
                var content = card.querySelector('.card-content');
                var btn = card.querySelector('.section-card-toggle');

                // Mesure la hauteur réelle avec padding-top visible
                content.style.transition = 'none';
                content.style.overflow = 'hidden';
                content.style.maxHeight = 'none';
                content.style.paddingTop = '18px';
                var fullH = content.scrollHeight;
                content.style.maxHeight = '0px';
                content.style.paddingTop = '0px';

                card.classList.add('accordion-open');
                btn.setAttribute('aria-expanded', 'true');

                requestAnimationFrame(function() {
                    requestAnimationFrame(function() {
                        content.style.transition = 'max-height 1.45s cubic-bezier(0.22, 1, 0.36, 1), padding-top 1.1s cubic-bezier(0.22, 1, 0.36, 1)';
                        content.style.maxHeight = fullH + 'px';
                        content.style.paddingTop = '18px';

                        content.addEventListener('transitionend', function onEnd(e) {
                            if (e.propertyName !== 'max-height') return;
                            content.removeEventListener('transitionend', onEnd);
                            if (card.classList.contains('accordion-open')) {
                                content.style.maxHeight = 'none';
                                content.style.overflow = 'visible';
                            }
                        });
                    });
                });
            }

            function closeCard(card) {
                var content = card.querySelector('.card-content');
                var btn = card.querySelector('.section-card-toggle');

                var currentH = content.scrollHeight;
                content.style.overflow = 'hidden';
                content.style.maxHeight = currentH + 'px';
                content.style.paddingTop = '18px';

                requestAnimationFrame(function() {
                    requestAnimationFrame(function() {
                        content.style.transition = 'max-height 0.7s cubic-bezier(0.22, 1, 0.36, 1), padding-top 0.5s cubic-bezier(0.22, 1, 0.36, 1)';
                        content.style.maxHeight = '0px';
                        content.style.paddingTop = '0px';

                        card.classList.remove('accordion-open');
                        btn.setAttribute('aria-expanded', 'false');
                    });
                });
            }

            function initAccordion() {
                if (!isMobile()) return;
                document.querySelectorAll('.section-card-toggle').forEach(function(btn) {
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
