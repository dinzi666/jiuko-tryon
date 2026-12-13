@echo off
chcp 65001 >nul
echo 这个脚本会向 Windows 防火墙添加一条入站放行规则（TCP 8787），
echo 让同一 Wi-Fi 下的手机可以访问。需要管理员权限。
echo.
choice /m "继续吗"
if errorlevel 2 exit /b
netsh advfirewall firewall add rule name="久子的穿搭风 8787" dir=in action=allow protocol=TCP localport=8787
echo.
echo 完成。手机访问 http://本机IP:8787
pause
