import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const jsQRmod = require('../.qrcheck/jsqr/package/dist/jsQR.js');
const jsQR = jsQRmod.default || jsQRmod;
const { PNG } = require('../.qrcheck/pngjs/package/lib/png.js');

const file = process.argv[2] || 'jiuko-tryon/.shots/phone-desktop2.png';
const png = PNG.sync.read(fs.readFileSync(file));
const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
if (!code) {
  console.log('NO_QR_FOUND');
  process.exit(1);
}
console.log('DECODED:', code.data);
