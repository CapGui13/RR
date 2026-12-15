'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGalleryVariants, variantPaths } = require('../lib/gallery-variants.cjs');
const manifest = 'gallery/gallery.json';
async function exists(file) {
  try { return (await fs.stat(file)).isFile(); } catch { return false; }
}
async function run() {
  const original = JSON.parse(await fs.readFile(manifest, 'utf8'));
  let count = 0, bytes = 0;
  for (const photo of original) {
    if (!/^\/gallery\/images\/\d+\.(jpg|jpeg|png|webp|gif)$/i.test(photo.url)) continue;
    const source = photo.url.slice(1);
    const paths = variantPaths(source);
    if (photo.variants?.thumb && (await Promise.all(Object.entries(photo.variants).map(async ([key,url]) => paths[key] && url === '/' + paths[key] && await exists(paths[key])))).every(Boolean)) continue;
    const generated = await buildGalleryVariants(await fs.readFile(source));
    const variants = {};
    for (const [key, buffer] of Object.entries(generated)) {
      await fs.mkdir(path.dirname(paths[key]), { recursive: true });
      await fs.writeFile(paths[key], buffer);
      variants[key] = '/' + paths[key];
      bytes += buffer.length;
    }
    photo.variants = variants;
    count++;
    console.log(source + ': ' + Object.entries(generated).map(([k,b]) => k + '=' + Math.round(b.length/1024) + ' KiB').join(', '));
  }
  if (count) await fs.writeFile(manifest, JSON.stringify(original,null,2)+'\n');
  console.log(count + ' photos traitées, ' + Math.round(bytes/1024) + ' KiB de variantes');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
