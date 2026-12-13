@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==========================================
echo   久子的穿搭风 - 上传到 GitHub 并构建 APK
echo ==========================================
echo.
echo 需要先准备好：
echo   1. GitHub 上已建好一个空仓库（不要勾 README）
echo   2. 一个细粒度 token：Contents / Actions / Workflows 读写，7 天过期
echo.
set /p TOKEN=粘贴 token（右键粘贴，输入内容不会显示）:
echo.
set /p REPO=仓库地址，例如 yourname/jiuko-tryon:
echo.

if "%TOKEN%"=="" (
  echo 没输入 token，退出。
  pause
  exit /b 1
)

set "GITHUB_TOKEN=%TOKEN%"
set "NODE=node"
where node >nul 2>nul || set "NODE=C:\Users\yinzn\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

"%NODE%" tools\upload-github.mjs "%REPO%" --create
pause
