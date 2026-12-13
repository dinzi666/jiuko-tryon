@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=C:\Users\yinzn\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

echo 久子的穿搭风 - 本地服务
echo 打开浏览器访问： http://127.0.0.1:8787
echo 关闭此窗口即停止服务。
echo.
"%NODE%" server.mjs
pause
