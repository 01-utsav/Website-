const sharp = require('sharp');
const fs = require('fs');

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

convertImage();
