@echo off
chcp 65001 >nul 2>&1
title 盲人出行协助平台 - 一键启动
color 0A
echo ============================================
echo    盲人出行协助平台 - 一键启动脚本
echo ============================================
echo.

set "PROJECT=C:\Users\Administrator\ow\blind-travel-assist"

echo [1/4] 检查 Docker 是否运行...
docker info >nul 2>&1
if errorlevel 1 (
    echo     Docker 未运行，正在启动 Docker Desktop...
    start "" "C:\Users\Administrator\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe"
    echo     等待 Docker 就绪（最多 60 秒）...
    timeout /t 60 /nobreak >nul
)
docker info >nul 2>&1
if errorlevel 1 (
    echo.
    echo     [错误] Docker 未就绪，请手动打开 Docker Desktop 后重新运行本脚本。
    echo.
    pause
    exit /b 1
)
echo     [OK] Docker 就绪.
echo.

echo [2/4] 启动数据库 PostgreSQL + Redis ...
cd /d "%PROJECT%\backend"
docker compose up -d
timeout /t 5 /nobreak >nul
echo     [OK] 数据库已启动.
echo.

echo [3/4] 启动后端（端口 8080）...
start "盲人后端-8080" cmd /k "cd /d %PROJECT%\backend && set SPRING_PROFILES_ACTIVE=dev&& mvnw.cmd spring-boot:run"
echo     [OK] 后端窗口已打开.
echo.

echo [4/4] 启动管理端（端口 5173）...
start "管理端-5173" cmd /k "cd /d %PROJECT%\admin-web && npm run dev"
echo     [OK] 管理端窗口已打开.
echo.

echo 等待服务就绪，正在打开浏览器...
timeout /t 20 /nobreak >nul
start http://localhost:5173

echo.
echo ============================================
echo    全部启动完成！
echo    管理端: http://localhost:5173
echo    登录:   admin / admin123
echo    后端:   http://localhost:8080
echo.
echo    [提示] 后端窗口和前端窗口请保持开启，
echo    不要关闭它们，否则服务会停止。
echo ============================================
echo.
pause
