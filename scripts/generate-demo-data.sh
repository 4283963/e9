#!/bin/bash

echo "生成演示点云数据..."
echo ""

cd /Users/kl/Documents/trae_projects/E9/point-cloud-loader

echo "构建数据生成器..."
go build -o bin/generate cmd/generate/main.go

echo ""
echo "生成 200 万点演示数据 (2% 缺陷率)..."
./bin/generate -output ../data/wafer-demo-2m.pcd -points 2000000 -defects 0.02

echo ""
echo "生成 500 万点演示数据..."
./bin/generate -output ../data/wafer-demo-5m.pcd -points 5000000 -defects 0.015

echo ""
echo "生成 1000 万点演示数据..."
./bin/generate -output ../data/wafer-demo-10m.pcd -points 10000000 -defects 0.01

echo ""
echo "数据已生成到 data/ 目录"
echo ""
echo "启动服务时使用:"
echo "  go run cmd/server/main.go -file ../data/wafer-demo-2m.pcd"
