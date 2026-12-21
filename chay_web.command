#!/bin/bash
# Khởi chạy máy chủ web nội bộ và mở Khu Vườn Thông Minh 3D trên macOS
set -e

PORT=8765
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

echo "====================================================="
echo "  KHU VƯỜN THÔNG MINH AI & IoT — MÔ PHỎNG 3D"
echo "  Trường THPT Vinh Xuân • Nhóm 2 – Lớp 12B6"
echo "====================================================="
echo "Thư mục: $DIR"
echo "Địa chỉ: http://localhost:$PORT"
echo "Nhấn Ctrl+C để dừng máy chủ."
echo ""

(sleep 1 && open "http://localhost:$PORT") &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
