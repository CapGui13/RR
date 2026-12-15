'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { buildGalleryVariants, variantPaths } = require('../lib/gallery-variants.cjs');
test('variantes WebP : tailles, aspect et absence d’agrandissement', async () => {
  const input = await sharp({create:{width:2400,height:1200,channels:3,background:'#537a90'}}).jpeg().toBuffer();
  const variants = await buildGalleryVariants(input);
  for (const [key,width] of Object.entries({thumb:480,medium:1200,large:2000})) {
    const meta = await sharp(variants[key]).metadata();
    assert.equal(meta.format,'webp');
    assert.equal(meta.width,width);
    assert.equal(meta.height,width/2);
  }
  const small = await sharp({create:{width:90,height:60,channels:3,background:'#ccc'}}).png().toBuffer();
  assert.equal((await sharp((await buildGalleryVariants(small)).large).metadata()).width,90);
  assert.equal(variantPaths('gallery/images/123.jpg').thumb,'gallery/variants/123.jpg.thumb.webp');
});
