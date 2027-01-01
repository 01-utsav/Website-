/**
 * @file convert.js
 * @description Build utility to optimize the main avatar image.
 * Uses the 'sharp' library to compress and convert JPG formats to high-performance WebP formats.
 */

const sharp = require('sharp');
const fs = require('fs');

/**
 * Converts the raw avatar JPEG to WebP format.
 * Reduces file size and speeds up image loading in the hero section.
 */
async function convertImage() {
  try {
    await sharp('./assets/img/Utsav_avatar.JPG')
      .webp({ quality: 80 })
      .toFile('./assets/img/Utsav_avatar.webp');
    console.log('Successfully converted image to WebP');
  } catch (error) {
    console.error('Error converting image:', error);
  }
}

// Execute conversion on run
convertImage();

