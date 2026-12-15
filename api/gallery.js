// api/gallery.js
//
// Endpoint serverless pour la galerie photo du Bridge Club Roy René.
// Le mot de passe admin ET le token GitHub restent CÔTÉ SERVEUR en permanence :
// aucun des deux n'est jamais envoyé au navigateur.
//
// Variables d'environnement à configurer sur Vercel (Project Settings > Environment Variables) :
//   GITHUB_TOKEN        Fine-grained PAT, scope "Contents: Read and write" sur le repo cible UNIQUEMENT
//   GITHUB_OWNER        ex: "CapGui13"
//   GITHUB_REPO         ex: "RR"
//   GITHUB_BRANCH       ex: "main" (optionnel, défaut "main")
//   GALLERY_JSON_PATH   ex: "gallery/gallery.json" (optionnel, valeur par défaut ci-dessous)
//   GALLERY_IMAGES_DIR  ex: "gallery/images" (optionnel, valeur par défaut ci-dessous)
//   ADMIN_PASSWORD      mot de passe en clair choisi par toi (jamais commité dans le code)
//   ADMIN_SESSION_SECRET optionnel, secret additionnel pour signer les connexions mémorisées
//   ALLOWED_ORIGINS     optionnel, liste séparée par des virgules. Par défaut : domaines officiels du club.

const crypto = require('crypto');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_OWNER = process.env.GITHUB_OWNER;
const GITHUB_REPO = process.env.GITHUB_REPO;
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const GALLERY_JSON_PATH = process.env.GALLERY_JSON_PATH || 'gallery/gallery.json';
const GALLERY_IMAGES_DIR = process.env.GALLERY_IMAGES_DIR || 'gallery/images';
const { buildGalleryVariants, variantPaths } = require('../lib/gallery-variants.cjs');


function galleryImagePathFromUrl(url) {
  if (typeof url !== 'string' || !url) return null;

  // Nouveau format : URL locale du site, ex. /gallery/images/123.jpg
  const localPrefix = `/${GALLERY_IMAGES_DIR}/`;
  if (url.startsWith(localPrefix)) return url.slice(1);

  // URL absolue same-origin éventuelle.
  try {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith(localPrefix)) return parsed.pathname.slice(1);
  } catch {}

  // Compatibilité avec les anciens manifests raw.githubusercontent.com.
  const marker = `/${BRANCH}/`;
  const idx = url.indexOf(marker);
  if (idx !== -1) {
    const legacyPath = url.slice(idx + marker.length);
    if (legacyPath.startsWith(`${GALLERY_IMAGES_DIR}/`)) return legacyPath;
  }

  return null;
}
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET
  ? `${process.env.ADMIN_SESSION_SECRET}\0${ADMIN_PASSWORD || ''}`
  : ADMIN_PASSWORD;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.roy-rene-bridge.com',
  'https://roy-rene-bridge.com'
];
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || DEFAULT_ALLOWED_ORIGINS.join(','))
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);

const ALLOWED_CATEGORIES = new Set(['salle', 'tournois', 'cours', 'events']);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 Mo décodés (marge sûre sous la limite de body Vercel après Base64/JSON)
const MAX_TITLE_LENGTH = 120;
const MAX_REORDER_ITEMS = 500;

// === Anti brute-force (protection best-effort en mémoire) ===
const failedAttempts = new Map();
const MAX_ATTEMPTS_BEFORE_LOCKOUT = 8;
const LOCKOUT_MS = 5 * 60 * 1000;
const MAX_TRACKED_IPS = 10000;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkRateLimit(ip) {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  const elapsed = Date.now() - entry.lastAttempt;
  if (entry.count >= MAX_ATTEMPTS_BEFORE_LOCKOUT && elapsed < LOCKOUT_MS) return true;
  if (elapsed >= LOCKOUT_MS) {
    failedAttempts.delete(ip);
    return false;
  }
  const delay = Math.min(entry.count * 500, 5000);
  if (delay > 0) await sleep(delay);
  return false;
}

function recordFailedAttempt(ip) {
  const now = Date.now();
  if (failedAttempts.size >= MAX_TRACKED_IPS && !failedAttempts.has(ip)) {
    for (const [key, value] of failedAttempts) {
      if (now - value.lastAttempt >= LOCKOUT_MS) failedAttempts.delete(key);
    }
    if (failedAttempts.size >= MAX_TRACKED_IPS) failedAttempts.delete(failedAttempts.keys().next().value);
  }
  const entry = failedAttempts.get(ip) || { count: 0, lastAttempt: 0 };
  entry.count += 1;
  entry.lastAttempt = Date.now();
  failedAttempts.set(ip, entry);
}

function clearFailedAttempts(ip) {
  failedAttempts.delete(ip);
}

const API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;

