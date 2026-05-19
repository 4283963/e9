#!/bin/bash

echo "========================================="
echo "半导体晶圆缺陷分析 3D 点云可视化系统"
echo "========================================="
echo ""

echo "[1/3] 启动 Go 后端服务 (point-cloud-loader)..."
cd /Users/kl/Documents/trae_projects/E9/point-cloud-loader
go mod tidy
gnome-terminal --title="Point Cloud Loader" -- go run cmd/server/main.go &
PID1=$!
sleep 2

echo "[2/3] 启动 WebGPU 渲染器 (webgpu-renderer)..."
cd /Users/kl/Documents/trae_projects/E9/webgpu-renderer
npm install
gnome-terminal --title="WebGPU Renderer" -- npm run dev &
PID2=$!
sleep 2

echo "[3/3] 启动 SolidJS 控制面板 (control-panel)..."
cd /Users/kl/Documents/trae_projects/E9/control-panel
npm install
gnome-terminal --title="Control Panel" -- npm run dev &
PID3=$!

echo ""
echo "========================================="
echo "所有服务已启动！"
echo "========================================="
echo ""
echo "后端 API:     http://localhost:8080"
echo "渲染器页面:   http://localhost:5173"
echo "控制面板:     http://localhost:5174"
echo ""
echo "按 Ctrl+C 停止所有服务"

trap "kill $PID1 $PID2 $PID3 2>/dev/null; exit" INT

wait
