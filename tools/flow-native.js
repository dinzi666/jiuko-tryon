(async () => {
  window.JiukoNative = {
    isNative: true,
    platform: 'android',
    Filesystem: {
      writeFile: async () => ({ uri: 'file:///cache/jiuko.jpg' })
    },
    Directory: { Cache: 'CACHE' },
    Media: {
      savePhoto: async () => {
        window.__savedToAlbum = true;
      }
    }
  };

  const mod = await import('/js/native.js');
  const ok = await mod.saveImageToAlbum(new Blob(['x'], { type: 'image/jpeg' }), 'jiuko.jpg');
  return JSON.stringify({ native: mod.isNative(), saved: ok, albumCalled: Boolean(window.__savedToAlbum) });
})()
