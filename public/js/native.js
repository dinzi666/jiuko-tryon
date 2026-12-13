/* 原生能力封装：不在 App 里时全部安全返回 null / false，网页版不受影响。 */

const N = () => globalThis.JiukoNative;

export function isNative() {
  return Boolean(N()?.isNative);
}

export function nativePlatform() {
  return N()?.platform || 'web';
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataURLToBlob(dataUrl) {
  const [head, b64] = String(dataUrl).split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function getPhoto(source) {
  const n = N();
  if (!n?.Camera) return null;
  try {
    const photo = await n.Camera.getPhoto({
      resultType: n.CameraResultType.DataUrl,
      source,
      quality: 88,
      width: 1600,
      correctOrientation: true
    });
    if (photo?.dataUrl) return dataURLToBlob(photo.dataUrl);
    if (photo?.base64String) return dataURLToBlob(`data:image/jpeg;base64,${photo.base64String}`);
    return null;
  } catch (err) {
    if (String(err?.message || err).toLowerCase().includes('cancel')) return null;
    console.warn('native camera failed', err);
    return null;
  }
}

export function nativeTakePhoto() {
  const n = N();
  return getPhoto(n?.CameraSource?.Camera ?? 'CAMERA');
}

export function nativePickPhoto() {
  const n = N();
  return getPhoto(n?.CameraSource?.Photos ?? 'PHOTOS');
}

/**
 * 保存图片到系统相册。
 * Android 走 MediaStore，iOS 走 Photos；失败返回 false，让调用方回退到下载/分享。
 */
export async function saveImageToAlbum(blob, filename = 'jiuko.jpg') {
  const n = N();
  if (!n?.Filesystem || !n?.Media) return false;

  const base64 = await blobToBase64(blob);
  const written = await n.Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: n.Directory?.Cache || 'CACHE',
    recursive: true
  });

  try {
    // Android 12 及以下写相册需要存储权限；插件自己会弹系统授权框
    await n.Media.requestPermissions?.();
    await n.Media.savePhoto({ path: written.uri });
    return true;
  } catch (err) {
    console.warn('Media.savePhoto failed', err);
  }

  if (n.Share?.share) {
    try {
      await n.Share.share({ title: '保存到相册', files: [written.uri] });
      return true;
    } catch (err) {
      console.warn('Share failed', err);
    }
  }
  return false;
}

export async function shareFile(blob, filename = 'jiuko.jpg') {
  const n = N();
  if (!n?.Filesystem || !n?.Share) return false;
  try {
    const base64 = await blobToBase64(blob);
    const written = await n.Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: n.Directory?.Cache || 'CACHE',
      recursive: true
    });
    await n.Share.share({ title: '久子的穿搭风', files: [written.uri] });
    return true;
  } catch (err) {
    console.warn('native share failed', err);
    return false;
  }
}
