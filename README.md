# 久子的穿搭风 · v0.3

私人衣橱试穿：一张基准自拍 + 衣橱里的服装照片，生成穿搭效果图，先看搭配再决定怎么穿。

同一套前端有三种跑法：

| 形态 | 适合 | 相机 | 存相册 |
|:--|:--|:--|:--|
| 电脑网页 | 开发、大屏操作 | 电脑摄像头 | 下载到文件夹 |
| 手机网页 / PWA | iPhone 临时用 | 仅 HTTPS | 分享面板存入相册 |
| Android App | 日常主力 | 原生相机 | 直接写入系统相册 |

## 一、网页版（电脑 / 手机）

```bash
node server.mjs
```

默认监听 `0.0.0.0`，同一 Wi-Fi 的手机可以打开；只想本机用设 `HOST=127.0.0.1`。

手机上：「我的 → 手机扫码打开」；扫完按提示「添加到主屏幕」。

## 二、Android App

App 里没有本地服务器，模型请求由 App 直接用原生 HTTP 发出（CapacitorHttp 绕过跨域），所以**装到手机后不再需要电脑开着**。

### 构建（GitHub Actions，无需装 Android SDK）

1. 在 GitHub 新建一个仓库（公开/私有都行）；
2. 把本项目推到仓库（`node_modules/`、`android/build/` 已被 `.gitignore` 排除）；
3. 打开仓库的 **Actions → build-android → Run workflow**；
4. 跑完后在运行记录底部下载 `jiuko-tryon-apk` 压缩包，里面是 `app-debug.apk`；
5. 把 APK 传到手机安装（允许「安装未知来源应用」）。

工作流见 [.github/workflows/build-android.yml](.github/workflows/build-android.yml)：Ubuntu + JDK 21 + Android SDK 37 + Gradle 9，产出 debug APK。

### App 里的原生能力

- **拍照**：调用系统相机（不再受 http 限制），也可以从系统相册选；
- **保存到相册**：结果页「保存到相册」写入系统相册（Android 用 MediaStore，iOS 用 Photos）；
- **分享**：调用系统分享面板；
- 数据仍然只存在手机本地（WebView 的 IndexedDB），不随账号同步。

### 已知限制

- 这是 **debug 签名**的 APK，自己用没问题，不能上架应用商店；
- 没有在真机上做最终验证（本机没有 Android SDK，构建交给云端）；
- 生成图/视频的耗时和费用仍由模型服务决定，App 只是壳。

## 三、iPhone

Windows 上无法打包 iOS（需要 macOS + Xcode + 开发者账号签名），所以 iPhone 现在走「添加到桌面」的网页应用：

- 可以用，界面全屏、有图标；
- **拍照需要 HTTPS**：局域网 http 下只能用相册选择。要真正拍照，需要内网穿透给一个 https 域名；
- 保存图片走分享面板（分享 → 存储图像）。

以后有 Mac 或开发者账号，可以补上 iOS 壳（`npx cap add ios`），保存到相册的代码已经写好。

## 模型服务

「我的 → 模型设置」里选服务、填 Key；接口地址和模型名有默认值，也可改。

| 服务 | 协议 | 默认模型 | 国内直连 |
|:--|:--|:--|:--|
| 硅基流动 | `POST {base}/images/generations`，`image` / `image2` / `image3` | `Qwen/Qwen-Image-Edit-2509` | 是 |
| 阿里云百炼 | `POST {base}/services/aigc/multimodal-generation/generation` | `qwen-image-edit` | 是 |
| 火山方舟 | `POST {base}/images/generations`，`image` 可传数组，2K | `doubao-seedream-4-0-250828` | 是 |
| Google Gemini | `POST {base}/v1beta/models/{model}:generateContent` | `gemini-2.5-flash-image` | 否，需中转 |
| OpenAI 兼容 | `POST {base}/images/edits` | `gpt-image-1` | 否，需中转 |

适配代码集中在 [public/js/providers.js](public/js/providers.js)，网页版和 App 共用同一份；接口变了改这一个文件即可。

没有 Key 时用「模拟生成」：本地 Canvas 拼一张搭配板，不联网、不花钱。

## 隐私

- 照片默认只存本机（浏览器/App 的 IndexedDB）；
- 点「生成」那一刻，基准照 + 所选服装图会发送给你配置的模型服务；
- 服务商是否用于训练取决于对方条款，本应用不保证、也不写「永不上传」；
- 「一键删除全部照片」会清空人物、衣橱、生成记录。

## 目录

```
public/            前端（网页与 App 共用）
  js/providers.js  五家模型适配（共用）
  js/native.js     原生相机 / 相册 / 分享封装
  js/native-bridge.js  esbuild 打好的 Capacitor 桥接包
server.mjs         本地静态服务 + 模型代理（网页版用）
android/           Capacitor 生成的 Android 工程
src/native-entry.js 原生桥接源码
tools/             构建、测试、截图脚本
.github/workflows/ 云端构建 APK
```

## 自测

```bash
node tools/provider-test.mjs                     # 五家服务请求/响应格式
node tools/build-native.mjs                      # 重新打原生桥接包
node tools/shot.mjs <url> <png> tools/seed.js    # 无头浏览器截图
```

## 还没做

- 生视频（需要图生视频模型，接口和费用另算）
- 套装组合、局部重绘、天气推荐
- 云端同步、iOS 原生包
