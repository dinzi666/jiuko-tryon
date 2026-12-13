/* 只在 Capacitor 壳里加载：把原生插件挂到 window.JiukoNative，供纯 JS 页面调用。 */
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Media } from '@capacitor-community/media';

window.JiukoNative = {
  isNative: Capacitor.isNativePlatform(),
  platform: Capacitor.getPlatform(),
  Camera,
  CameraResultType,
  CameraSource,
  Filesystem,
  Directory,
  Share,
  Media
};
