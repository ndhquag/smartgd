# AGENTS.md — Khu Vườn Thông Minh • 3D Lab

Hướng dẫn nhanh để **Codex** nắm bối cảnh và tiếp tục phát triển dự án ngay mà không phá vỡ hợp đồng 3D, dữ liệu hoặc hiệu năng.

## 1. Tổng quan dự án
- **Tên:** Khu Vườn Thông Minh • 3D Lab (Trường THPT Vinh Xuân — Nhóm 2 – Lớp 12B6, Năm học 2026 – 2027)
- **Live URL (GitHub Pages):** https://ndhquag.github.io/smartgd/
- **GitHub Repo:** https://github.com/ndhquag/smartgd (nhánh `main`, commit mới nhất tại thời điểm đóng gói: `014d893`)
- **Dashboard IoT thực tế của nhóm (không sửa/ghi đè):** https://huy288326-cell.github.io/khu-vuon-iot/
- **Công nghệ:** Thuần HTML/CSS/ES Modules + `Three.js v0.164.1` chạy offline trong `./vendor/three/` (không cần bundler/npm build).

## 2. Cấu trúc file & trách nhiệm
```text
.
├── index.html                   # Bố cục single-page, importmap Three.js, #studio-shell, #detail-modal, #lightbox
├── css/styles.css               # Hệ màu Dark Emerald (#05110c / #34d399 / #a3e635), responsive 390px–1920px, a11y
├── js/
│   ├── main.js                  # Kết nối UI <-> Garden3DEngine <-> PROJECT_DATA, BOM localStorage, modal/lightbox/accordion
│   ├── data/project-data.js     # Nguồn dữ liệu chuẩn: PROJECT_META, 7 SUBSYSTEMS, 34 COMPONENTS, CROSS_SECTION_PRESETS, SCHEMATICS
│   └── scene/
│       ├── garden-materials.js  # Vật liệu PBR CanvasTexture (DoubleSide + clippingPlanes dùng chung)
│       ├── garden-models.js     # Hình học 3D thực tế của 7 phân hệ / 34 partId + updateSimulation()
│       └── garden-engine.js     # WebGL engine: OrbitControls, explode, isolate, 4-plane cutaway, raycast clip filter, perf guards
├── assets/                      # 9 ảnh sơ đồ/PCB tên ASCII + pcb-7x9-npk.pdf
├── vendor/three/                # Bản rút gọn 1.9 MB (three.module.js, OrbitControls, RoomEnvironment, RoundedBoxGeometry)
├── chay_web.command             # Chạy nhanh local HTTP server trên macOS (http://localhost:8765)
├── DNS_SMARTGD_COM.md           # Hướng dẫn trỏ tên miền riêng nếu mua sau này (hiện chưa dùng file CNAME)
└── .nojekyll                    # Bắt buộc cho GitHub Pages phục vụ ES modules nguyên bản
```

## 3. Hợp đồng kỹ thuật bắt buộc giữ nguyên
1. **Khớp 1-1 ID giữa dữ liệu và mô hình 3D:**
   - **7 `subsystemId`:** `structure-soil`, `main-controller`, `auto-roof`, `mist-system`, `npk-ec-probe`, `ai-camera`, `ai-voice`.
   - **34 `partId`:**
     - `structure-soil`: `garden-frame`, `soil-bed-top`, `soil-bed-roots`, `soil-drainage`
     - `main-controller`: `main-box`, `main-esp32`, `main-oled`, `sensor-dht11`, `sensor-soil-moist`, `sensor-rain`, `sensor-ldr`, `main-setup-btn`
     - `auto-roof`: `roof-canopy`, `roof-rails-screw`, `roof-nema14`, `roof-esp32-a4988`, `roof-limit-open`, `roof-limit-close`
     - `mist-system`: `mist-nodemcu`, `mist-uln2803`, `mist-tank-pump`, `mist-nozzle-rail`
     - `npk-ec-probe`: `npk-pcb-7x9`, `npk-esp32c3`, `npk-ads1115`, `npk-leds-3wave`, `npk-bpw34-mcp6002`, `npk-ptfe-chamber`, `npk-ec-ds18b20`
     - `ai-camera`: `cam-mast-housing`, `cam-esp32s3-ov5640`
     - `ai-voice`: `voice-esp32s3-core`, `voice-st7789-tft`, `voice-i2s-audio`
   - Mọi mesh con trong `garden-models.js` phải giữ `userData.partId` & `userData.subsystemId` để raycast chính xác.
