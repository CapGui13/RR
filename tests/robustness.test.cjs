const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const source = fs.readFileSync('api/gallery.js','utf8');
const sandbox = { require, Buffer, URL, AbortSignal, console, setTimeout, clearTimeout, process: { env: { ADMIN_PASSWORD: 'test-password', ADMIN_SESSION_SECRET: 'test-secret', GITHUB_OWNER:'test', GITHUB_REPO:'test' } }, module: { exports: {} } };
vm.createContext(sandbox);
vm.runInContext(source + '\nmodule.exports.helpers = {parseImageDataUrl, createAdminSessionToken, verifyAdminSessionToken, sanitizeImage, checkPassword};', sandbox);
const h = sandbox.module.exports.helpers;
test('session mémorisée : signature valide, falsification et jeton surdimensionné rejetés', () => {
  const token = h.createAdminSessionToken();
  assert.equal(h.verifyAdminSessionToken(token), true);
  assert.equal(h.verifyAdminSessionToken(token.split('.')[0] + '.' + Buffer.alloc(32).toString('base64url')), false);
  assert.equal(h.verifyAdminSessionToken('x'.repeat(1025)), false);
  assert.equal(h.checkPassword('test-password'), true);
  assert.equal(h.checkPassword('wrong-password'), false);
});
test('image : format et taille validés', () => {
  assert.ok(h.parseImageDataUrl('data:image/svg+xml;base64,AAAA').error);
  assert.ok(h.parseImageDataUrl('data:image/jpeg;base64,AAAA').error);
  assert.ok(h.parseImageDataUrl('data:image/png;base64,' + 'A'.repeat(4200000)).error);
});
test('image : décodage réel et retrait des métadonnées', async () => {
  const sharp = require('sharp');
  const img = await sharp({create:{width:12,height:8,channels:3,background:'#236945'}}).jpeg().withMetadata().toBuffer();
  const parsed = h.parseImageDataUrl('data:image/jpeg;base64,'+img.toString('base64'));
  const clean = await h.sanitizeImage(parsed);
  const meta = await sharp(Buffer.from(clean.base64Data,'base64')).metadata();
  assert.equal(meta.width,12);
  assert.equal(meta.height,8);
  assert.equal(meta.exif,undefined);
  await assert.rejects(h.sanitizeImage({ext:'jpg',base64Data:Buffer.from([255,216,255,0,0,0]).toString('base64')}));
});
test('API : méthode non autorisée, origine interdite et session invalide', async () => {
  async function call(req) {
    const result = {headers:{}};
    const res = {setHeader(k,v){result.headers[k]=v;},status(n){result.status=n;return this;},json(body){result.body=body;return this;},end(){return this;}};
    await sandbox.module.exports({headers:{},socket:{},...req},res);
    return result;
  }
  assert.equal((await call({method:'PUT'})).status,405);
  assert.equal((await call({method:'POST',headers:{origin:'https://example.invalid'}})).status,403);
  const invalid = await call({method:'POST',body:{action:'verify',sessionToken:'wrong'}});
  assert.equal(invalid.status,401);
  assert.equal(invalid.headers['Cache-Control'],'no-store');
});
