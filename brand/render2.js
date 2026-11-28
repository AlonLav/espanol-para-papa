const sharp = require('/opt/npm-tools/node_modules/sharp');
(async () => {
  const fg = require('fs').readFileSync('fg.svg');
  const d = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
  for (const k in d) await sharp(fg, { density: 300 }).resize(d[k], d[k]).png().toFile(`fg-${k}.png`);
  const L = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  console.log('ok');
})();