const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

function applyCors(req, res) {
  const origin = req.headers.origin;
  const allowed = !origin || ALLOWED_ORIGINS.has(origin);

  if (origin && allowed) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  return allowed;
}

function checkPassword(password) {
  if (!ADMIN_PASSWORD || typeof password !== 'string') return false;
  const a = Buffer.from(password);
  const b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function createAdminSessionToken() {
  if (!ADMIN_SESSION_SECRET) return null;
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ v: 2, iat: now })).toString('base64url');
  const signature = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminSessionToken(token) {
  if (!ADMIN_SESSION_SECRET || typeof token !== 'string' || token.length > 1024) return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;

  const expected = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(parts[0]).digest();
  let received;
  try { received = Buffer.from(parts[1], 'base64url'); } catch { return false; }
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return false;

  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!payload || !Number.isSafeInteger(payload.iat)) return false;
    // v2 : connexion mémorisée sans expiration automatique.
    // v1 : anciens jetons 30 jours conservés jusqu'à leur expiration pour compatibilité.
    if (payload.v === 2) return true;
    if (payload.v === 1) {
      const now = Math.floor(Date.now() / 1000);
      return Number.isSafeInteger(payload.exp) && payload.exp > now;
    }
    return false;
  } catch {
    return false;
  }
}

function normalizeTitle(value) {
  if (typeof value !== 'string') return null;
  const title = value.trim();
  if (!title || title.length > MAX_TITLE_LENGTH) return null;
  if(/[\u0000-\u001F\u007F]/.test(title)) return null;
  return title;
}

function isValidCategory(value) {
  return typeof value === 'string' && ALLOWED_CATEGORIES.has(value);
}

function isValidId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function hasExpectedImageSignature(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  }
  if (mime === 'image/png') {
    const png = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    return buffer.length >= png.length && buffer.subarray(0, png.length).equals(png);
  }
  if (mime === 'image/webp') {
    return buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  if (mime === 'image/gif') {
    const signature = buffer.toString('ascii', 0, 6);
    return signature === 'GIF87a' || signature === 'GIF89a';
  }
  return false;
}

function parseImageDataUrl(image) {
  if (typeof image !== 'string') return { error: 'Format d\'image invalide' };

  if (image.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 128) return { error: 'Image trop volumineuse (3 Mo maximum)' };
  const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  if (!match) return { error: 'Format d\'image non autorisé (JPEG, PNG, WebP ou GIF uniquement)' };

  const mime = match[1];
  const base64Data = match[2];
  if (base64Data.length % 4 !== 0) return { error: 'Données d\'image invalides' };

  const buffer = Buffer.from(base64Data, 'base64');
  if (!buffer.length) return { error: 'Image vide' };
  if (buffer.length > MAX_IMAGE_BYTES) return { error: 'Image trop volumineuse (3 Mo maximum)' };
  if (!hasExpectedImageSignature(buffer, mime)) return { error: 'Le contenu du fichier ne correspond pas au format annoncé' };

  return { mime, ext: MIME_EXT[mime], base64Data };
}

// Décoder et réencoder les images : refuse les fichiers corrompus et supprime EXIF/GPS.
async function sanitizeImage(parsed) {
  const sharp = require('sharp');
  const input = Buffer.from(parsed.base64Data, 'base64');
  const animated = parsed.ext === 'gif' || parsed.ext === 'webp';
  let pipeline = sharp(input, { animated, failOn: 'warning', limitInputPixels: 40000000 });
  const metadata = await pipeline.metadata();
  if (!metadata.width || !metadata.height || metadata.width * (metadata.pageHeight || metadata.height) * (metadata.pages || 1) > 40000000) {
    throw new Error('Dimensions trop importantes');
  }
  if ((metadata.pages || 1) === 1) pipeline = pipeline.rotate();
  const output = await pipeline.toFormat(parsed.ext === 'jpg' ? 'jpeg' : parsed.ext).toBuffer();
  if (!output.length || output.length > MAX_IMAGE_BYTES) throw new Error('Image trop volumineuse après traitement');
  return { ...parsed, base64Data: output.toString('base64') };
}

