'use strict';
const sharp = require('sharp');

const SIZES = { thumb: [480, 72], medium: [1200, 80], large: [2000, 85] };

function variantPaths(imagePath) {
  // Retain original extension to avoid collisions between unrelated originals.
  const stem = imagePath.replace(/\/images\//, '/variants/');
  return Object.fromEntries(Object.keys(SIZES).map(key => [key, stem + '.' + key + '.webp']));
}

async function buildGalleryVariants(input) {
  const options = { limitInputPixels: 40000000, failOn: 'warning' };
  const metadata = await sharp(input, options).metadata();
  // Preserve animations in the lightbox: use the original for animated files.
  const keys = (metadata.pages || 1) > 1 ? ['thumb'] : Object.keys(SIZES);
  const variants = {};
  // Sequential transforms keep peak memory bounded on the serverless worker.
  for (const key of keys) {
    const [size, quality] = SIZES[key];
    variants[key] = await sharp(input, options).rotate()
      .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 3 }).toBuffer();
  }
  return variants;
}
module.exports = { SIZES, variantPaths, buildGalleryVariants };
