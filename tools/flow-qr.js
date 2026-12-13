(async () => {
  const canvas = document.querySelector('.qr-wrap canvas');
  if (!canvas) return 'no canvas';
  if (!('BarcodeDetector' in window)) return 'no BarcodeDetector';
  try {
    const det = new BarcodeDetector({ formats: ['qr_code'] });
    const codes = await det.detect(canvas);
    return JSON.stringify({ count: codes.length, value: codes[0]?.rawValue || null });
  } catch (err) {
    return 'detect failed: ' + err.message;
  }
})()
