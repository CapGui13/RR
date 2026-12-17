// === API GALERIE (fonction serverless — le mot de passe et le token GitHub
        // sont vérifiés/utilisés côté serveur uniquement, jamais exposés ici) ===
        // ⚠️ À ajuster : URL de l'endpoint déployé sur ton projet Vercel api-gen
        const GALLERY_API_URL = 'https://rr-gallery-beta.vercel.app/api/gallery';
        // Manifeste public servi par le même domaine que le site
        const GALLERY_JSON_URL = '/gallery/gallery.json';
        const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // Limite réelle sûre sous Vercel avec l'encodage Base64/JSON.
        const ALLOWED_UPLOAD_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

        // === GALLERY DATA ===
        let galleryImages = [];
        let galleryLoaded = false;
        let galleryLoadPromise = null;
        // Auth admin : le mot de passe n'est gardé qu'en mémoire pour la session courante.
        // Si l'utilisateur choisit « Mémoriser », seul un jeton signé sans expiration automatique est persisté.
        const ADMIN_SESSION_STORAGE_KEY = 'rrGalleryAdminSessionToken';
        let adminPassword = null;
        let adminSessionToken = null;

        // Charger la galerie publique depuis le manifeste local du site
        async function fetchWithTimeout(url, options = {}, timeout = 15000) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeout);
            try {
                const response = await fetch(url, { ...options, signal: controller.signal });
                // Le délai couvre également le corps de la réponse, pas seulement les en-têtes.
                let data;
                try { data = await response.json(); }
                catch (error) {
                    if (controller.signal.aborted) throw error;
                    if (response.ok) throw error;
                    data = {};
                }
                return { ok: response.ok, status: response.status, data };
            } finally { clearTimeout(timer); }
        }

        function normalizeGallery(items) {
            if (!Array.isArray(items)) throw new Error('Galerie invalide');
            const ids = new Set(), urls = new Set();
            return items.filter(p => {
                if (!p || !Number.isSafeInteger(p.id) || typeof p.url !== 'string' ||
                    !p.url || typeof p.title !== 'string' || ids.has(p.id) || urls.has(p.url)) return false;
                ids.add(p.id); urls.add(p.url);
                return true;
            });
        }

        async function loadGalleryPublic() {
            if (galleryLoadPromise) return galleryLoadPromise;
            galleryLoadPromise = (async () => {
                for (let attempt = 0; attempt < 2; attempt++) {
                    try {
                        // Une URL stable par version permet la revalidation HTTP (304).
                        // Une nouvelle tentative contourne entièrement le cache si nécessaire.
                        const url = attempt === 0
                            ? GALLERY_JSON_URL + '?v=' + encodeURIComponent(window.RR_BUILD || '0')
                            : GALLERY_JSON_URL + '?retry=' + Date.now();
                        const res = await fetchWithTimeout(url, { cache: attempt === 0 ? 'no-cache' : 'no-store' }, 6000);
                        if (!res.ok) throw new Error('HTTP ' + res.status);
                        galleryImages = normalizeGallery(res.data);
                        galleryLoaded = true;
                        return true;
                    } catch (e) {
                        if (attempt === 1) console.error('Erreur chargement galerie :', e);
                    }
                }
                return false;
            })();
            try { return await galleryLoadPromise; }
            finally { galleryLoadPromise = null; }
        }

        window.addEventListener('online', async () => {
            if (!galleryLoaded && (document.getElementById('newsPhotoPreview') ||
                document.getElementById('galleryDropdown')?.classList.contains('active')) &&
                await loadGalleryPublic()) initGallery();
        });

        // Appel générique à l'API galerie (toute écriture passe par le serveur)
        function getAdminAuthPayload() {
            if (adminSessionToken) return { sessionToken: adminSessionToken };
            return { password: adminPassword };
        }

        async function galleryApiCall(payload) {
            const res = await fetchWithTimeout(GALLERY_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...payload, ...getAdminAuthPayload() })
            }, 60000);
            const data = res.data || {};
            if (!res.ok || !data.ok) {
                throw new Error(data.error || ('HTTP ' + res.status));
            }
            return data;
        }

        let currentLightboxIndex = 0;
        let filteredImages = [];
        let activeGalleryCategory = 'all';
        let fullGallerySignature = null;
        let adminMutationPending = false;
        const uploadKeys = new WeakMap();
        let currentUploadFiles = [];
        let uploadPreviewUrls = [];
        let isPublishingPhotos = false;
        let isAdminLoggedIn = false;

        // === ADMIN FUNCTIONS ===
        function getRememberedAdminToken() {
            try { return localStorage.getItem(ADMIN_SESSION_STORAGE_KEY); }
            catch { return null; }
        }

        function saveRememberedAdminToken(token) {
            try { localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, token); return true; }
            catch { return false; }
        }

        function clearRememberedAdminToken() {
            try { localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY); } catch {}
        }

        function updateRememberedAdminUi() {
            const token = getRememberedAdminToken();
            const remember = document.getElementById('adminRememberDevice');
            const forget = document.getElementById('adminForgetDevice');
            const status = document.getElementById('adminRememberStatus');
            const loginBtn = document.querySelector('.admin-btn-login');
            const pwdInput = document.getElementById('adminPassword');

            if (remember) remember.checked = Boolean(token);
            if (forget) forget.style.display = token ? 'inline-block' : 'none';
            if (status) status.style.display = token ? 'block' : 'none';
            if (loginBtn) loginBtn.textContent = token ? 'Se reconnecter' : 'Se connecter';
            if (pwdInput) pwdInput.placeholder = 'Mot de passe';
        }

        function forgetAdminDevice() {
            clearRememberedAdminToken();
            adminSessionToken = null;
            updateRememberedAdminUi();
            const pwdInput = document.getElementById('adminPassword');
            if (pwdInput) pwdInput.focus();
            showSuccessMessage('Connexion mémorisée supprimée de cet appareil.');
        }

        function resetAdminUiToLogin() {
            const login = document.getElementById('adminLogin');
            const dashboard = document.getElementById('adminDashboard');
            if (login) login.style.display = 'block';
            if (dashboard) dashboard.style.display = 'none';
            isAdminLoggedIn = false;
            adminPassword = null;
            adminSessionToken = null;
            cancelUpload();
            updateRememberedAdminUi();
        }

        function logoutAdmin() {
            if (isPublishingPhotos || adminMutationPending) return;
            resetAdminUiToLogin();
            showSuccessMessage('✓ Déconnexion réussie.');
        }

        function toggleAdminPassword() {
            var input = document.getElementById('adminPassword');
            var btn = document.getElementById('adminEyeBtn');
            if (input.type === 'password') {
                input.type = 'text';
                btn.textContent = '🙈';
                btn.title = 'Masquer le mot de passe';
            } else {
                input.type = 'password';
                btn.textContent = '👁';
                btn.title = 'Afficher le mot de passe';
            }
        }


        const ADMIN_PANEL_HTML = `
    <div class="dropdown-overlay" id="adminPanel" role="dialog" aria-modal="true" aria-labelledby="admin-title" aria-hidden="true" inert>
        <div class="dropdown-modal admin-modal">
            <button type="button" class="close-btn" id="adminPanelCloseBtn" aria-label="Fermer">✕</button>
            <div class="admin-content">
                <h2 class="admin-title" id="admin-title">🔒 Administration - Galerie Photos</h2>
                <div id="adminLogin" class="admin-section">
                    <p class="admin-subtitle">Entrez le mot de passe pour gérer les photos</p>
                    <div class="admin-login-form"><div class="admin-password-wrap"><input type="password" id="adminPassword" aria-label="Mot de passe administrateur" placeholder="Mot de passe" autocomplete="current-password"><button type="button" class="admin-eye-btn" id="adminEyeBtn" title="Afficher/masquer le mot de passe" aria-label="Afficher le mot de passe">👁</button></div><button type="button" id="adminLoginBtn" class="admin-btn-login">Se connecter</button></div>
                    <div class="admin-remember-row"><label class="admin-remember-label"><input type="checkbox" id="adminRememberDevice"><span>Mémoriser cette connexion sur cet appareil</span></label><button type="button" id="adminForgetDevice" class="admin-forget-btn admin-hidden-inline">Oublier cet appareil</button></div>
                    <p id="adminRememberStatus" class="admin-remember-status admin-hidden-inline">✓ Connexion mémorisée sans expiration — le mot de passe n'est pas stocké dans le navigateur.</p>
                </div>
                <div id="adminDashboard" class="admin-hidden-inline">
                    <div class="admin-dashboard-bar"><button type="button" id="adminLogoutBtn" class="admin-btn-logout">↪ Déconnexion</button></div>
                    <div class="admin-tabs"><button type="button" class="admin-tab active" aria-pressed="true" data-admin-tab="upload">📤 Ajouter des photos</button><button type="button" class="admin-tab" aria-pressed="false" data-admin-tab="manage">📋 Gérer les photos</button></div>
                    <div id="uploadTab" class="admin-tab-content">
                        <div class="upload-zone" id="uploadZone" role="button" tabindex="0" aria-label="Sélectionner des photos à importer"><div class="upload-icon">📸</div><p class="upload-text">Glissez-déposez vos photos ici</p><p class="upload-subtext">ou cliquez pour sélectionner</p><input type="file" id="fileInput" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="admin-hidden-inline"></div>
                        <div id="uploadPreview" class="upload-preview"></div>
                        <div id="uploadForm" class="admin-hidden-inline"><h3 id="uploadDetailsTitle">Détails de la photo</h3><input type="text" id="photoTitle" aria-label="Titre de la photo" maxlength="120" placeholder="Titre de la photo *" class="admin-input"><select id="photoCategory" aria-label="Catégorie de la photo" class="admin-input"><option value="">-- Choisir une catégorie --</option><option value="salle">La Salle</option><option value="tournois">Tournois</option><option value="cours">Cours</option><option value="events">Événements</option></select><div class="admin-actions"><button type="button" id="publishPhotoBtn" class="admin-btn-publish">✓ Publier</button><button type="button" id="cancelUploadBtn" class="admin-btn-cancel">✕ Annuler</button></div></div>
                    </div>
                    <div id="manageTab" class="admin-tab-content admin-hidden-inline"><div class="admin-photos-list" id="adminPhotosList"></div></div>
                </div>
            </div>
        </div>
    </div>`;

        function bindAdminUiActions(panel) {
            if (!panel || panel.dataset.bound === 'true') return;
            panel.dataset.bound = 'true';
            const closeBtn = panel.querySelector('#adminPanelCloseBtn');
            if (closeBtn) closeBtn.addEventListener('click', function() {
                const scrollTopBtn = document.getElementById('modalScrollTop');
                if (scrollTopBtn) scrollTopBtn.classList.remove('visible');
                toggleOverlay('adminPanel');
            });
            const adminModal = panel.querySelector('.dropdown-modal');
            const scrollTopBtn = document.getElementById('modalScrollTop');
            if (adminModal && scrollTopBtn) adminModal.addEventListener('scroll', function() { scrollTopBtn.classList.toggle('visible', adminModal.scrollTop > 80); }, { passive: true });
            const adminEyeBtn = panel.querySelector('#adminEyeBtn'); if (adminEyeBtn) adminEyeBtn.addEventListener('click', toggleAdminPassword);
            const adminLoginBtn = panel.querySelector('#adminLoginBtn'); if (adminLoginBtn) adminLoginBtn.addEventListener('click', loginAdmin);
            const adminPasswordInput = panel.querySelector('#adminPassword'); if (adminPasswordInput) adminPasswordInput.addEventListener('keydown', function(event) { if (event.key === 'Enter') { event.preventDefault(); loginAdmin(); } });
            const forgetBtn = panel.querySelector('#adminForgetDevice'); if (forgetBtn) forgetBtn.addEventListener('click', forgetAdminDevice);
            const logoutBtn = panel.querySelector('#adminLogoutBtn'); if (logoutBtn) logoutBtn.addEventListener('click', logoutAdmin);
            panel.querySelectorAll('.admin-tab[data-admin-tab]').forEach((btn) => btn.addEventListener('click', function(event) { switchAdminTab(event, btn.getAttribute('data-admin-tab')); }));
            const publishBtn = panel.querySelector('#publishPhotoBtn'); if (publishBtn) publishBtn.addEventListener('click', publishPhoto);
            const cancelBtn = panel.querySelector('#cancelUploadBtn'); if (cancelBtn) cancelBtn.addEventListener('click', cancelUpload);
        }

        function ensureAdminPanel() {
            let panel = document.getElementById('adminPanel');
            if (panel) return panel;
            document.body.insertAdjacentHTML('beforeend', ADMIN_PANEL_HTML);
            panel = document.getElementById('adminPanel');
            if (!panel) throw new Error('Impossible de créer le panneau d’administration.');
            bindAdminUiActions(panel);
            initUploadListeners();
            updateRememberedAdminUi();
            return panel;
        }

        function openAdmin() {
            ensureAdminPanel();
            updateRememberedAdminUi();
            toggleOverlay('adminPanel');
            setTimeout(function() {
                const token = getRememberedAdminToken();
                const target = token ? document.querySelector('.admin-btn-login') : document.getElementById('adminPassword');
                if (target) target.focus();
            }, 150);
        }

        async function loginAdmin() {
            const pwdInput = document.getElementById('adminPassword');
            const rememberInput = document.getElementById('adminRememberDevice');
            const password = pwdInput ? pwdInput.value : '';
            const rememberedToken = getRememberedAdminToken();
            const useRememberedToken = !password && Boolean(rememberedToken);
            const loginBtn = document.querySelector('.admin-btn-login');
            if (loginBtn?.disabled) return;

            if (!password && !rememberedToken) {
                alert('❌ Entrez le mot de passe administrateur.');
                if (pwdInput) pwdInput.focus();
                return;
            }

            if (loginBtn) { loginBtn.disabled = true; loginBtn.textContent = 'Vérification…'; }
            try {
                const requestBody = useRememberedToken
                    ? { action: 'verify', sessionToken: rememberedToken }
                    : { action: 'verify', password, remember: Boolean(rememberInput && rememberInput.checked) };

                const res = await fetchWithTimeout(GALLERY_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestBody)
                }, 15000);
                const data = res.data || {};
                if (!res.ok || !data.ok) {
                    const error = new Error(data.error || 'Connexion non confirmée');
                    error.status = res.status;
                    throw error;
                }

                if (useRememberedToken) {
                    adminSessionToken = rememberedToken;
                    adminPassword = null;
                } else if (data.sessionToken && rememberInput && rememberInput.checked) {
                    adminSessionToken = data.sessionToken;
                    adminPassword = null;
                    saveRememberedAdminToken(data.sessionToken);
                    if (pwdInput) pwdInput.value = '';
                } else {
                    adminPassword = password;
                    adminSessionToken = null;
                    if (rememberInput && !rememberInput.checked) clearRememberedAdminToken();
                }

                isAdminLoggedIn = true;
                document.getElementById('adminLogin').style.display = 'none';
                document.getElementById('adminDashboard').style.display = 'block';
                updateAdminPhotosList();
                showSuccessMessage('✓ Connexion réussie !');
            } catch (e) {
                // Une panne réseau ou une erreur serveur ne révoque pas un appareil mémorisé.
                if (useRememberedToken && e.status === 401) {
                    clearRememberedAdminToken();
                    adminSessionToken = null;
                    updateRememberedAdminUi();
                }
                alert('❌ ' + (e.message || 'Connexion impossible'));
            } finally {
                if (loginBtn) loginBtn.disabled = false;
                updateRememberedAdminUi();
            }
        }

        function switchAdminTab(event, tab) {
            if (isPublishingPhotos) return;
            document.querySelectorAll('.admin-tab').forEach(t => {
                const active = t.dataset.adminTab === tab;
                t.classList.toggle('active', active);
                t.setAttribute('aria-pressed', String(active));
            });

            document.getElementById('uploadTab').style.display = tab === 'upload' ? 'block' : 'none';
            document.getElementById('manageTab').style.display = tab === 'manage' ? 'block' : 'none';

            if (tab === 'manage') {
                updateAdminPhotosList();
            }
        }

        function bindGalleryUiActions() {
            document.querySelectorAll('.gallery-filters [data-filter]').forEach((btn) => { btn.addEventListener('click', function() { filterGallery(btn.getAttribute('data-filter'), btn); }); });
            const adminOpenBtn = document.querySelector('[data-admin-open]'); if (adminOpenBtn) adminOpenBtn.addEventListener('click', openAdmin);
            const lightboxCloseBtn = document.getElementById('lightboxCloseBtn'); if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', closeLightbox);
            const lightboxPrevBtn = document.getElementById('lightboxPrevBtn'); if (lightboxPrevBtn) lightboxPrevBtn.addEventListener('click', function() { navigateLightbox(-1); });
            const lightboxNextBtn = document.getElementById('lightboxNextBtn'); if (lightboxNextBtn) lightboxNextBtn.addEventListener('click', function() { navigateLightbox(1); });
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bindGalleryUiActions);
        } else {
            bindGalleryUiActions();
        }

        // === UPLOAD FUNCTIONS ===
        // Initialisé au DOMContentLoaded pour éviter les null sur les éléments de la modale
        let uploadZone = null;
        let fileInput = null;
        function initUploadListeners() {
            updateRememberedAdminUi();
            uploadZone = document.getElementById('uploadZone');
            fileInput = document.getElementById('fileInput');
            if (!uploadZone || !fileInput) return;
            if (uploadZone.dataset.uploadBound) return;
            uploadZone.dataset.uploadBound = '1';
            uploadZone.addEventListener('click', e => {
                if (e.target !== fileInput && !isPublishingPhotos) fileInput.click();
            });
            uploadZone.addEventListener('keydown', e => {
                if (e.target !== uploadZone || !['Enter',' '].includes(e.key)) return;
                e.preventDefault();
                if (!isPublishingPhotos) fileInput.click();
            });
            uploadZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadZone.classList.add('dragover');
            });
            uploadZone.addEventListener('dragleave', () => {
                uploadZone.classList.remove('dragover');
            });
            uploadZone.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadZone.classList.remove('dragover');
                handleFiles(e.dataTransfer.files);
            });
            fileInput.addEventListener('change', (e) => {
                handleFiles(e.target.files);
            });
        }

        function defaultPhotoTitle(file) {
            return (file.name.replace(/\.[^/.]+$/, '').trim() || 'Photo').slice(0, 120);
        }

        function renderUploadPreview() {
            const preview = document.getElementById('uploadPreview');
            uploadPreviewUrls.forEach(url => URL.revokeObjectURL(url));
            uploadPreviewUrls = [];
            preview.replaceChildren();
            currentUploadFiles.forEach(file => {
                const item = document.createElement('div');
                item.className = 'preview-item';
                const img = document.createElement('img');
                const url = URL.createObjectURL(file);
                uploadPreviewUrls.push(url);
                img.src = url;
                img.alt = file.name;
                img.title = file.name;
                item.appendChild(img);
                preview.appendChild(item);
            });
            const count = currentUploadFiles.length;
            document.getElementById('uploadForm').style.display = count ? 'block' : 'none';
            document.getElementById('uploadDetailsTitle').textContent =
                count > 1 ? count + ' photos à publier' : 'Détails de la photo';
            document.getElementById('photoTitle').placeholder =
                count > 1 ? 'Titre commun (facultatif)' : 'Titre de la photo *';
            document.getElementById('publishPhotoBtn').textContent =
                count > 1 ? '✓ Publier les ' + count + ' photos' : '✓ Publier';
        }

        function handleFiles(files) {
            if (isPublishingPhotos || !files.length) return;
            const valid = [];
            const rejected = [];
            for (const file of Array.from(files)) {
                if (!ALLOWED_UPLOAD_MIME.has(file.type)) {
                    rejected.push(file.name + ' : format non autorisé');
                } else if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
                    rejected.push(file.name + ' : fichier vide ou supérieur à 3 Mo');
                } else {
                    valid.push(file);
                }
            }
            if (fileInput) fileInput.value = '';
            if (valid.length) {
                currentUploadFiles = valid;
                document.getElementById('photoTitle').value =
                    valid.length === 1 ? defaultPhotoTitle(valid[0]) : '';
                renderUploadPreview();
            }
            if (rejected.length) {
                alert('Photos non retenues :\n' + rejected.join('\n') +
                    '\nFormats autorisés : JPEG, PNG, WebP et GIF (3 Mo maximum par photo).');
            }
        }

        function readPhotoDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
                reader.onabort = () => reject(new Error('Lecture du fichier interrompue'));
                reader.readAsDataURL(file);
            });
        }

        async function publishPhoto() {
            if (isPublishingPhotos || adminMutationPending || !currentUploadFiles.length) return;
            const title = document.getElementById('photoTitle').value.trim();
            const category = document.getElementById('photoCategory').value;
            if (!category || (currentUploadFiles.length === 1 && !title)) {
                alert('Veuillez remplir tous les champs obligatoires');
                return;
            }

            const files = currentUploadFiles.slice();
            const publishBtn = document.getElementById('publishPhotoBtn');
            const controls = document.querySelectorAll('#photoTitle, #photoCategory, #cancelUploadBtn, #fileInput, #adminLogoutBtn, .admin-tab');
            isPublishingPhotos = true;
            publishBtn.disabled = true;
            controls.forEach(control => { control.disabled = true; });
            const failed = [];
            let published = 0;
            try {
                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    publishBtn.textContent = 'Publication ' + (i + 1) + '/' + files.length + '…';
                    try {
                        const image = await readPhotoDataUrl(file);
                        // Envoi séquentiel : chaque requête relit et met à jour le manifeste.
                        if (!uploadKeys.has(file)) uploadKeys.set(file, crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
                        const { photo, items } = await galleryApiCall({
                            action: 'upload',
                            image,
                            uploadKey: uploadKeys.get(file),
                            title: title || defaultPhotoTitle(file),
                            category
                        });
                        if (Array.isArray(items)) galleryImages = normalizeGallery(items);
                        else if (!galleryImages.some(p => p.id === photo.id)) galleryImages.unshift(photo);
                        galleryLoaded = true;
                        published++;
                    } catch (err) {
                        console.error('Erreur publication photo :', err);
                        failed.push({ file, error: err.message || 'Erreur inconnue' });
                    }
                }
            } finally {
                isPublishingPhotos = false;
                publishBtn.disabled = false;
                controls.forEach(control => { control.disabled = false; });
                currentUploadFiles = failed.map(entry => entry.file);
                if (currentUploadFiles.length) {
                    if (currentUploadFiles.length === 1 && !title) {
                        document.getElementById('photoTitle').value = defaultPhotoTitle(currentUploadFiles[0]);
                    }
                    renderUploadPreview();
                } else {
                    cancelUpload();
                }
            }
            if (published) {
                initGallery();
                updateAdminPhotosList();
                showSuccessMessage(published === 1 ? '✓ Photo publiée avec succès !' :
                    '✓ ' + published + ' photos publiées avec succès !');
            }
            if (failed.length) {
                alert(published + '/' + files.length + ' photos publiées. Échecs :\n' +
                    failed.map(entry => entry.file.name + ' : ' + entry.error).join('\n') +
                    '\nLes photos en échec restent sélectionnées pour réessayer.');
            }
        }

        function cancelUpload() {
            if (isPublishingPhotos) return;
            currentUploadFiles = [];
            renderUploadPreview();
            document.getElementById('photoTitle').value = '';
            document.getElementById('photoCategory').value = '';
            if (fileInput) fileInput.value = '';
        }

        function updateAdminPhotosList() {
            const list = document.getElementById('adminPhotosList');
            if (!list) return;
            releaseThumbnailObservers(list);
            list.innerHTML = '';

            if (galleryImages.length === 0) {
                list.innerHTML = '<p style="text-align: center; color: #888;">Aucune photo pour le moment</p>';
                return;
            }

            galleryImages.forEach((photo, index) => {
                const card = document.createElement('div');
                card.className = 'admin-photo-card';
                card.setAttribute('draggable', 'true');
                card.setAttribute('data-id', photo.id);
                card.style.cursor = 'grab';

                const catOptions = ['salle','tournois','cours','events'].map(c => {
                    const labels = {salle:'La Salle', tournois:'Tournois', cours:'Cours', events:'Événements'};
                    return `<option value="${c}" ${photo.category===c?'selected':''}>${labels[c]}</option>`;
                }).join('');

                card.innerHTML =
                    '<div style="text-align:center;font-size:20px;color:#aaa;padding:4px 0;cursor:grab;user-select:none;" title="Glisser pour réordonner">⠿</div>' +
                    '<img alt="' + escapeHtml(photo.title) + '" loading="lazy" decoding="async">' +
                    '<div class="admin-photo-info">' +
                    '<input type="text" maxlength="120" value="' + escapeHtml(photo.title) + '" data-id="' + photo.id + '" ' +
                    'style="width:100%;padding:4px 6px;border:1px solid #555;border-radius:4px;background:#2a2a2a;color:#fff;font-size:13px;margin-bottom:4px;user-select:text;-webkit-user-select:text;" ' +
                    'title="Cliquer pour modifier le nom">' +
                    '<select data-id="' + photo.id + '" ' +
                    'style="width:100%;padding:4px 6px;border:1px solid #555;border-radius:4px;background:#2a2a2a;color:#fff;font-size:13px;margin-bottom:6px;">' +
                    catOptions +
                    '</select>' +
                    '<button class="admin-photo-delete" data-id="' + photo.id + '">\u{1F5D1}\uFE0F Supprimer</button>' +
                    '</div>';

                setThumbnailSource(card.querySelector('img'), photo);
                // Rename on input blur + fix text selection (disable drag while editing)
                const titleInput = card.querySelector('input[type=text]');
                titleInput.setAttribute('aria-label', 'Titre de la photo : ' + photo.title);
                card.querySelector('select').setAttribute('aria-label', 'Catégorie de la photo : ' + photo.title);
                card.querySelector('.admin-photo-delete').setAttribute('aria-label', 'Supprimer la photo : ' + photo.title);
                const orderControls = document.createElement('div');
                orderControls.className = 'admin-photo-reorder';
                [-1, 1].forEach(direction => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.moveDirection = String(direction);
                    button.textContent = direction < 0 ? '↑ Monter' : '↓ Descendre';
                    button.setAttribute('aria-label', (direction < 0 ? 'Monter : ' : 'Descendre : ') + photo.title);
                    button.disabled = !galleryImages[index + direction];
                    button.addEventListener('click', async () => {
                        if (adminMutationPending || isPublishingPhotos) return;
                        const current = galleryImages.findIndex(p => p.id === photo.id);
                        const target = galleryImages[current + direction];
                        if (current < 0 || !target) return;
                        const order = movePhotoOrder(galleryImages, photo.id, target.id);
                        if (!order) return;
                        await mutateAdminGallery({ action:'reorder', order }, 'Ordre mis à jour');
                        const updated = document.querySelector('.admin-photo-card[data-id="' + photo.id + '"]');
                        const same = updated?.querySelector('[data-move-direction="' + direction + '"]:not(:disabled)');
                        const alternative = updated?.querySelector('[data-move-direction]:not(:disabled)');
                        (same || alternative || updated?.querySelector('input'))?.focus({ preventScroll:true });
                    });
                    orderControls.appendChild(button);
                });
                card.querySelector('.admin-photo-info').insertBefore(orderControls, card.querySelector('.admin-photo-delete'));
                titleInput.addEventListener('change', function() {
                    renamePhoto(parseInt(this.dataset.id), this.value);
                });
                titleInput.addEventListener('mousedown', function(e) { e.stopPropagation(); });
                titleInput.addEventListener('focus', function() { card.setAttribute('draggable', 'false'); });
                titleInput.addEventListener('blur', function() { card.setAttribute('draggable', 'true'); });
                // Recategorize on select change
                card.querySelector('select').addEventListener('change', function() {
                    recategorizePhoto(parseInt(this.dataset.id), this.value);
                });
                // Delete
                card.querySelector('.admin-photo-delete').addEventListener('click', function() {
                    deletePhoto(parseInt(this.dataset.id));
                });

                // Drag & drop pour réordonner
                card.addEventListener('dragstart', (e) => {
                    if (adminMutationPending || isPublishingPhotos) { e.preventDefault(); return; }
                    e.dataTransfer.setData('application/x-rr-gallery-id', String(photo.id));
                    setTimeout(() => { card.style.opacity = '0.4'; }, 0);
                });
                card.addEventListener('dragend', () => { card.style.opacity = '1'; });
                card.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    card.style.outline = '2px dashed #7c9e7c';
                });
                card.addEventListener('dragleave', () => { card.style.outline = ''; });
                card.addEventListener('drop', (e) => {
                    e.preventDefault();
                    card.style.outline = '';
                    const raw = e.dataTransfer.getData('application/x-rr-gallery-id');
                    const draggedId = Number(raw);
                    if (!raw || !Number.isSafeInteger(draggedId) || draggedId === photo.id ||
                        adminMutationPending || isPublishingPhotos) return;
                    const order = movePhotoOrder(galleryImages, draggedId, photo.id);
                    if (!order) return;
                    mutateAdminGallery({ action: 'reorder', order }, 'Ordre mis à jour');
                });

                list.appendChild(card);
            });
        }

        function movePhotoOrder(photos, sourceId, targetId) {
            const ids = photos.map(p => p.id);
            const from = ids.indexOf(sourceId), to = ids.indexOf(targetId);
            if (from < 0 || to < 0 || from === to) return null;
            ids.splice(to, 0, ids.splice(from, 1)[0]);
            return ids;
        }

        async function mutateAdminGallery(payload, success) {
            if (adminMutationPending || isPublishingPhotos) return;
            adminMutationPending = true;
            const list = document.getElementById('adminPhotosList');
            const controls = list ? [...list.querySelectorAll('input, select, button')] : [];
            controls.forEach(el => { el.disabled = true; });
            try {
                const response = await galleryApiCall(payload);
                if (Array.isArray(response.items)) {
                    galleryImages = normalizeGallery(response.items);
                    galleryLoaded = true;
                } else {
                    // Compatibilité avec l'API précédente pendant le déploiement.
                    const p = galleryImages.find(p => p.id === payload.id);
                    if (payload.action === 'rename' && p) p.title = payload.title;
                    if (payload.action === 'recategorize' && p) p.category = payload.category;
                    if (payload.action === 'delete') galleryImages = galleryImages.filter(p => p.id !== payload.id);
                    if (payload.action === 'reorder') {
                        const ranks = new Map(payload.order.map((id,i) => [id,i]));
                        galleryImages.sort((a,b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity));
                    }
                }
                showSuccessMessage('✓ ' + success);
            } catch (err) {
                console.error('Erreur modification galerie :', err);
                alert('❌ Échec de la modification : ' + err.message);
            } finally {
                adminMutationPending = false;
                controls.forEach(el => { el.disabled = false; });
                updateAdminPhotosList();
                initGallery();
            }
        }

        function renamePhoto(id, newTitle) {
            const title = newTitle.trim();
            if (!title || title.length > 120 || /[\u0000-\u001f\u007f]/.test(title)) {
                alert('Titre invalide (1 à 120 caractères).');
                updateAdminPhotosList();
                return;
            }
            return mutateAdminGallery({ action: 'rename', id, title }, 'Nom mis à jour');
        }

        function recategorizePhoto(id, category) {
            return mutateAdminGallery({ action: 'recategorize', id, category }, 'Catégorie mise à jour');
        }

        function escapeHtml(str) {
            return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
        }

        function getCategoryName(category) {
            const names = {
                'salle': 'La Salle',
                'tournois': 'Tournois',
                'cours': 'Cours',
                'events': 'Événements'
            };
            return names[category] || category;
        }

        function deletePhoto(id) {
            if (adminMutationPending || isPublishingPhotos || !galleryImages.some(p => p.id === id)) return;
            if (!confirm('Êtes-vous sûr de vouloir supprimer cette photo ?')) return;
            return mutateAdminGallery({ action: 'delete', id }, 'Photo supprimée');
        }

        function galleryVariant(photo, key) {
            const url = photo.variants?.[key];
            return typeof url === 'string' && /^\/gallery\/(?:variants|images)\/[^?#]+\.webp$/i.test(url) ? url : null;
        }

        function thumbnailUrl(photo) {
            const stored = galleryVariant(photo, 'thumb');
            if (stored) return stored;
            // Legacy photos remain usable while static variants are being generated.
            const match = /^\/gallery\/images\/(\d+\.(?:jpg|jpeg|png|webp|gif))$/i.exec(photo.url);
            return match ? GALLERY_API_URL + '?thumb=' + encodeURIComponent(match[1]) : photo.url;
        }

        const pendingThumbnailSources = new WeakMap();
        let thumbnailObserver = null;
        function setThumbnailSource(img, photo, eager = false) {
            if (eager || typeof IntersectionObserver !== 'function') {
                applyThumbnailSource(img, photo);
                return;
            }
            if (!thumbnailObserver) {
                thumbnailObserver = new IntersectionObserver(entries => {
                    entries.forEach(entry => {
                        const image = entry.target;
                        if (!entry.isIntersecting) {
                            if (!image.isConnected) thumbnailObserver.unobserve(image);
                            return;
                        }
                        thumbnailObserver.unobserve(image);
                        const pending = pendingThumbnailSources.get(image);
                        pendingThumbnailSources.delete(image);
                        if (pending && image.isConnected) applyThumbnailSource(image, pending);
                    });
                }, { rootMargin: '250px' });
            }
            pendingThumbnailSources.set(img, photo);
            thumbnailObserver.observe(img);
        }

        function releaseThumbnailObservers(container) {
            if (!thumbnailObserver || !container) return;
            container.querySelectorAll('img').forEach(img => {
                thumbnailObserver.unobserve(img);
                pendingThumbnailSources.delete(img);
            });
        }

        function applyThumbnailSource(img, photo) {
            let fallback = false;
            img.onerror = () => {
                if (!fallback && img.getAttribute('src') !== photo.url) {
                    fallback = true;
                    img.src = photo.url;
                } else {
                    img.onerror = null;
                    img.classList.add('gallery-image-unavailable');
                    img.alt = 'Photo indisponible : ' + photo.title;
                }
            };
            img.src = thumbnailUrl(photo);
        }

        // === APERÇU ALÉATOIRE DE LA GALERIE DANS LES ACTUALITÉS ===
        let newsPhotoSelection = [];
        let newsPhotoSignature = null;
        let newsPhotoRenderedGrid = null;
        function selectNewsPhotos(photos, previous = [], random = Math.random) {
            const unique = [...new Map(photos.filter(p => p && p.url).map(p => [p.url, p])).values()];
            const byUrl = new Map(unique.map(p => [p.url, p]));
            const selected = [...new Set(previous)].filter(url => byUrl.has(url)).slice(0, 6);
            const chosen = new Set(selected);
            const pool = unique.filter(p => !chosen.has(p.url));
            while (selected.length < 6 && pool.length) {
                const index = Math.floor(random() * pool.length);
                selected.push(pool.splice(index, 1)[0].url);
            }
            return selected.map(url => byUrl.get(url));
        }

        function setNewsSectionLabel(label) {
            const heading = document.querySelector('#card-content-actu > .section-title');
            const toggle = document.querySelector('[aria-controls="card-content-actu"]');
            const toggleTitle = toggle?.querySelector('.section-card-toggle-title');
            if (heading) heading.textContent = label;
            if (toggleTitle) toggleTitle.textContent = label;
            if (toggle) toggle.setAttribute('aria-label', 'Section ' + label + ' — afficher ou masquer');
        }

        function renderNewsPhotoPreview() {
            const section = document.getElementById('newsPhotoPreview');
            if (!section) return;
            const grid = document.getElementById('newsPhotoGrid');
            const recent = document.getElementById('newsRecent');
            const recentTitle = document.getElementById('newsRecentTitle');
            const empty = document.getElementById('newsEmpty');
            const photos = selectNewsPhotos(galleryImages, newsPhotoSelection);
            newsPhotoSelection = photos.map(p => p.url);
            const hasPhotos = photos.length > 0;
            section.hidden = !hasPhotos;
            const upcoming = document.getElementById('actualites-container')?.dataset.upcomingNews === 'true';
            const galleryTitle = document.getElementById('newsGalleryTitle');
            setNewsSectionLabel(hasPhotos && !upcoming ? 'Galerie' : 'Actualités');
            if (recentTitle) recentTitle.hidden = !hasPhotos || upcoming;
            if (galleryTitle) galleryTitle.hidden = !hasPhotos || !upcoming;
            if (recent && empty) recent.hidden = hasPhotos;
            const signature = JSON.stringify(photos.map(p => [p.url, p.title, p.variants]));
            if (signature === newsPhotoSignature && grid === newsPhotoRenderedGrid) return;
            newsPhotoSignature = signature;
            newsPhotoRenderedGrid = grid;
            releaseThumbnailObservers(grid);
            grid.replaceChildren();
            photos.forEach((photo, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'news-photo-thumb';
                button.setAttribute('aria-label', 'Ouvrir la photo : ' + (photo.title || 'Bridge Club Roy René'));
                const img = document.createElement('img');
                img.alt = photo.title || 'Photo du club';
                img.loading = 'eager';
                img.decoding = 'async';
                img.fetchPriority = index < 3 ? 'auto' : 'low';
                setThumbnailSource(img, photo, true);
                button.appendChild(img);
                button.addEventListener('click', () => openLightbox(index, button, photos));
                grid.appendChild(button);
            });
            document.getElementById('newsPhotoAll').onclick = () => {
                filterGallery('all', document.querySelector('.gallery-filters [data-filter="all"]'));
                toggleOverlay('galleryDropdown');
            };
        }

        // === GALLERY INITIALIZATION ===
        function initGallery() {
            renderNewsPhotoPreview();
            filteredImages = activeGalleryCategory === 'all' ? [...galleryImages] :
                galleryImages.filter(img => img.category === activeGalleryCategory);
            const grid = document.getElementById('galleryGrid');
            const modal = document.getElementById('galleryDropdown');
            if (!grid || !modal?.classList.contains('active')) return;
            const signature = JSON.stringify([galleryLoaded, filteredImages.map(p => [p.id,p.url,p.title,p.category,p.variants])]);
            if (signature === fullGallerySignature) return;
            fullGallerySignature = signature;
            releaseThumbnailObservers(grid);
            grid.replaceChildren();
            if (!filteredImages.length) {
                const p = document.createElement('p');
                p.className = 'gallery-empty-message';
                p.textContent = galleryLoaded ? 'Aucune photo dans cette catégorie.' : 'La galerie n’a pas pu être chargée.';
                grid.appendChild(p);
                if (!galleryLoaded) {
                    const retry = document.createElement('button');
                    retry.type = 'button'; retry.className = 'filter-btn'; retry.textContent = 'Réessayer';
                    retry.onclick = async () => { retry.disabled = true; await loadGalleryPublic(); fullGallerySignature = null; initGallery(); };
                    grid.appendChild(retry);
                }
                return;
            }
            filteredImages.forEach((img, index) => {
                const item = document.createElement('div');
                item.className = 'gallery-item';
                item.setAttribute('data-category', img.category);
                item.setAttribute('role', 'button');
                item.setAttribute('tabindex', '0');
                item.setAttribute('aria-label', 'Ouvrir la photo : ' + img.title);
                item.onclick = () => openLightbox(index, item);
                item.onkeydown = event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openLightbox(index, item);
                    }
                };
                item.innerHTML = `
                    <img alt="${escapeHtml(img.title)}" loading="lazy" decoding="async">
                    <div class="gallery-item-overlay">
                        <p class="gallery-item-title">${escapeHtml(img.title)}</p>
                    </div>`;
                setThumbnailSource(item.querySelector('img'), img);
                grid.appendChild(item);
            });
        }

        function filterGallery(category) {
            activeGalleryCategory = category;
            document.querySelectorAll('.gallery-filters [data-filter]').forEach(btn => {
                const active = btn.getAttribute('data-filter') === category;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-pressed', String(active));
            });
            initGallery();
        }

        // === LIGHTBOX FUNCTIONS ===
        let _lightboxTrapCleanup = null;
        let _lightboxOpener = null;

        let lightboxImages = [];
        let _lightboxAnimating = false;
        let _lightboxQueue = [];
        let lightboxPreloads = new Map();
        let lightboxRequest = 0;
        const MAX_QUEUED_NAVIGATION = 2;
        let _lightboxPhaseCleanup = null;
        let _lightboxFocusTimer = null;
        let _lightboxCloseTimer = null;
        let _lightboxTouchTimer = null;

        function openLightbox(index, opener, images = filteredImages) {
            if (!images[index] || document.getElementById('lightbox').classList.contains('active')) return;
            resetLightboxMotion();
            clearTimeout(_lightboxCloseTimer);
            clearTimeout(_lightboxFocusTimer);
            lightboxImages = images.slice();
            currentLightboxIndex = index;
            updateLightbox();
            const lb = document.getElementById('lightbox');
            _lightboxOpener = opener || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
            setModalA11yState(lb, true);
            lb.classList.remove('closing');
            lb.classList.add('active');
            lockScroll();
            _lightboxFocusTimer = setTimeout(() => {
                if (lb.classList.contains('active')) _lightboxTrapCleanup = trapFocus(lb);
            }, 50);
        }

        function closeLightbox() {
            const lb = document.getElementById('lightbox');
            if (!lb.classList.contains('active')) return;
            resetLightboxMotion();
            clearTimeout(_lightboxFocusTimer);
            clearTimeout(_lightboxCloseTimer);
            lb.classList.remove('active');
            lb.classList.add('closing');
            setModalA11yState(lb, false);
            _lightboxCloseTimer = setTimeout(() => lb.classList.remove('closing'), 300);
            unlockScroll();
            if (_lightboxTrapCleanup) { _lightboxTrapCleanup(); _lightboxTrapCleanup = null; }
            const returnTarget = getFocusReturnTarget(_lightboxOpener, null);
            _lightboxOpener = null;
            if (returnTarget) returnTarget.focus({ preventScroll: true });
        }

        function resetLightboxMotion() {
            if (_lightboxPhaseCleanup) _lightboxPhaseCleanup();
            clearTimeout(_lightboxTouchTimer);
            _lightboxAnimating = false;
            _lightboxQueue = [];
            lightboxRequest++;
            lightboxPreloads.clear();
            _lbTouchActive = false;
            _lbHorizontalDrag = false;
            const img = document.getElementById('lightboxImg');
            if (img) {
                img.classList.remove('is-touch-dragging');
                img.style.transition = '';
                img.style.transform = '';
                img.style.opacity = '';
            }
        }

        // Une seule fin de phase, qu'elle provienne de transitionend ou du secours.
        function awaitLightboxPhase(img, timeout, next) {
            let done = false;
            let timer;
            const cleanup = () => {
                done = true;
                clearTimeout(timer);
                img.removeEventListener('transitionend', onEnd);
                if (_lightboxPhaseCleanup === cleanup) _lightboxPhaseCleanup = null;
            };
            const finish = () => {
                if (done) return;
                cleanup();
                next();
            };
            const onEnd = e => {
                if (e.target === img && e.propertyName === 'opacity') finish();
            };
            _lightboxPhaseCleanup = cleanup;
            img.addEventListener('transitionend', onEnd);
            timer = setTimeout(finish, timeout);
        }

        function _advanceLightboxIndex(direction) {
            currentLightboxIndex += direction;
            if (currentLightboxIndex < 0) currentLightboxIndex = lightboxImages.length - 1;
            if (currentLightboxIndex >= lightboxImages.length) currentLightboxIndex = 0;
        }

        function lightboxPhotoUrl(photo) {
            const pixels = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2);
            const medium = galleryVariant(photo, 'medium');
            const large = galleryVariant(photo, 'large');
            const connection = typeof navigator === 'undefined' ? null : navigator.connection;
            const compact = Math.min(window.innerWidth, window.innerHeight) <= 768;
            const constrained = connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType || '');
            return (compact || constrained || pixels <= 1400 ? medium || large : large || medium) || photo.url;
        }

        function prepareLightboxImage(url, priority = 'low') {
            if (lightboxPreloads.has(url)) {
                const existing = lightboxPreloads.get(url);
                if (priority === 'high') existing.image.fetchPriority = 'high';
                return existing;
            }
            const image = new Image();
            image.decoding = 'async';
            image.fetchPriority = priority;
            const ready = new Promise((resolve, reject) => {
                image.onload = () => {
                    if (typeof image.decode === 'function') image.decode().catch(() => {}).then(() => resolve(image));
                    else resolve(image);
                };
                image.onerror = () => reject(new Error('Photo indisponible'));
            });
            // Preload failures are handled when the photo is actually requested.
            ready.catch(() => { if (lightboxPreloads.get(url)?.image === image) lightboxPreloads.delete(url); });
            const entry = { image, ready };
            lightboxPreloads.set(url, entry);
            image.src = url;
            return entry;
        }

        function _preloadLightboxNeighbors() {
            const current = lightboxImages[currentLightboxIndex];
            const needed = new Set(current ? [lightboxPhotoUrl(current), current.url] : []);
            const connection = navigator.connection;
            if (lightboxImages.length > 1 && !connection?.saveData && !/^(slow-)?2g$/.test(connection?.effectiveType || '')) {
                for (const offset of [-1, 1]) {
                    const i = (currentLightboxIndex + offset + lightboxImages.length) % lightboxImages.length;
                    const url = lightboxPhotoUrl(lightboxImages[i]);
                    needed.add(url);
                    prepareLightboxImage(url);
                }
            }
            for (const url of lightboxPreloads.keys()) {
                if (!needed.has(url)) lightboxPreloads.delete(url);
            }
        }

        function navigateLightbox(direction, animated = true) {
            const lb = document.getElementById('lightbox');
            if (!lb.classList.contains('active') || lightboxImages.length < 2) return;
            direction = direction < 0 ? -1 : 1;
            if (_lightboxAnimating) {
                // Garder une réponse immédiate, sans longues files d'attente.
                if (_lightboxQueue.length >= MAX_QUEUED_NAVIGATION) _lightboxQueue.shift();
                _lightboxQueue.push(direction);
                return;
            }
            clearTimeout(_lightboxTouchTimer);
            _lbTouchActive = false;
            _lbHorizontalDrag = false;
            const imageEl = document.getElementById('lightboxImg');
            if (!animated || !imageEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                if (imageEl) {
                    imageEl.classList.remove('is-touch-dragging');
                    imageEl.style.transition = '';
                    imageEl.style.transform = '';
                    imageEl.style.opacity = '';
                }
                _advanceLightboxIndex(direction);
                updateLightbox();
                return;
            }

            _lightboxAnimating = true;
            imageEl.classList.remove('is-touch-dragging');
            const travel = Math.min(window.innerWidth * 0.18, 150);
            const exitX = direction > 0 ? -travel : travel;
            imageEl.style.transition = 'transform 0.12s cubic-bezier(0.4, 0, 1, 1), opacity 0.12s ease-out';
            imageEl.style.transform = `translate3d(${exitX}px, 0, 0)`;
            imageEl.style.opacity = '0';

            awaitLightboxPhase(imageEl, 170, () => {
                _advanceLightboxIndex(direction);
                updateLightbox();
                imageEl.style.transition = 'none';
                imageEl.style.transform = `translate3d(${-exitX * 0.58}px, 0, 0)`;
                imageEl.style.opacity = '0';
                // Force le style initial avant l'animation d'entrée.
                void imageEl.offsetWidth;
                imageEl.style.transition = 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease-out';
                imageEl.style.transform = 'translate3d(0, 0, 0)';
                imageEl.style.opacity = '1';
                awaitLightboxPhase(imageEl, 240, () => {
                    imageEl.style.transition = '';
                    imageEl.style.transform = '';
                    imageEl.style.opacity = '';
                    _lightboxAnimating = false;
                    if (_lightboxQueue.length) navigateLightbox(_lightboxQueue.shift());
                });
            });
        }

        function updateLightbox() {
            const img = lightboxImages[currentLightboxIndex];
            const imageEl = document.getElementById('lightboxImg');
            const request = ++lightboxRequest;
            const preferred = lightboxPhotoUrl(img);
            imageEl.alt = img.title;
            imageEl.classList.remove('gallery-image-unavailable');
            const retry = document.getElementById('lightboxRetry');
            if (retry) retry.hidden = true;
            imageEl.onerror = null;
            imageEl.onload = null;
            // Ne jamais afficher la miniature ni la photo précédente pendant le chargement.
            imageEl.style.visibility = 'hidden';

            const showError = () => {
                if (request !== lightboxRequest) return;
                imageEl.classList.add('gallery-image-unavailable');
                if (retry) retry.hidden = false;
            };
            const showFull = (url, fallback = true) => {
                prepareLightboxImage(url, 'high').ready.then(() => {
                    if (request !== lightboxRequest) return;
                    const reveal = () => {
                        if (request !== lightboxRequest) return;
                        imageEl.classList.remove('gallery-image-unavailable');
                        imageEl.style.visibility = '';
                        if (retry) retry.hidden = true;
                    };
                    imageEl.onerror = showError;
                    imageEl.onload = reveal;
                    imageEl.src = url;
                    // Une image déjà en cache peut être prête sans attendre un nouvel événement.
                    if (imageEl.complete && imageEl.naturalWidth && imageEl.currentSrc === new URL(url, document.baseURI).href) reveal();
                }).catch(() => {
                    if (request !== lightboxRequest) return;
                    if (fallback && url !== img.url) showFull(img.url, false);
                    else showError();
                });
            };
            showFull(preferred);
            if (retry) retry.onclick = () => {
                retry.hidden = true;
                showFull(img.url + (img.url.includes('?') ? '&' : '?') + 'retry=' + Date.now(), false);
            };
            for (const id of ['lightboxPrevBtn','lightboxNextBtn']) {
                const button = document.getElementById(id);
                if (button) button.hidden = lightboxImages.length < 2;
            }
            document.getElementById('lightboxCaption').textContent = img.title;
            document.getElementById('lightboxCounter').textContent = `${currentLightboxIndex + 1} / ${lightboxImages.length}`;
            _preloadLightboxNeighbors();
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            const lightbox = document.getElementById('lightbox');

            if (e.key === 'Escape') {
                // Lightbox en priorité
                if (lightbox && lightbox.classList.contains('active')) { closeLightbox(); return; }

                const welcomePopup = document.getElementById('welcomePopup');
                if (welcomePopup && welcomePopup.classList.contains('active')) { closePopup(); return; }

                // Fermer les overlays ouverts
                const overlayIds = ['adminPanel', 'tarifsDropdown', 'equipeDropdown', 'locationDropdown', 'galleryDropdown'];
                for (const id of overlayIds) {
                    const el = document.getElementById(id);
                    if (el && el.classList.contains('active')) { toggleOverlay(id); return; }
                }

                // Fermer le contact
                const contactModal = document.getElementById('contactModal');
                if (contactModal && contactModal.classList.contains('active')) { toggleContact(); return; }
                return;
            }

            if (!lightbox || !lightbox.classList.contains('active')) return;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                navigateLightbox(e.key === 'ArrowLeft' ? -1 : 1);
            }
        });

        // Close lightbox on background click
        document.getElementById('lightbox').addEventListener('click', (e) => {
            if (e.target.id === 'lightbox') closeLightbox();
        });

        // Touch swipe for lightbox — suivi du doigt + inertie visuelle légère.
        let _lbTouchStartX = 0;
        let _lbTouchStartY = 0;
        let _lbTouchDx = 0;
        let _lbTouchDy = 0;
        let _lbHorizontalDrag = false;
        let _lbTouchActive = false;
        const _lbEl = document.getElementById('lightbox');
        const _lbImg = document.getElementById('lightboxImg');

        _lbEl.addEventListener('touchstart', (e) => {
            if (_lightboxAnimating || lightboxImages.length < 2 || e.touches.length !== 1 || e.target.closest?.('button')) return;
            clearTimeout(_lightboxTouchTimer);
            _lbTouchActive = true;
            _lbTouchStartX = e.touches[0].clientX;
            _lbTouchStartY = e.touches[0].clientY;
            _lbTouchDx = 0;
            _lbTouchDy = 0;
            _lbHorizontalDrag = false;
            _lbImg.classList.add('is-touch-dragging');
        }, { passive: true });

        _lbEl.addEventListener('touchmove', (e) => {
            if (!_lbTouchActive || _lightboxAnimating || e.touches.length !== 1) return;
            _lbTouchDx = e.touches[0].clientX - _lbTouchStartX;
            _lbTouchDy = e.touches[0].clientY - _lbTouchStartY;

            if (!_lbHorizontalDrag && Math.abs(_lbTouchDx) > 8 && Math.abs(_lbTouchDx) > Math.abs(_lbTouchDy) * 1.08) {
                _lbHorizontalDrag = true;
            }
            if (!_lbHorizontalDrag) return;

            e.preventDefault();
            const visualDx = _lbTouchDx * 0.72;
            const fade = Math.max(0.72, 1 - Math.abs(_lbTouchDx) / Math.max(window.innerWidth, 1) * 0.34);
            _lbImg.style.transform = `translate3d(${visualDx}px, 0, 0)`;
            _lbImg.style.opacity = String(fade);
        }, { passive: false });

        _lbEl.addEventListener('touchend', () => {
            if (!_lbTouchActive || _lightboxAnimating) return;
            _lbTouchActive = false;
            _lbImg.classList.remove('is-touch-dragging');

            const shouldChange = _lbHorizontalDrag && Math.abs(_lbTouchDx) > 42;
            if (shouldChange) {
                navigateLightbox(_lbTouchDx < 0 ? 1 : -1, true);
            } else {
                _lbImg.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease-out';
                _lbImg.style.transform = 'translate3d(0, 0, 0)';
                _lbImg.style.opacity = '1';
                _lightboxTouchTimer = setTimeout(() => {
                    if (!_lightboxAnimating && !_lbTouchActive) {
                        _lbImg.style.transition = '';
                        _lbImg.style.transform = '';
                        _lbImg.style.opacity = '';
                    }
                }, 300);
            }
            _lbHorizontalDrag = false;
        }, { passive: true });

        _lbEl.addEventListener('touchcancel', () => {
            if (!_lbTouchActive) return;
            _lbTouchActive = false;
            _lbHorizontalDrag = false;
            _lbImg.classList.remove('is-touch-dragging');
            _lbImg.style.transition = 'transform 0.22s ease-out, opacity 0.18s ease-out';
            _lbImg.style.transform = 'translate3d(0, 0, 0)';
            _lbImg.style.opacity = '1';
            _lightboxTouchTimer = setTimeout(() => {
                if (!_lightboxAnimating && !_lbTouchActive) {
                    _lbImg.style.transition = '';
                    _lbImg.style.transform = '';
                    _lbImg.style.opacity = '';
                }
            }, 300);
        }, { passive: true });
