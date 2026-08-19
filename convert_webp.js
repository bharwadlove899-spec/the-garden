const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const srcDir = path.join(__dirname, 'frames');
const destDir = path.join(__dirname, 'frames_webp');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir);
}

async function convert() {
  const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.jpg')).sort();
  console.log(`Converting ${files.length} frames to optimized WebP...`);

  let totalSrc = 0;
  let totalDest = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const srcPath = path.join(srcDir, file);
    const destName = file.replace('.jpg', '.webp');
    const destPath = path.join(destDir, destName);

    const srcStat = fs.statSync(srcPath);
    totalSrc += srcStat.size;

    await sharp(srcPath)
      .webp({ quality: 68, effort: 5, smartSubsample: true })
      .toFile(destPath);

    const destStat = fs.statSync(destPath);
    totalDest += destStat.size;

    if ((i + 1) % 50 === 0 || i === files.length - 1) {
      console.log(`Converted ${i + 1}/${files.length} frames...`);
    }
  }

  console.log(`Finished conversion!`);
  console.log(`Original JPG size: ${(totalSrc / (1024*1024)).toFixed(2)} MB`);
  console.log(`Optimized WebP size: ${(totalDest / (1024*1024)).toFixed(2)} MB`);
  console.log(`Bandwidth reduction: ${Math.round((1 - totalDest/totalSrc) * 100)}%`);
}

convert().catch(console.error);