async function ghFetch(path, options = {}) {
  return fetch(`${API_BASE}${path}`, {
    ...options,
    signal: options.signal || AbortSignal.timeout(15000),
    headers: {
      'Authorization': `Bearer ${GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
}

// Git Data API : manifeste et fichiers modifiés dans un seul commit atomique.
async function gitJson(path, method = 'GET', body) {
  const res = await ghFetch(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!res.ok) {
    const err = new Error('GitHub HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function branchSnapshot() {
  const ref = await gitJson('/git/ref/heads/' + encodeURIComponent(BRANCH));
  const head = ref.object.sha;
  const commit = await gitJson('/git/commits/' + head);
  const tree = await gitJson('/git/trees/' + commit.tree.sha + '?recursive=1');
  if (tree.truncated) throw new Error('Arbre Git incomplet');
  const files = new Map(tree.tree.filter(e => e.type === 'blob').map(e => [e.path, e]));
  const manifest = files.get(GALLERY_JSON_PATH);
  let items = [];
  if (manifest) {
    const blob = await gitJson('/git/blobs/' + manifest.sha);
    try { items = JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8')); }
    catch { throw new Error('gallery.json est invalide'); }
    if (!Array.isArray(items)) throw new Error('gallery.json est invalide');
  }
  return { head, tree: commit.tree.sha, files, items };
}

async function makeBlob(content, encoding = 'utf-8') {
  return (await gitJson('/git/blobs', 'POST', { content, encoding })).sha;
}

async function commitGalleryChange(transform, message) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const snapshot = await branchSnapshot();
    const change = await transform(snapshot);
    if (!change.entries) return { ...change, items: snapshot.items };
    const manifestSha = await makeBlob(JSON.stringify(change.items, null, 2));
    const tree = await gitJson('/git/trees', 'POST', {
      base_tree: snapshot.tree,
      tree: [...change.entries, { path: GALLERY_JSON_PATH, mode: '100644', type: 'blob', sha: manifestSha }]
    });
    const commit = await gitJson('/git/commits', 'POST', {
      message, tree: tree.sha, parents: [snapshot.head]
    });
    try {
      await gitJson('/git/refs/heads/' + encodeURIComponent(BRANCH), 'PATCH', { sha: commit.sha, force: false });
      return change;
    } catch (err) {
      if (![409, 422].includes(err.status)) throw err;
      const latest = await gitJson('/git/ref/heads/' + encodeURIComponent(BRANCH));
      if (latest.object.sha === snapshot.head) throw err;
      if (attempt === 3) throw new Error('La galerie a été modifiée simultanément. Réessayez.');
      await sleep(100 * (attempt + 1));
    }
  }
}

async function serveThumbnail(req, res) {
  const thumb = req.query?.thumb ?? new URL(req.url, 'http://localhost').searchParams.get('thumb');
  if (typeof thumb !== 'string' || !/^\d+\.(?:jpg|jpeg|png|webp|gif)$/i.test(thumb)) {
    res.status(400).json({ ok: false, error: 'Miniature invalide' });
    return;
  }
  try {
    const source = await ghFetch('/contents/' + GALLERY_IMAGES_DIR + '/' + encodeURIComponent(thumb) +
      '?ref=' + encodeURIComponent(BRANCH), { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (!source.ok) { res.status(source.status === 404 ? 404 : 502).end(); return; }
    const input = Buffer.from(await source.arrayBuffer());
    if (!input.length || input.length > MAX_IMAGE_BYTES) { res.status(413).end(); return; }
    const sharp = require('sharp');
    const output = await sharp(input, { limitInputPixels: 40000000 }).rotate()
      .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 72 }).toBuffer();
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    res.status(200).send(output);
  } catch (err) {
    console.error('Miniature indisponible :', err.message);
    res.status(502).end();
  }
}

module.exports = async function handler(req, res) {
  const corsAllowed = applyCors(req, res);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    if (!corsAllowed) { res.status(403).end(); return; }
    res.status(204).end();
    return;
  }
  if (!corsAllowed) { res.status(403).json({ ok: false, error: 'Origine non autorisée' }); return; }
  if (req.method === 'GET') { await serveThumbnail(req, res); return; }
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'Méthode non autorisée' }); return; }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ ok: false, error: 'Requête invalide' }); return;
  }
  const { action, password, sessionToken } = body;
  const ip = getClientIp(req);
  const sessionIsValid = verifyAdminSessionToken(sessionToken);

  if (!sessionIsValid) {
    if (sessionToken && !password) {
      res.status(401).json({ ok: false, error: 'Connexion mémorisée invalide' });
      return;
    }
    if (await checkRateLimit(ip)) {
      res.status(429).json({ ok: false, error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      return;
    }
    if (!checkPassword(password)) {
      recordFailedAttempt(ip);
      res.status(401).json({ ok: false, error: 'Mot de passe incorrect' });
      return;
    }
    clearFailedAttempts(ip);
  }

  try {
    if (action === 'verify') {
      const response = { ok: true };
      if (!sessionIsValid && body.remember === true) response.sessionToken = createAdminSessionToken();
      res.status(200).json(response);
      return;
    }

    if (action === 'upload') {
      const title = normalizeTitle(body.title);
      const category = body.category;
      if (!title || !isValidCategory(category)) {
        res.status(400).json({ ok: false, error: 'Titre ou catégorie invalide' }); return;
      }
      let parsedImage = parseImageDataUrl(body.image);
      if (parsedImage.error) {
        res.status(400).json({ ok: false, error: parsedImage.error }); return;
      }
      try { parsedImage = await sanitizeImage(parsedImage); }
      catch (err) {
        console.warn('Image refusée :', err.message);
        res.status(400).json({ ok: false, error: 'Image illisible, corrompue ou trop volumineuse après traitement.' }); return;
      }
      const uploadKey = typeof body.uploadKey === 'string' && /^[a-zA-Z0-9-]{8,100}$/.test(body.uploadKey) ? body.uploadKey : null;
      let imageSha, variantBlobs;
      const change = await commitGalleryChange(async snapshot => {
        if (uploadKey) {
          const existing = snapshot.items.find(p => p.uploadKey === uploadKey);
          if (existing) return { photo: existing };
        }
        let id, imagePath;
        do {
          id = Date.now() * 1000 + crypto.randomInt(1000);
          imagePath = GALLERY_IMAGES_DIR + '/' + id + '.' + parsedImage.ext;
        } while (snapshot.items.some(p => p.id === id) || snapshot.files.has(imagePath));
        imageSha ||= await makeBlob(parsedImage.base64Data, 'base64');
        if (!variantBlobs) {
          const generated = await buildGalleryVariants(Buffer.from(parsedImage.base64Data, 'base64'));
          variantBlobs = await Promise.all(Object.entries(generated).map(async ([key, buffer]) =>
            [key, await makeBlob(buffer.toString('base64'), 'base64')]));
        }
        const paths = variantPaths(imagePath);
        const variants = Object.fromEntries(variantBlobs.map(([key]) => [key, '/' + paths[key]]));
        const photo = { id, url: '/' + imagePath, title, category, variants, ...(uploadKey ? { uploadKey } : {}) };
        return { photo, items: [photo, ...snapshot.items],
          entries: [{ path: imagePath, mode: '100644', type: 'blob', sha: imageSha },
            ...variantBlobs.map(([key, sha]) => ({ path: paths[key], mode: '100644', type: 'blob', sha }))] };
      }, 'Ajout photo galerie : ' + title);
      res.status(200).json({ ok: true, photo: change.photo, items: change.items }); return;
    }

    if (action === 'delete' || action === 'rename' || action === 'recategorize') {
      const id = body.id;
      const title = action === 'rename' ? normalizeTitle(body.title) : null;
      if (!isValidId(id) || (action === 'rename' && !title) ||
          (action === 'recategorize' && !isValidCategory(body.category))) {
        res.status(400).json({ ok: false, error: 'Identifiant ou valeur invalide' }); return;
      }
      const change = await commitGalleryChange(snapshot => {
        const photo = snapshot.items.find(p => p.id === id);
        if (!photo) return { missing: action !== 'delete' };
        if (action === 'delete') {
          const path = galleryImagePathFromUrl(photo.url);
          const items = snapshot.items.filter(p => p.id !== id);
          const entries = path && snapshot.files.has(path) && !items.some(p => galleryImagePathFromUrl(p.url) === path)
            ? [{ path, mode: '100644', type: 'blob', sha: null }] : [];
          if (path && !items.some(p => galleryImagePathFromUrl(p.url) === path)) {
            for (const variant of Object.values(variantPaths(path))) {
              if (snapshot.files.has(variant)) entries.push({ path: variant, mode: '100644', type: 'blob', sha: null });
            }
          }
          return { items, entries };
        }
        const items = snapshot.items.map(p => p.id !== id ? p :
          { ...p, ...(action === 'rename' ? { title } : { category: body.category }) });
        return { items, entries: [] };
      }, 'Galerie : ' + action + ' #' + id);
      if (change.missing) { res.status(404).json({ ok: false, error: 'Photo introuvable' }); return; }
      res.status(200).json({ ok: true, items: change.items }); return;
    }

    if (action === 'reorder') {
      const { order } = body;
      const validOrder = Array.isArray(order) && order.length <= MAX_REORDER_ITEMS &&
        order.every(isValidId) && new Set(order).size === order.length;
      if (!validOrder) { res.status(400).json({ ok: false, error: 'Ordre invalide' }); return; }
      const change = await commitGalleryChange(snapshot => {
        const byId = new Map(snapshot.items.map(p => [p.id, p]));
        const requested = new Set(order);
        const items = order.map(id => byId.get(id)).filter(Boolean);
        snapshot.items.forEach(p => { if (!requested.has(p.id)) items.push(p); });
        return { items, entries: [] };
      }, 'Réordonnancement galerie');
      res.status(200).json({ ok: true, items: change.items }); return;
    }

    res.status(400).json({ ok: false, error: 'Action inconnue' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erreur serveur. Réessayez dans quelques instants.' });
  }
};