2. **Hình dáng 3D khớp mô hình vật lý thật:**
   - Vỏ hộp nhựa trắng ABS 2 tầng dạng **chữ C khoét thông xuyên suốt** giữa tầng trên (`Y = 0.60..1.02`) và khay đáy trắng rời (`Y = 0.03..0.22`), khe hở trống `Y = 0.22..0.60`, nhìn thông từ trước ra sau và từ lỗ khoét nửa trước tầng trên xuống khay đáy.
   - Khoang kỹ thuật bên trái đậy nắp gỗ vân nâu (bên trong có 2 perfboard xanh, Buck DC-DC LED 7 đoạn `12.0V`, ESP32, OLED, DHT11), cảm biến mưa MH-RD ở mép ngoài trên, quạt tản nhiệt 7 cánh góc sau-phải, chai nước PET trong suốt tách khoảng hở với kiosk "Hey Coconut".
   - Mái che bạt nilon trong suốt (hơi nhăn) trượt ngang trên **2 thanh trượt inox tròn** + dây đai GT2; hạt mưa dừng đúng trên mái khi đóng (`anim.roofProgress < 0.5`).
   - Mọi vật liệu cắt được bắt buộc dùng `side: THREE.DoubleSide` và dùng chung mảng `clippingPlanes`.
3. **Hiệu năng 60 FPS & Tương tác chuột (`garden-engine.js`, `css/styles.css`, `js/main.js`):**
   - **Chỉ xoay mô hình khi nhấn giữ chuột trái kéo** (giữ `_isPointerDragging`, fail-safe reset khi `ev.buttons === 0`, `pointercancel`, `lostpointercapture`, `blur`, `contextmenu`).
   - **KHÔNG** thêm `backdrop-filter: blur` lên các overlay nằm đè trực tiếp lên WebGL `<canvas>` (`.mode-pills`, `.control-dock`, `.vp-tooltip`).
   - Giữ `shadowMap.autoUpdate = false`, shadow map `1024×1024`, `pixelRatio <= 1.5`, hover raycast gom trong `_tick()` (≥ 90 ms) và tắt khi đang kéo, tooltip di chuyển bằng `transform: translate3d(...)`.
   - Tạm dừng `requestAnimationFrame` khi `document.hidden` hoặc canvas ngoài viewport (`IntersectionObserver`).
4. **Progressive Disclosure & Trợ năng (WCAG AA):**
   - Không xóa thông số kỹ thuật gốc trong `js/data/project-data.js` (chỉ thêm trường ngắn như `short`, `tags`).
   - Trụ cột & Quy trình: accordion ngay trong thẻ (`aria-expanded`, `aria-controls`).
   - 7 thẻ `SYS`: mặt ngoài tối đa 3 pill giao thức (`+K` nếu còn), chi tiết mở `#detail-modal` (`role="dialog"`, `aria-modal="true"`, focus trap). Lưu ý: đọc thuộc tính `data-dm-jump-3d` bằng `getAttribute("data-dm-jump-3d")` (không dùng `dataset.dmJump3d` vì `-3` không camelCase).
   - Sơ đồ & PCB: mặt ngoài không để pill dài; `#lightbox` bố cục **2 cột** (ảnh trái, ghi chú & GPIO phải; xếp dọc ở `≤ 900px`).
   - `Escape` chỉ đóng 1 lớp trên cùng theo thứ tự: `#detail-modal` → `#lightbox` → mobile drawers → fullscreen Studio 3D.
   - Giữ `--muted: #8aa89a`, `overflow-x: clip`, BOM dạng thẻ xếp dọc ở `≤ 600px`, nút `#btn-studio-fullscreen` nằm bên trong `#studio-shell`.

## 4. Lệnh thường dùng
- **Chạy local (bắt buộc HTTP server cho ES modules):**
  ```bash
  python3 -m http.server 8765
  ```
  (hoặc nhấp đúp `./chay_web.command` trên macOS)
- **Kiểm tra cú pháp tất cả file JS:**
  ```bash
  node --check js/main.js && node --check js/data/project-data.js && node --check js/scene/garden-materials.js && node --check js/scene/garden-models.js && node --check js/scene/garden-engine.js
  ```
- **Deploy lên GitHub Pages:**
  ```bash
  git add -A && git commit -m "..." && git push origin main
  ```
  GitHub Pages sẽ tự build nhánh `main` `/` sau ~30–60 giây.
