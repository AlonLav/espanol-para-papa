const sharp = require('/opt/npm-tools/node_modules/sharp');
const fs = require('fs');
(async () => {
  const svg = fs.readFileSync('logo.svg');
  await sharp(svg, { density: 300 }).resize(1024, 1024).png().toFile('logo-1024.png');
  for (const s of [16, 24, 32, 48, 64, 72, 96, 128, 144, 180, 192, 256, 512]) await sharp(svg, { density: 300 }).resize(s, s).png().toFile(`logo-${s}.png`);
  console.log('ok');
})();
