const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');

let sharp;
try { sharp = require('sharp'); } catch (e) { sharp = null; }

function optimize(filePath, options = {}) {
  if (!sharp) return Promise.resolve();
  const maxWidth = options.maxWidth || 1200;
  const quality = options.quality || 80;

  return sharp(filePath)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .png({ quality, compressionLevel: 9 })
    .webp({ quality })
    .toBuffer()
    .then(buf => fs.promises.writeFile(filePath, buf))
    .catch(() => {});
}

function getExt(mime) {
  const map = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
  return map[mime] || '.jpg';
}

module.exports = { optimize, getExt };
