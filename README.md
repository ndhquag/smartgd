# Khu Vườn Thông Minh • 3D Lab

**Trường THPT Vinh Xuân — Nhóm 2 – Lớp 12B6 (Năm học 2026 – 2027)**

Website mô phỏng CAD 3D tương tác, mặt cắt đa chiều 4 trục, sơ đồ mạch PCB quang phổ NPK 7×9 cm và dự toán linh kiện BOM cho dự án **Khu Vườn Thông Minh Tự Trị AI & IoT**.

## Liên kết trực tuyến

- **Trang mô phỏng 3D (GitHub Pages):** https://ndhquag.github.io/smartgd/
- **Dashboard IoT trực tuyến (repo riêng, không bị ghi đè):** https://huy288326-cell.github.io/khu-vuon-iot/
- **Hướng dẫn trỏ tên miền riêng `smartgd.com`:** xem [DNS_SMARTGD_COM.md](./DNS_SMARTGD_COM.md)

## Thành viên thực hiện (Nhóm 2 – Lớp 12B6)

| STT | Họ và tên | Vai trò chính |
| :---: | :--- | :--- |
| 1 | Nguyễn Đỗ Huy Quang | Trưởng nhóm • Kiến trúc hệ thống & Firmware IoT |
| 2 | Huỳnh Hoàng Hải | Phần cứng • Tủ điều khiển chính & Cảm biến môi trường |
| 3 | Nguyễn Bảo Ngọc | Cảm biến quang phổ • Mạch PCB NPK 7×9 cm & Hiệu chuẩn |
| 4 | Hồ Bình Minh | Cơ khí tự động • Hệ mái che NEMA14 & Trục vít me |
| 5 | Nguyễn Thị An Hương | Hệ phun sương • Điều khiển ULN2803 & Bơm vi áp |
| 6 | Hồ Hoàng Thanh Quân | AI Thị giác • ESP32-S3 CAM OV5640 & Render Relay |
| 7 | Hoàng Thị Mỹ Lộc | AI Giọng nói • Trợ lý Hey Coconut & Giao diện Web |
| 8 | Nguyễn Thị Hoàng Nghi | Tài liệu kỹ thuật • Kiểm thử thực nghiệm & Dự toán BOM |

## Chạy thử cục bộ (Local)

Dự án chạy thuần HTML/CSS/ES Modules (kèm bản Three.js `0.164.1` lưu nội bộ trong `vendor/three/`), không cần bước build Node.js.

- **Cách 1 (macOS):** Chạy tệp khởi động nhanh:
  ```bash
  ./chay_web.command
  ```
- **Cách 2 (đa nền tảng):** Khởi chạy HTTP server bằng Python 3:
  ```bash
  python3 -m http.server 8765
  ```
  Sau đó mở trình duyệt tại `http://localhost:8765`.
