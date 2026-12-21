/**
 * project-data.js — Cơ sở dữ liệu kỹ thuật, cấu trúc 7 phân hệ, 34 linh kiện 3D,
 * mặt cắt đa chiều, sơ đồ mạch & dự toán BOM cho Khu Vườn Thông Minh AI & IoT.
 *
 * Trường THPT Vinh Xuân — Nhóm 2 – Lớp 12B6 — Năm học 2026 – 2027
 * Mọi chân GPIO, giao thức, thông số cảm biến và thuật toán được trích xuất trực
 * tiếp từ mã nguồn firmware (.ino / .gs / .py / server.js) của dự án.
 *
 * Lưu ý giá thành: đơn giá VNĐ là mức giá tham khảo ước tính trên thị trường
 * linh kiện điện tử Việt Nam (nhóm có thể chỉnh sửa trực tiếp trên giao diện Web).
 */

export const PROJECT_META = {
  title: "Khu Vườn Thông Minh Tự Trị AI & IoT",
  subtitle:
    "Mô phỏng CAD 3D tương tác, mặt cắt đa chiều 4 trục, sơ đồ PCB quang phổ NPK 7×9 cm & dự toán linh kiện BOM — Trường THPT Vinh Xuân",
  school: "Trường THPT Vinh Xuân",
  group: "Nhóm 2 – Lớp 12B6",
  academicYear: "2026 – 2027",
  priceNote:
    "Đơn giá VNĐ là giá tham khảo ước tính trên thị trường linh kiện Việt Nam; hỗ trợ chỉnh sửa trực tiếp và lưu localStorage trên trình duyệt.",
  liveDashboardUrl: "https://huy288326-cell.github.io/khu-vuon-iot/",
  localDashboardPath: "Web/index.html",
  members: [
    { id: 1, name: "Nguyễn Đỗ Huy Quang", role: "Trưởng nhóm • Kiến trúc hệ thống & Firmware IoT" },
    { id: 2, name: "Huỳnh Hoàng Hải", role: "Phần cứng • Tủ điều khiển chính & Cảm biến môi trường" },
    { id: 3, name: "Nguyễn Bảo Ngọc", role: "Cảm biến quang phổ • Mạch PCB NPK 7×9 cm & Hiệu chuẩn" },
    { id: 4, name: "Hồ Bình Minh", role: "Cơ khí tự động • Hệ mái che NEMA14 & Trục vít me" },
    { id: 5, name: "Nguyễn Thị An Hương", role: "Hệ phun sương • Điều khiển ULN2803 & Bơm vi áp" },
    { id: 6, name: "Hồ Hoàng Thanh Quân", role: "AI Thị giác • ESP32-S3 CAM OV5640 & Render Relay" },
    { id: 7, name: "Hoàng Thị Mỹ Lộc", role: "AI Giọng nói • Trợ lý Hey Coconut & Giao diện Web" },
    { id: 8, name: "Nguyễn Thị Hoàng Nghi", role: "Tài liệu kỹ thuật • Kiểm thử thực nghiệm & Dự toán BOM" },
  ],
  contextCards: [
    {
      icon: "sprout",
      title: "Bài toán nông nghiệp học đường",
      description:
        "Canh tác đô thị và vườn trường thường phụ thuộc tưới tay, dễ thiếu hụt nước hoặc bón phân theo cảm tính. Dự án tự động hóa hoàn toàn khâu che mưa, bù ẩm, đo dinh dưỡng đất và phát hiện sâu bệnh sớm.",
      short: "Tự động che mưa, bù ẩm, đo dinh dưỡng và cảnh báo sâu bệnh.",
      tags: ["Tự động 24/7", "7 phân hệ"],
    },
    {
      icon: "cpu",
      title: "Kiến trúc đa vi điều khiển phân tán",
      description:
        "Gồm 5 nút MCU độc lập (ESP32, ESP32-C3, ESP8266 NodeMCU và 2× ESP32-S3) liên kết song song qua MQTT EMQX thời gian thực (<150 ms), UDP Broadcast LAN cổng 4210 (<10 ms) và Google Apps Script.",
      short: "5 nút MCU độc lập phối hợp qua MQTT, UDP LAN và Sheets.",
      tags: ["MQTT <150 ms", "UDP :4210"],
    },
    {
      icon: "layers",
      title: "Phân tích quang phổ NPK tại chỗ",
      description:
        "Đầu đo tự chế trên bo PCB 2 lớp 7×9 cm dùng 3 bước sóng 470 / 625 / 890 nm, chuẩn trắng PTFE, ADC 16-bit ADS1115 và mô hình Beer–Lambert + Ridge/PLSR 6 đặc trưng chạy trực tiếp trên ESP32-C3.",
      short: "Đo NPK tại chỗ bằng quang phổ 3 bước sóng trên PCB tự chế.",
      tags: ["470/625/890 nm", "ADS1115 16-bit"],
    },
    {
      icon: "sparkles",
      title: "Hai mô-đun AI đa phương thức",
      description:
        "Camera ESP32-S3 OV5640 stream qua Render Cloud Relay kết hợp Gemini Vision nhận diện cây & sâu bệnh; Kiosk trợ lý giọng nói 'Hey Coconut' xử lý Wake-Word Edge Impulse & lip-sync trên ST7789 80 MHz.",
      short: "Camera AI nhận diện sâu bệnh kết hợp trợ lý giọng nói Coconut.",
      tags: ["OV5640 + Gemini", "Hey Coconut"],
    },
  ],
  workflowSteps: [
    {
      step: "01",
      title: "Thu thập & bù nhiễu tại biên",
      detail:
        "Tủ chính đọc DHT11, đất, mưa, LDR (trung bình 8 mẫu, lưu đệm vòng SRAM 48 bản ghi khi mất WiFi). Đầu đo NPK trừ nền LED ON−OFF (16 mẫu/kênh @ 128 SPS) và bù sụt áp +5 V.",
      short: "Đọc cảm biến trung bình, trừ nền ánh sáng và đệm offline.",
      tags: ["Đệm 48 bản ghi", "16 mẫu/kênh"],
    },
    {
      step: "02",
      title: "Phối hợp LAN & Đám mây",
      detail:
        "Bo chính phát UDP cổng 4210 khi trạng thái mưa/độ ẩm đổi để mái che và phun sương phản hồi tức thì; đồng bộ Google Sheets và đẩy lệnh thời gian thực qua broker MQTT EMQX.",
      short: "Phát UDP tức thì trong LAN, đồng bộ Sheets và MQTT EMQX.",
      tags: ["UDP :4210 <10ms", "MQTT EMQX"],
    },
    {
      step: "03",
      title: "Cơ cấu chấp hành an toàn",
      detail:
        "Mái che NEMA14 + A4988 dùng ngắt timer 20 kHz, tăng tốc mềm 240 bước và 2 công tắc hành trình D33/D32. Phun sương dùng NodeMCU kích xung 1 s qua ULN2803 chống bấm thừa.",
      short: "Điều khiển mái che êm, bảo vệ hành trình và phun sương chuẩn.",
      tags: ["NEMA14 + A4988", "Ngắt timer 20 kHz"],
    },
    {
      step: "04",
      title: "Giám sát AI & Tương tác",
      detail:
        "OV5640 tự lấy nét, chống chói 4 cấp và gửi ảnh HD 1280×720 cho Gemini Vision. Trợ lý 'Hey Coconut' thu âm 10 s vào PSRAM 8 MB, tự ngắt VAD và trò chuyện trực tiếp.",
      short: "Chẩn đoán sâu bệnh ảnh HD và đối thoại giọng nói tự nhiên.",
      tags: ["1280×720 HD", "PSRAM 8 MB"],
    },
  ],
};

export const SUBSYSTEMS = [
  {
    id: "structure-soil",
    code: "SYS-01",
    name: "Khung luống & Đất trồng 3 tầng",
    shortName: "Khung & Đất",
    color: "#f0b45b",
    mcu: "Kết cấu cơ khí",
    protocols: ["Thoát nước trọng lực", "Cách ly ẩm"],
    summary:
      "Bồn trồng gỗ/khung thép kích thước 4.4×2.6 (đơn vị mô hình) chia 3 tầng rõ rệt: đất mặt giàu mùn, tầng rễ trao đổi dinh dưỡng và tầng sỏi thoát nước có ống thu dư ẩm.",
    explodeVector: [0, -0.55, 0],
    cameraTargetOffset: [0.0, 0.55, 0.0],
  },
  {
    id: "main-controller",
    code: "SYS-02",
    name: "Tủ điều khiển chính & Cảm biến",
    shortName: "Điều khiển chính",
    color: "#34d399",
    mcu: "ESP32-D0WD-V3",
    protocols: ["I2C 0x3C", "ADC1", "UDP :4210", "HTTPS Apps Script"],
    summary:
      "Trung tâm thu thập nhiệt độ, độ ẩm không khí/đất, mưa và ánh sáng; hiển thị OLED SSD1306, lưu đệm vòng SRAM 48 bản ghi offline, Web AP cài đặt và phát UDP Broadcast điều phối mái che & phun sương.",
    explodeVector: [-1.15, 0.25, 0.65],
    cameraTargetOffset: [-1.45, 1.05, 0.65],
  },
  {
    id: "auto-roof",
    code: "SYS-03",
    name: "Hệ mái che tự động NEMA14",
    shortName: "Mái che tự động",
    color: "#38bdf8",
    mcu: "ESP32 + A4988",
    protocols: ["MQTT EMQX", "UDP :4210", "HTTPS Poll 1.5s", "Web LAN"],
    summary:
      "Cơ cấu mái trượt tấm polycarbonate song sinh dẫn động bởi động cơ bước NEMA14 qua trục vít me, tăng tốc mềm bằng ISR timer 20 kHz, bảo vệ hành trình kép D33 (mở) và D32 (đóng) có backoff nhả công tắc.",
    explodeVector: [0, 1.25, 0],
    cameraTargetOffset: [0.0, 2.05, 0.0],
  },
  {
    id: "mist-system",
    code: "SYS-04",
    name: "Hệ phun sương & Bơm vi áp",
    shortName: "Phun sương",
    color: "#a3e635",
    mcu: "NodeMCU ESP-12E (160 MHz)",
    protocols: ["MQTT EMQX", "BearSSL Keep-Alive", "UDP :4210", "EEPROM"],
    summary:
      "Mạch phun sương dùng ESP8266 kích xung giả lập nút bấm 1 s qua IC mảng Darlington ULN2803 chống lệch pha, tự kích hoạt khi độ ẩm <60% và ngắt ≥70%, cấp nước từ bồn trong suốt tới 5 béc phun đồng.",
    explodeVector: [1.1, 0.25, 0.75],
    cameraTargetOffset: [1.45, 1.1, 0.8],
  },
  {
    id: "npk-ec-probe",
    code: "SYS-05",
    name: "Đầu đo quang phổ NPK & EC (PCB 7×9)",
    shortName: "NPK & EC",
    color: "#a78bfa",
    mcu: "ESP32-C3 (USB CDC)",
    protocols: ["I2C ADS1115 0x48", "1-Wire DS18B20", "HTTPS Sheets", "Serial Cal"],
    summary:
      "Đầu đo dinh dưỡng không tiếp xúc hóa chất tích hợp trên PCB 2 lớp 7×9 cm: 3 LED 470/625/890 nm, chuẩn trắng PTFE, photodiode BPW34 + TIA MCP6002, bù nhiệt EC25 và mô hình Ridge/PLSR 6 đặc trưng.",
    explodeVector: [-0.95, 0.5, -0.75],
    cameraTargetOffset: [-0.9, 0.95, -0.4],
  },
  {
    id: "ai-camera",
    code: "SYS-06",
    name: "AI Camera phát hiện sâu bệnh",
    shortName: "AI Camera",
    color: "#fb7185",
    mcu: "ESP32-S3 N16R8 + OV5640",
    protocols: ["WSS Render Relay", "MJPEG :81", "Gemini Vision API"],
    summary:
      "Trụ camera chống nước gắn OV5640 tự động lấy nét và chống chói 4 cấp (thanh ghi 0x56A1), stream ổn định 12 FPS QVGA ≤3.8 KB qua Render Cloud Relay và chụp 1280×720 HD q=4 gửi Gemini Vision chẩn đoán sâu bệnh.",
    explodeVector: [1.1, 0.95, -0.75],
    cameraTargetOffset: [1.25, 1.85, -0.65],
  },
  {
    id: "ai-voice",
    code: "SYS-07",
    name: "Trợ lý giọng nói 'Hey Coconut'",
    shortName: "AI Giọng nói",
    color: "#facc15",
    mcu: "ESP32-S3 (PSRAM 8 MB)",
    protocols: ["SPI 80 MHz ST7789", "Dual I2S Audio", "Gemini 3.5 Flash Lite"],
    summary:
      "Kiosk trợ lý vườn thông minh chạy Edge Impulse Wake-Word 10 lát trượt (200 ms/lát), thu câu hỏi 10 s 16 kHz trong PSRAM với VAD tự ngắt, phát âm thanh MAX98357A và diễn hoạt 12 biểu cảm lip-sync.",
    explodeVector: [1.55, 0.35, -0.15],
    cameraTargetOffset: [2.25, 1.05, 0.15],
  },
];

export const COMPONENTS = [
  // ===================== SYS-01: STRUCTURE & SOIL (4) =====================
  {
    id: "garden-frame",
    subsystemId: "structure-soil",
    name: "Khung bồn trồng & giá đỡ nhôm/gỗ",
    modelSpec: "Khung gỗ thông xử lý chống ẩm + trụ thép/nhôm 2020",
    quantity: 1,
    unitPriceVnd: 380000,
    role: "Bộ khung chịu lực chính nâng đỡ toàn bộ 3 tầng đất, ray mái che và các hộp điện tử.",
    functionDetail:
      "Tạo footprint tiêu chuẩn 4.4×2.6 (đơn vị mô hình), định vị cố định mặt phẳng chuẩn Y=0 và giữ khoảng sáng gầm an toàn để cách ly mạch điện khỏi nước tưới dư.",
    pinsAndSpecs: [
      "Kích thước tỉ lệ mô hình: 4.40 × 2.60 × 0.55 m",
      "Trụ góc chịu tải cho thanh ray & trục vít me mái che",
      "Tích hợp biển tên Trường THPT Vinh Xuân – Nhóm 2 – 12B6",
    ],
    crossSectionNote:
      "Khi cắt theo trục X hoặc Z sẽ thấy vách gỗ có độ dày thực, khung xương đỡ đáy và hốc luồn ống thoát nước bên trong.",
    subExplodeVector: [0, -0.25, 0],
  },
  {
    id: "soil-bed-top",
    subsystemId: "structure-soil",
    name: "Tầng đất mặt giàu mùn (Topsoil)",
    modelSpec: "Đất tribat + phân trùn quế + xơ dừa",
    quantity: 1,
    unitPriceVnd: 95000,
    role: "Lớp canh tác bề mặt nơi gieo trồng cây rau/cà chua/ớt và tiếp nhận ánh sáng quang phổ NPK.",
    functionDetail:
      "Cung cấp độ xốp thoáng khí, giữ ẩm mặt và là bề mặt chuẩn để buồng PTFE của đầu đo NPK chiếu 3 bước sóng 470 / 625 / 890 nm thu tín hiệu phản xạ.",
    pinsAndSpecs: [
      "Độ dày lớp: ~0.18 (đơn vị mô hình)",
      "Độ ẩm tối ưu mục tiêu: ≥ 40% (theo ngưỡng firmware)",
      "Tích hợp mặt luống đánh rãnh giảm chảy tràn khi phun sương",
    ],
    crossSectionNote:
      "Lát cắt ngang X/Y lộ rõ kết cấu luống đất mặt tách biệt khỏi tầng rễ ở giữa và lớp đầu dò cắm xuyên từ trên xuống.",
    subExplodeVector: [0, 0.35, 0],
  },
  {
    id: "soil-bed-roots",
    subsystemId: "structure-soil",
    name: "Tầng đất giữa & mạng rễ trao đổi ion",
    modelSpec: "Đất thịt nhẹ + tro trấu hun + vi sinh rễ",
    quantity: 1,
    unitPriceVnd: 75000,
    role: "Vùng hoạt động chính của bộ rễ, hấp thụ nước và các ion đa lượng N, P, K.",
    functionDetail:
      "Mô phỏng mạng lưới rễ nhánh 3D cùng các hạt phát sáng biểu diễn độ ẩm (H₂O) và dòng ion dinh dưỡng tiếp xúc trực tiếp với đầu dò độ ẩm đất analog và điện cực EC.",
    pinsAndSpecs: [
      "Vị trí đặt cảm biến độ ẩm đất (GPIO35) & cặp điện cực EC",
      "Hiển thị hạt phân tử H₂O (cyan) và ion N/P/K (tím/hồng/cam)",
      "Bù nhiệt độ dung dịch đất về chuẩn 25 °C (EC25)",
    ],
    crossSectionNote:
      "Bật mặt cắt Y hoặc X để quan sát mạng rễ phân nhánh bên trong lớp đất và độ sâu cắm của que đo độ ẩm.",
    subExplodeVector: [0, 0.12, 0],
  },
  {
    id: "soil-drainage",
    subsystemId: "structure-soil",
    name: "Tầng sỏi thoát nước & ống thu dư ẩm",
    modelSpec: "Sỏi nhẹ LECA 8–16 mm + ống PVC đục lỗ",
    quantity: 1,
    unitPriceVnd: 65000,
    role: "Ngăn ngập úng vùng rễ và thu hồi lượng nước dư sau mưa/phun sương.",
    functionDetail:
      "Lớp hạt sỏi rỗng tạo khe thoát khí O₂ cho rễ, phía đáy bố trí ống thoát nước đục lỗ dẫn ra ngoài thành bồn giúp giữ độ dẫn điện EC ổn định.",
    pinsAndSpecs: [
      "Hạt LECA + đá cuội 3D xếp lớp ngẫu nhiên tạo độ rỗng",
      "Ống PVC đục lỗ chạy dọc trục X tại đáy bồn trồng",
      "Giúp giảm tích tụ muối khoáng dư làm sai lệch phép đo EC",
    ],
    crossSectionNote:
      "Mặt cắt Z hoặc mặt chéo cho thấy toàn bộ lớp sỏi rỗng 3D và lòng ống thoát nước chạy xuyên suốt đáy luống.",
    subExplodeVector: [0, -0.18, 0],
  },

  // ===================== SYS-02: MAIN CONTROLLER (8) =====================
  {
    id: "main-box",
    subsystemId: "main-controller",
    name: "Hộp tủ điều khiển chính chống ẩm",
    modelSpec: "Hộp nhựa ABS kỹ thuật IP65 + nắp mica trong + ốc siết cáp PG7",
    quantity: 1,
    unitPriceVnd: 85000,
    role: "Bảo vệ bo ESP32, màn hình OLED và khối đấu dây khỏi sương ẩm, bụi đất.",
    functionDetail:
      "Thiết kế khoang rỗng dày thành với thanh gá DIN, domino cầu đấu và các ốc siết cáp PG7 đi dây cảm biến xuống luống đất và lên mái.",
    pinsAndSpecs: [
      "Chất liệu: ABS chống tia UV + mặt mica quan sát OLED",
      "Cấp bảo vệ tham chiếu: IP65 (phù hợp môi trường phun sương)",
      "Có lỗ thông cáp riêng cho DHT11, đất, mưa, LDR",
    ],
    crossSectionNote:
      "Cắt xuyên tủ theo trục X/Z sẽ thấy thành hộp dày, thanh ray gắn mạch, domino đấu dây và toàn bộ linh kiện ESP32/OLED bên trong.",
    subExplodeVector: [-0.28, 0.05, 0.2],
  },
  {
    id: "main-esp32",
    subsystemId: "main-controller",
    name: "Bo điều khiển trung tâm ESP32",
    modelSpec: "ESP32-D0WD-V3 (DevKit 30/38 chân, WiFi 2.4 GHz, BLE)",
    quantity: 1,
    unitPriceVnd: 120000,
    role: "Bộ não thu thập cảm biến, quản lý hàng đợi offline và gửi dữ liệu/tín hiệu UDP.",
    functionDetail:
      "Chạy hoàn toàn non-blocking bằng millis(): đọc trung bình 8 mẫu mỗi cảm biến mỗi 1 s (hoặc 60 s khi mất WiFi), lưu vòng cung SRAM 48 bản ghi, gửi HTTP POST JSON lên Google Apps Script (chế độ nhanh nhận 302) và phát UDP port 4210.",
    pinsAndSpecs: [
      "I2C OLED: SDA GPIO21, SCL GPIO22 (0x3C)",
      "DHT11: GPIO4 • Đất: GPIO35 • Mưa: GPIO32 • LDR: GPIO34",
      "Nút SETUP/OLED: GPIO13 (INPUT_PULLUP)",
      "Giao thức: WiFiClientSecure, UDP :4210, Preferences Flash",
    ],
    crossSectionNote:
      "Nằm gọn trên đế đỡ bên trong hộp ABS; mặt cắt ngang lộ rõ shield kim loại RF ESP-WROOM-32, cổng USB và chân cắm header.",
    subExplodeVector: [0.05, 0.14, 0.08],
  },
  {
    id: "main-oled",
    subsystemId: "main-controller",
    name: "Màn hình OLED hiển thị tại chỗ",
    modelSpec: "SSD1306 0.96 inch 128×64 (I2C, 2 màu vàng/xanh)",
    quantity: 1,
    unitPriceVnd: 55000,
    role: "Hiển thị trực tiếp nhiệt độ, độ ẩm KK/đất, trạng thái mưa/sáng, hàng chờ SRAM và RSSI WiFi.",
    functionDetail:
      "Cập nhật mỗi 500 ms qua I2C 0x3C, hỗ trợ bật/tắt nhanh bằng nhấn ngắn GPIO13, hiển thị tiến trình 'DANG LUU' → 'DA LUU 3-2-1' khi cấu hình WiFi qua Web AP.",
    pinsAndSpecs: [
      "Địa chỉ I2C: 0x3C • Nguồn: 3.3 V",
      "SDA: GPIO21 • SCL: GPIO22",
      "Độ phân giải: 128×64 px (thư viện Adafruit_SSD1306)",
    ],
    crossSectionNote:
      "Lắp sát mặt nắp trong suốt của tủ điều khiển chính, phía sau có cáp 4 dây dẫn trực tiếp về bo ESP32.",
    subExplodeVector: [-0.08, 0.12, 0.25],
  },
  {
    id: "sensor-dht11",
    subsystemId: "main-controller",
    name: "Cảm biến nhiệt độ & độ ẩm không khí",
    modelSpec: "Module DHT11 (dải 0–50 °C, 20–90% RH)",
    quantity: 1,
    unitPriceVnd: 22000,
    role: "Đo vi khí hậu không khí khu vườn phục vụ ghi log và điều phối hệ phun sương.",
    functionDetail:
      "Kết nối tín hiệu 1-Wire về GPIO4; biến động vượt ±1.0 °C hoặc ±3.0% RH sẽ kích hoạt gửi dữ liệu tức thì lên Google Sheets mà không đợi chu kỳ 60 s.",
    pinsAndSpecs: [
      "Chân DATA: GPIO4 (nguồn 3.3–5 V)",
      "Ngưỡng gửi ngay: ΔT ≥ 1.0 °C hoặc ΔH ≥ 3.0%",
      "Độ ẩm KK được phát kèm gói UDP :4210 cho mạch phun sương",
    ],
    crossSectionNote:
      "Vỏ nhựa xanh dạng lưới khe gió bảo vệ phần tử nhạy ẩm điện trở bên trong.",
    subExplodeVector: [-0.24, 0.35, 0.0],
  },
  {
    id: "sensor-soil-moist",
    subsystemId: "main-controller",
    name: "Cảm biến độ ẩm đất analog",
    modelSpec: "Đầu dò độ ẩm đất analog (phạm vi hiệu chuẩn 1200–2900 mV)",
    quantity: 1,
    unitPriceVnd: 25000,
    role: "Xác định trạng thái khô/ẩm của tầng rễ để cảnh báo và theo dõi hiệu quả tưới.",
    functionDetail:
      "Đọc ADC1_CH7 (GPIO35) trung bình 8 mẫu mỗi lần đo, quy đổi ngược tuyến tính từ MV_DAT_KHO=2900 mV (0%) đến MV_DAT_AM=1200 mV (100%); ngưỡng đất ẩm là ≥40%.",
    pinsAndSpecs: [
      "Chân AO: GPIO35 (ADC1_CH7, không xung đột WiFi)",
      "Hiệu chuẩn: Khô 2900 mV → Ẩm 1200 mV",
      "Ngưỡng gửi biến động nhanh: ΔĐất ≥ 5.0%",
    ],
    crossSectionNote:
      "Cắt tầng đất sẽ thấy phần lưỡi dò cắm sâu xuống vùng giao giữa đất mặt và tầng rễ.",
    subExplodeVector: [0.05, 0.42, 0.2],
  },
  {
    id: "sensor-rain",
    subsystemId: "main-controller",
    name: "Cảm biến mưa (Raindrop Plate)",
    modelSpec: "Module cảm biến mưa MH-RD (tấm mạch niken + IC so sánh LM393)",
    quantity: 1,
    unitPriceVnd: 25000,
    role: "Phát hiện sớm trời mưa để bo chính ra lệnh đóng mái che tự động tức thời.",
    functionDetail:
      "Đọc ngõ AO qua GPIO32 (ADC1_CH4) với mốc MV_MUA_KHO=3200 mV và MV_MUA_UOT=1000 mV. Khi tỷ lệ ≥30%, bo chính bắn gói UDP Broadcast cổng 4210 để mái che đóng ngay (<10 ms).",
    pinsAndSpecs: [
      "Chân AO: GPIO32 (ADC1_CH4)",
      "Ngưỡng mưa: ≥ 30% (MV_MUA_KHO=3200 → MV_MUA_UOT=1000 mV)",
      "Gắn nghiêng ngoài khung bồn để nước thoát nhanh không đọng",
    ],
    crossSectionNote:
      "Lộ rõ bản mạch dò đường răng lược song song phía trên và bo khuếch đại/đèn báo LED bên cạnh.",
    subExplodeVector: [-0.35, 0.45, -0.18],
  },
  {
    id: "sensor-ldr",
    subsystemId: "main-controller",
    name: "Cảm biến cường độ ánh sáng (LDR)",
    modelSpec: "Module quang trở LDR 5528 + biến trở chỉnh ngưỡng (AO/DO)",
    quantity: 1,
    unitPriceVnd: 18000,
    role: "Phân loại trạng thái trời Sáng/Tối và đo phần trăm cường độ sáng môi trường.",
    functionDetail:
      "Đọc ngõ AO trên GPIO34 (ADC1_CH6), hỗ trợ cờ đảo chiều DAO_CHIEU_ANH_SANG=true. Quy đổi từ 200 mV đến 3000 mV; đạt ≥40% xác nhận 'Trời sáng'.",
    pinsAndSpecs: [
      "Chân AO: GPIO34 (ADC1_CH6, input-only)",
      "Dải mV hiệu chuẩn: 200 mV – 3000 mV",
      "Ngưỡng trạng thái SÁNG: ≥ 40%",
    ],
    crossSectionNote:
      "Gắn trên góc cao cạnh tủ điều khiển để không bị che khuất bởi tán lá cây.",
    subExplodeVector: [-0.15, 0.52, -0.15],
  },
  {
    id: "main-setup-btn",
    subsystemId: "main-controller",
    name: "Nút nhấn đa năng OLED / Setup WiFi",
    modelSpec: "Nút nhấn nhả mặt tủ Ø12 mm (NO → GND)",
    quantity: 1,
    unitPriceVnd: 10000,
    role: "Bật/tắt màn hình OLED nhanh hoặc kích hoạt chế độ Web AP cấu hình WiFi & chu kỳ.",
    functionDetail:
      "Nối GPIO13 với điện trở kéo lên nội INPUT_PULLUP: nhấn ngắn (~0.1 s) bật/tắt OLED; nhấn giữ ≥3 s mở Web AP cài đặt SSID/mật khẩu/chu kỳ lưu Flash mà tuyệt đối không xóa đệm SRAM.",
    pinsAndSpecs: [
      "Chân: GPIO13 → GND (INPUT_PULLUP)",
      "Chống kẹt nút tự động khi khởi động (nutKhaDung)",
      "Giữ ≥ 3000 ms để vào/thoát TRANG_SETUP",
    ],
    crossSectionNote:
      "Đặt trên mặt trước tủ với phần thân tiếp điểm và hai dây nối đi vào bên trong hộp.",
    subExplodeVector: [-0.2, -0.05, 0.28],
  },

  // ===================== SYS-03: AUTO ROOF (6) =====================
  {
    id: "roof-canopy",
    subsystemId: "auto-roof",
    name: "Mái trượt Polycarbonate đôi",
    modelSpec: "Tấm polycarbonate rỗng 6 mm chống UV + khung viền nhôm",
    quantity: 1,
    unitPriceVnd: 260000,
    role: "Che mưa và giảm nắng gắt cho toàn bộ luống trồng nhưng vẫn lấy ánh sáng khuếch tán.",
    functionDetail:
      "Cấu trúc hai cánh gồm một mái cố định và một mái trượt trên ray nhôm song song; đóng tự động khi có mưa (UDP :4210 hoặc MQTT) và mở ra khi trời tạnh để cây quang hợp.",
    pinsAndSpecs: [
      "Tấm đôi rỗng cách nhiệt truyền sáng ~80%",
      "Chuyển động tịnh tiến mượt dọc theo trục X",
      "Liên kết đai ốc đồng với trục vít me T8 dẫn động",
    ],
    crossSectionNote:
      "Lát cắt ngang lộ cấu trúc khoang rỗng của tấm polycarbonate, khung nẹp nhôm và con trượt bên dưới.",
    subExplodeVector: [0, 0.45, 0],
  },
  {
    id: "roof-rails-screw",
    subsystemId: "auto-roof",
    name: "Thanh ray dẫn hướng & Trục vít me",
    modelSpec: "2 thanh trượt thép/nhôm + trục vít me T8 bước 8 mm + đai ốc đồng",
    quantity: 1,
    unitPriceVnd: 210000,
    role: "Biến chuyển động quay của động cơ bước NEMA14 thành chuyển động tịnh tiến chính xác.",
    functionDetail:
      "Hệ ray song song giữ cánh mái trượt không bị xệ hoặc kẹt; trục vít me có khả năng tự hãm khi driver A4988 ngắt chân EN để tiết kiệm điện và không nóng motor.",
    pinsAndSpecs: [
      "2 ray dẫn hướng + gối đỡ trục hai đầu",
      "Trục vít me T8 & đai ốc đồng chống rơ",
      "Timeout hành trình an toàn: 40 s (OPEN/CLOSE_TIMEOUT_MS)",
    ],
    crossSectionNote:
      "Cắt xuyên dọc trục X để thấy ren trục vít me, khớp nối mềm nối cốt động cơ và bạc trượt.",
    subExplodeVector: [0, 0.12, 0],
  },
  {
    id: "roof-nema14",
    subsystemId: "auto-roof",
    name: "Động cơ bước NEMA14",
    modelSpec: "NEMA14 35×35 mm, 1.8°/bước (200 bước/vòng, full-step)",
    quantity: 1,
    unitPriceVnd: 185000,
    role: "Tạo mô-men xoắn dẫn động mái che êm ái, chính xác và có thể dừng tức thì.",
    functionDetail:
      "Vận hành chế độ full-step (MS1/MS2/MS3 để hở), khởi động mềm 5000 µs/bước tăng tốc tuyến tính 240 bước về 2200 µs/bước (~455 bước/s) nhờ ISR timer 20 kHz chống giật khi WiFi/MQTT hoạt động.",
    pinsAndSpecs: [
      "200 bước/vòng • tốc độ ~455 bước/s (STEP_US_MIN = 2200 µs)",
      "Ramp tăng tốc: RAMP_STEPS = 240 bước (~0.9 s)",
      "Nhả công tắc backoff: 6 bước @ 3000 µs/bước",
    ],
    crossSectionNote:
      "Thân động cơ xếp lá thép tản nhiệt; mặt cắt cho thấy rô-to nam châm, cuộn dây stator và khớp nối trục vít.",
    subExplodeVector: [-0.55, 0.1, 0],
  },
  {
    id: "roof-esp32-a4988",
    subsystemId: "auto-roof",
    name: "Hộp mạch điều khiển ESP32 + Driver A4988",
    modelSpec: "ESP32 DevKit + Driver bước A4988 có tản nhiệt nhôm (VMOT 12 V ≥ 2 A)",
    quantity: 1,
    unitPriceVnd: 195000,
    role: "Điều phối thuật toán tăng tốc, lắng nghe MQTT/UDP/Sheets và bảo vệ hành trình mái che.",
    functionDetail:
      "Kết nối song song 3 kênh: MQTT EMQX (khu-vuon-iot/huy288326/roof/cmd & state kèm Last Will), UDP cổng 4210 từ tủ chính, và polling Apps Script mỗi 1.5 s có heartbeat online.",
    pinsAndSpecs: [
      "GPIO25 → EN (LOW=bật) • GPIO26 → STEP • GPIO27 → DIR",
      "DIR HIGH = MỞ (về D33) • DIR LOW = ĐÓNG (về D32)",
      "Nguồn: VIN 5 V → VDD | +12 V (≥ 2 A) → VMOT | GND chung",
      "GPIO0: nút BOOT • Web nội bộ http://<IP>/",
    ],
    crossSectionNote:
      "Mở mặt cắt hộp điều khiển mái che để thấy bo ESP32, module A4988 đỏ/tím kèm phiến tản nhiệt nhôm và tụ lọc nguồn.",
    subExplodeVector: [-0.45, -0.15, 0.35],
  },
  {
    id: "roof-limit-open",
    subsystemId: "auto-roof",
    name: "Công tắc hành trình MỞ (D33)",
    modelSpec: "Micro Switch cần gạt kim loại KW11 (NO → GND)",
    quantity: 1,
    unitPriceVnd: 12000,
    role: "Xác nhận mái che đã mở hết cỡ, ngắt xung STEP tức thì ngay trong ngắt timer.",
    functionDetail:
      "Đấu NO xuống GND dùng INPUT_PULLUP nội trên GPIO33. ISR kiểm tra liên tiếp 3 lần chạm (debounce 10 ms) rồi ngắt EN và chạy lùi 6 bước để nhả công tắc an toàn.",
    pinsAndSpecs: [
      "Chân: GPIO33 (LIMIT_ACTIVE_LEVEL = LOW)",
      "Ngắt cứng trong onStepTimer() sau 3 mẫu liên tiếp",
      "Backoff: 6 bước ngược chiều sau khi nghỉ 120 ms",
    ],
    crossSectionNote:
      "Đặt ở đầu cuối ray hướng MỞ; cần gạt kim loại tiếp xúc trực tiếp mép khung mái khi trượt tới hạn.",
    subExplodeVector: [0.35, 0.2, -0.2],
  },
  {
    id: "roof-limit-close",
    subsystemId: "auto-roof",
    name: "Công tắc hành trình ĐÓNG (D32)",
    modelSpec: "Micro Switch cần gạt kim loại KW11 (NO → GND)",
    quantity: 1,
    unitPriceVnd: 12000,
    role: "Xác nhận mái che đã khép kín khi mưa, chống va đập quá hành trình.",
    functionDetail:
      "Đấu NO xuống GND dùng INPUT_PULLUP nội trên GPIO32. Phát hiện lỗi sai chiều nếu công tắc đối diện bị giữ quá 4 s (OPPOSITE_HELD_MS).",
    pinsAndSpecs: [
      "Chân: GPIO32 (LIMIT_ACTIVE_LEVEL = LOW)",
      "Debounce: 10 ms • Cảnh báo sai chiều sau 4000 ms",
      "Trạng thái d33/d32 được báo liên tục qua MQTT & Apps Script",
    ],
    crossSectionNote:
      "Lắp đối diện D33 tại đầu ray phía ĐÓNG, dây tín hiệu chạy gọn trong máng khung nhôm.",
    subExplodeVector: [-0.35, 0.2, -0.2],
  },

  // ===================== SYS-04: MIST SYSTEM (4) =====================
  {
    id: "mist-nodemcu",
    subsystemId: "mist-system",
    name: "Bo điều khiển phun sương NodeMCU ESP-12E",
    modelSpec: "NodeMCU 1.0 (ESP8266 ESP-12E, ép xung 160 MHz)",
    quantity: 1,
    unitPriceVnd: 75000,
    role: "Điều khiển phun sương tự động theo độ ẩm hoặc lệnh tức thời từ Web/MQTT.",
    functionDetail:
      "Sử dụng 3 kênh song song: MQTT EMQX (<0.15 s), HTTPS BearSSL Keep-Alive 2 socket + Session Cache nối Apps Script và UDP LAN :4210. Lưu cấu hình ngưỡng ẩm (mặc định bật <60%, tắt ≥70%) trong EEPROM.",
    pinsAndSpecs: [
      "D1 (GPIO5) → IN1 IC ULN2803 • LED_BUILTIN (GPIO2, active LOW)",
      "MQTT: khu-vuon-iot/huy288326/mist/cmd & state",
      "Chu kỳ xung bấm: 1000 ms • Cooldown: 350 ms",
      "Serial 115200: ON | OFF | TOGGLE | SYNC ON/OFF | AUTO",
    ],
    crossSectionNote:
      "Gắn trong khoang điện khô phía trên/cạnh bồn nước, tách biệt hoàn toàn với mực chất lỏng.",
    subExplodeVector: [0.22, 0.28, 0.25],
  },
  {
    id: "mist-uln2803",
    subsystemId: "mist-system",
    name: "Mạch đệm công suất IC ULN2803",
    modelSpec: "Mảng 8 transistor Darlington ULN2803A (chịu dòng 500 mA/kênh, 50 V)",
    quantity: 1,
    unitPriceVnd: 25000,
    role: "Cách ly an toàn chân GPIO NodeMCU và giả lập thao tác bấm nút nguồn máy phun sương.",
    functionDetail:
      "Ở trạng thái nghỉ D1=LOW (nhả nút); khi cần chuyển trạng thái BẬT↔TẮT, NodeMCU kéo D1=HIGH đúng 1000 ms rồi trả về LOW để đóng tiếp điểm nút bấm 1 lần duy nhất, tránh bấm thừa lệch pha.",
    pinsAndSpecs: [
      "IN1 (chân 1) ← D1 (GPIO5) • OUT1 → Nút bấm phun sương",
      "Tích hợp diode bảo vệ dòng ngược bên trong IC",
      "Cấu hình thời gian nhấn tùy chỉnh EEPROM (150–3000 ms)",
    ],
    crossSectionNote:
      "Cắt hộp mạch sẽ thấy rõ chân IC DIP-18 cắm trên bo đục lỗ cùng LED báo trạng thái kích xung.",
    subExplodeVector: [0.35, 0.05, 0.3],
  },
  {
    id: "mist-tank-pump",
    subsystemId: "mist-system",
    name: "Bình chứa nước & Bơm vi áp phun sương",
    modelSpec: "Bình nhựa trong 2 L có vạch chia + bơm mini/siêu âm 5–12 V",
    quantity: 1,
    unitPriceVnd: 165000,
    role: "Cung cấp nguồn nước sạch ổn định và tạo áp lực/sương ẩm lên thanh phân phối.",
    functionDetail:
      "Thiết kế thành bình trong suốt có vạch chia lít để kiểm tra mực nước trực quan; bơm chìm/màng đặt ở đáy đẩy nước theo ống dẫn silicon lên giàn béc phun trên cao.",
    pinsAndSpecs: [
      "Dung tích mô phỏng: ~2.0 L (vạch chia mực nước trực quan)",
      "Ống dẫn cao áp silicon dẫn thẳng lên thanh béc phun",
      "Tự động bật khi H < 60% và ngắt khi H ≥ 70% (chế độ AUTO)",
    ],
    crossSectionNote:
      "Mặt cắt dọc X/Y qua bình nước lộ rõ khoang chất lỏng, thân bơm đặt đáy, lưới hút và ống đẩy thẳng lên trên.",
    subExplodeVector: [0.42, -0.05, 0.15],
  },
  {
    id: "mist-nozzle-rail",
    subsystemId: "mist-system",
    name: "Thanh ống dẫn & 5 béc phun sương đồng",
    modelSpec: "Ống dẫn áp lực + 5 đầu béc phun sương đồng thau 0.3 mm",
    quantity: 5,
    unitPriceVnd: 18000,
    role: "Phân tán sương mịn phủ đều tán lá, hạ nhiệt bề mặt và tăng ẩm đồng đều.",
    functionDetail:
      "Bố trí 5 đầu phun đồng thau đều dọc chiều dài luống trồng để hạn chế vùng ẩm cục bộ và tránh làm ướt trực tiếp mạch điều khiển chính.",
    pinsAndSpecs: [
      "Số lượng: 5 béc phun đồng thau ren/khớp nối nhanh",
      "Kích thước hạt sương mịn bay lơ lửng không xói đất mặt",
      "Đồng bộ hiệu ứng phun khi bật công tắc mô phỏng 'Phun sương'",
    ],
    crossSectionNote:
      "Cắt xuyên thanh ống cho thấy lòng dẫn nước và lỗ phun siêu mảnh ở từng đầu đồng thau.",
    subExplodeVector: [0, 0.42, -0.18],
  },

  // ===================== SYS-05: NPK & EC PROBE (7) =====================
  {
    id: "npk-pcb-7x9",
    subsystemId: "npk-ec-probe",
    name: "Bo mạch chủ PCB 2 lớp NPK 7×9 cm",
    modelSpec: "PCB FR-4 2 lớp kích thước 70×90 mm, phủ solder mask xanh lá",
    quantity: 1,
    unitPriceVnd: 95000,
    role: "Tích hợp gọn toàn bộ mạch kích LED 3 bước sóng, khuếch đại quang TIA, ADC 16-bit và ESP32-C3.",
    functionDetail:
      "Thiết kế tách biệt đường dây nguồn (+5 V / +3.3 V / GND) và đường tín hiệu analog độ nhạy cao để giảm nhiễu xuyên âm vào ngõ vào photodiode BPW34; có sẵn bản vẽ in mạch PCB_7x9_NPK.pdf.",
    pinsAndSpecs: [
      "Kích thước: 7 × 9 cm (tham chiếu bộ ảnh PCB & PCB_7x9_NPK.pdf)",
      "Phân tách mặt nguồn (B1) và đường tín hiệu (B2)",
      "Có cầu phân áp 10 kΩ / 10 kΩ đọc nguồn +5 V qua ADS1115 A1",
    ],
    crossSectionNote:
      "Hiển thị rõ cả đường mạch đồng mặt trên/dưới, lớp silkscreen nhãn linh kiện (ESP32-C3, ADS1115, MCP6002, BPW34) và pad hàn.",
    subExplodeVector: [-0.25, 0.35, -0.1],
  },
  {
    id: "npk-esp32c3",
    subsystemId: "npk-ec-probe",
    name: "Vi điều khiển ESP32-C3 SuperMini",
    modelSpec: "ESP32-C3 (RISC-V 160 MHz, WiFi/BLE, bật USB CDC On Boot)",
    quantity: 1,
    unitPriceVnd: 65000,
    role: "Điều khiển chuỗi đo quang, khử nhiễu nền, chạy mô hình Ridge/PLSR và gửi dữ liệu Sheets.",
    functionDetail:
      "Chạy trực tiếp thuật toán 2 tầng: Tầng 1 tính Beer–Lambert A(λ)=-log10(R(λ)) & vector 6 đặc trưng X=[A470, A625, A890, R470/R890, R625/R890, EC25] qua mô hình huấn luyện từ phổ LUCAS/Hungary; Tầng 2 hiệu chuẩn Slope/Bias (a·ŷ+b) lưu Flash 'npk_opt'.",
    pinsAndSpecs: [
      "I2C ADS1115: SDA GPIO0, SCL GPIO1 (tránh GPIO2/8/9 strapping)",
      "LED driver AO3400: IR GPIO4 • RED GPIO5 • BLUE GPIO6",
      "1-Wire DS18B20: GPIO7 (pull-up 4.7 kΩ lên 3.3 V)",
      "Lệnh Serial: CAL_WHITE, CSV_ON, SET_CAL_N/P/K, SET_EC_K",
    ],
    crossSectionNote:
      "Cắm trên hàng rào header của PCB 7×9 cm để dễ tháo lắp hoặc nạp firmware qua USB-C CDC.",
    subExplodeVector: [-0.1, 0.45, -0.25],
  },
  {
    id: "npk-ads1115",
    subsystemId: "npk-ec-probe",
    name: "Module chuyển đổi ADC 16-bit ADS1115",
    modelSpec: "TI ADS1115 (I2C 0x48, 16-bit, PGA ±4.096 V, 0.125 mV/bit)",
    quantity: 1,
    unitPriceVnd: 65000,
    role: "Số hóa điện áp tín hiệu quang nhỏ, điện áp nguồn bù +5 V và cảm biến EC analog.",
    functionDetail:
      "Đọc single-shot 16 mẫu/kênh @ 128 SPS. A0 thu ngõ ra TIA BPW34+MCP6002; A1 đo phân áp +5 V để bù sụt nguồn LED: S_bù = V_soil·(V5_chuẩn−Vf)/(V5−Vf); A2 dự phòng đo EC analog.",
    pinsAndSpecs: [
      "Địa chỉ I2C: 0x48 • LSB: 0.125 mV/bit (GAIN_ONE ±4.096 V)",
      "AIN0 (0xC383): V_OUT từ TIA MCP6002",
      "AIN1 (0xD383): V_A1 phân áp +5 V bù sụt nguồn",
      "AIN2 (0xE383): V_EC analog tùy chọn",
    ],
    crossSectionNote:
      "Đặt sát mạch khuếch đại tương tự trên bo PCB 7×9 để đường dây analog ngắn nhất và ít nhiễu.",
    subExplodeVector: [-0.3, 0.42, 0.05],
  },
  {
    id: "npk-leds-3wave",
    subsystemId: "npk-ec-probe",
    name: "Cụm 3 LED quang phổ & MOSFET kích AO3400",
    modelSpec: "LED 470 nm (Lam) / 625 nm (Đỏ) / 890 nm (IR) + 3× MOSFET AO3400",
    quantity: 3,
    unitPriceVnd: 22000,
    role: "Phát tuần tự 3 chùm sáng đặc trưng chiếu vào bề mặt mẫu đất để đo độ hấp thụ phổ.",
    functionDetail:
      "Mỗi kênh được đóng cắt bởi MOSFET Q1–Q3 AO3400 (R1=120 Ω IR, R2=150 Ω Đỏ, R3=82 Ω Lam). Trước khi lấy 16 mẫu bật LED, mạch đo 16 mẫu tắt LED để trừ triệt để ánh sáng môi trường nền (V_soil = V_ON − V_OFF).",
    pinsAndSpecs: [
      "Q1 IR 890 nm (FWHM 870–910 nm): GPIO4, Vf = 1.4 V, R1 = 120 Ω",
      "Q2 Đỏ 625 nm (FWHM 610–640 nm): GPIO5, Vf = 2.0 V, R2 = 150 Ω",
      "Q3 Lam 470 nm (FWHM 455–485 nm): GPIO6, Vf = 3.2 V, R3 = 82 Ω",
      "Trễ ổn định LED: 8 ms • Nghỉ giữa kênh: 50 ms",
    ],
    crossSectionNote:
      "Mặt cắt buồng quang phổ lộ rõ 3 mắt LED đặt góc hội tụ chiếu xuống cửa sổ sapphire mẫu đất.",
    subExplodeVector: [0.08, 0.24, 0.14],
  },
  {
    id: "npk-bpw34-mcp6002",
    subsystemId: "npk-ec-probe",
    name: "Photodiode BPW34 & Op-Amp TIA MCP6002",
    modelSpec: "Photodiode silicon BPW34 + Dual Op-Amp rail-to-rail MCP6002",
    quantity: 1,
    unitPriceVnd: 58000,
    role: "Thu ánh sáng phản xạ yếu từ mẫu đất và khuếch đại chuyển dòng sang điện áp (TIA).",
    functionDetail:
      "Photodiode BPW34 có dải nhạy rộng từ 400–1100 nm bao trọn cả 470/625/890 nm; mạch Transimpedance Amplifier (MCP6002) đưa tín hiệu tuyến tính về chân AIN0 của ADS1115.",
    pinsAndSpecs: [
      "Dải nhạy phổ BPW34: 400–1100 nm (diện tích nhạy lớn 7.5 mm²)",
      "MCP6002: Op-Amp đơn nguồn 3.3–5 V, rail-to-rail I/O",
      "Ngõ ra V_OUT đưa thẳng vào ADS1115 kênh A0",
    ],
    crossSectionNote:
      "Gắn ngay cạnh giếng thu ánh sáng phản xạ trên đỉnh buồng PTFE, đối xứng với cụm 3 LED.",
    subExplodeVector: [-0.18, 0.22, -0.02],
  },
  {
    id: "npk-ptfe-chamber",
    subsystemId: "npk-ec-probe",
    name: "Buồng quang học & Chuẩn trắng PTFE",
    modelSpec: "Buồng chắn sáng PTFE (Teflon) trắng mờ + cửa sổ quang học",
    quantity: 1,
    unitPriceVnd: 75000,
    role: "Chắn ánh sáng ngoài, dẫn hướng phản xạ khuếch tán và làm mẫu chuẩn trắng R(λ)=1.0.",
    functionDetail:
      "Khi hiệu chuẩn lệnh CAL_WHITE, người dùng đặt tấm PTFE lên đáy buồng để lưu S_trắng(λ) vào Flash. Khi đo đất thật, phản xạ chuẩn hóa R(λ) = S_bù(λ) / S_trắng(λ) ∈ [0.001, 1.2].",
    pinsAndSpecs: [
      "Vật liệu chuẩn trắng phản xạ khuếch tán: PTFE / Teflon",
      "Công thức Beer–Lambert: A(λ) = -log10(R(λ))",
      "Phân loại định tính: THAP / TRUNG_BINH / CAO",
    ],
    crossSectionNote:
      "Mặt cắt đứng qua buồng PTFE là điểm nhấn CAD: lộ khoang rỗng màu trắng, 3 tia sáng màu 470/625/890 nm hội tụ trên mặt đất rồi phản xạ lên BPW34.",
    subExplodeVector: [0, -0.06, 0],
  },
  {
    id: "npk-ec-ds18b20",
    subsystemId: "npk-ec-probe",
    name: "Cặp điện cực EC & Cảm biến nhiệt đất DS18B20",
    modelSpec: "Đầu dò EC inox 2 điện cực + DS18B20 vỏ inox chống nước (1-Wire)",
    quantity: 1,
    unitPriceVnd: 85000,
    role: "Đo độ dẫn điện dung dịch đất (EC) và bù nhiệt độ chính xác về chuẩn 25 °C.",
    functionDetail:
      "Firmware tích hợp trình điều khiển 1-Wire thuần cho DS18B20 (không cần thư viện ngoài) đọc nhiệt độ đất T để tính EC25 = EC_raw / (1 + 0.02·(T − 25)), đưa vào chiều thứ 6 của vector đặc trưng NPK.",
    pinsAndSpecs: [
      "DS18B20: GPIO7 (kéo lên 3.3 V qua R = 4.7 kΩ)",
      "EC Analog (tùy chọn): ADS1115 AIN2, mặc định slope 1.667",
      "Hiệu chuẩn EC dung dịch chuẩn 1.413 mS/cm qua lệnh SET_EC_K",
    ],
    crossSectionNote:
      "Quan sát rõ phần ty dò inox cắm xuyên xuống tầng đất giữa để đo đồng thời độ dẫn điện và nhiệt độ rễ.",
    subExplodeVector: [0.18, -0.25, -0.15],
  },

  // ===================== SYS-06: AI CAMERA (2) =====================
  {
    id: "cam-mast-housing",
    subsystemId: "ai-camera",
    name: "Trụ đỡ & Vỏ camera chống nước góc nghiêng",
    modelSpec: "Trụ nhôm + hộp bảo vệ ABS có mái che nắng chống chói",
    quantity: 1,
    unitPriceVnd: 95000,
    role: "Cố định góc nhìn tối ưu hướng thẳng vào tán lá mục tiêu và bảo vệ bo camera ngoài trời.",
    functionDetail:
      "Thiết kế góc nghiêng hướng về chiếc lá có vết sâu bệnh mẫu để kiểm chứng vùng quét AI Camera frustum; có khe tản nhiệt dưới đáy và gioăng kín viền trước.",
    pinsAndSpecs: [
      "Trụ đứng nhôm gắn cạnh sau luống cây",
      "Khoang trong rỗng đủ chứa heatsink & cáp FPC OV5640",
      "Kết nối nguồn USB 5 V ổn định cho chế độ stream 12 FPS",
    ],
    crossSectionNote:
      "Khi cắt ngang hộp camera sẽ lộ khoang vỏ rỗng, bo mạch ESP32-S3, phiến tản nhiệt và dải cáp bẹt FPC nối ra cụm thấu kính.",
    subExplodeVector: [0.15, 0.25, -0.22],
  },
  {
    id: "cam-esp32s3-ov5640",
    subsystemId: "ai-camera",
    name: "Bo AI Camera ESP32-S3 N16R8 + OV5640 AF",
    modelSpec: "ESP32-S3 CAM (16 MB Flash / 8 MB OPI PSRAM) + OV5640 5 MP AutoFocus",
    quantity: 1,
    unitPriceVnd: 320000,
    role: "Phát video trực tiếp qua Internet 24/7 và chụp ảnh HD gửi Gemini Vision nhận diện sâu bệnh.",
    functionDetail:
      "Stream QVGA 320×240 cứng 12 FPS (khung ≤3.8 KB, 1 gói TLS ~3 ms) tới Render Cloud Relay (`khu-vuon-cam.onrender.com`). Khi chụp AI, hạ XCLK về 6 MHz để xóa ~95% sọc dọc phần cứng OV5640, chụp HD 1280×720 q=4; chống chói 4 cấp qua thanh ghi 0x56A1 và gửi Gemini Vision trả JSON cây/sâu bệnh/cách xử lý.",
    pinsAndSpecs: [
      "XCLK: GPIO15 • SIOD: GPIO4 • SIOC: GPIO5 • PCLK: GPIO13",
      "VSYNC: GPIO6 • HREF: GPIO7 • Y2..Y9: 11,9,8,10,12,18,17,16",
      "LED trạng thái: GPIO2 • Nút chụp nhanh BOOT: GPIO0",
      "Gemini: gemini-3-flash-preview / 3.5-flash-lite / 3.8-flash",
    ],
    crossSectionNote:
      "Hiển thị rõ khối tản nhiệt chip ESP32-S3, cáp dẹt FPC màu cam và chồng thấu kính đồng thau OV5640 bên trong vỏ.",
    subExplodeVector: [0.05, 0.12, 0.18],
  },

  // ===================== SYS-07: AI VOICE (3) =====================
  {
    id: "voice-esp32s3-core",
    subsystemId: "ai-voice",
    name: "Kiosk & Bo lõi AI giọng nói ESP32-S3 (PSRAM 8 MB)",
    modelSpec: "ESP32-S3 DevKit (OPI PSRAM 8 MB, Flash 16 MB) + vỏ Kiosk vát cạnh",
    quantity: 1,
    unitPriceVnd: 240000,
    role: "Chạy nhận diện câu gọi 'Hey Coconut' offline tại biên và hội thoại Gemini 3.5 Flash Lite.",
    functionDetail:
      "Chia cửa sổ 2.0 s (32 000 mẫu) thành 10 lát trượt 200 ms cho mô hình Edge Impulse `Coconut-WakeWord_inferencing.h`. Ring Buffer 64 KB trong PSRAM giữ trọn câu gọi, sau đó ghi âm câu hỏi tới 10 s (16 kHz 16-bit mono) với VAD tự ngắt sau 1.45 s im lặng và giữ pre-roll 0.7 s.",
    pinsAndSpecs: [
      "PSRAM 8 MB: bộ đệm WAV 10 s & Base64 (450 KB)",
      "Wake-Word: 10 lát trượt/2.0 s (tăng nhạy 2.5×)",
      "VAD: chờ 6.5 s • tối thiểu 1.0 s • kết thúc im lặng 1.45 s",
      "AI Model: gemini-3.5-flash-lite qua HTTPS TLS",
    ],
    crossSectionNote:
      "Mặt cắt chéo/trục X mở ra toàn bộ khoang rỗng Kiosk: bo ESP32-S3, chip PSRAM, màn hình TFT phía trước và củ loa phía dưới.",
    subExplodeVector: [0.22, 0.12, 0.0],
  },
  {
    id: "voice-st7789-tft",
    subsystemId: "ai-voice",
    name: "Màn hình màu IPS ST7789 240×240 (80 MHz)",
    modelSpec: "TFT IPS ST7789 1.3 inch (7 chân SPI không CS, 240×240 px)",
    quantity: 1,
    unitPriceVnd: 95000,
    role: "Hiển thị gương mặt robot 'Coconut' với 12 biểu cảm sống động và lip-sync thời gian thực.",
    functionDetail:
      "Chạy SPI tối đa 80 MHz cùng bộ đệm khung GFXcanvas16 và bảng tra góc bo LUT tăng tốc gấp 6 lần. Hỗ trợ Spring-Lerp Pose Tweening, chớp mắt đơn/kép, mắt radar khi nghe, xoắn ốc khi bối rối và hạt tim/ngôi sao/Zzz.",
    pinsAndSpecs: [
      "DC: GPIO6 • RST: GPIO4 • MOSI: GPIO11 • SCLK: GPIO12",
      "Đèn nền BLK: GPIO5 • Không dùng CS (TFT_CS = -1)",
      "12 biểu cảm: Idle, Happy, Listening, Thinking, Talking...",
    ],
    crossSectionNote:
      "Gắn áp sát cửa sổ mặt trước Kiosk, thể hiện trực quan thanh sóng âm và biểu cảm 'Hey Coconut' khi bật mô phỏng giọng nói.",
    subExplodeVector: [0.05, 0.18, 0.25],
  },
  {
    id: "voice-i2s-audio",
    subsystemId: "ai-voice",
    name: "Cụm âm thanh Dual I2S (INMP441 + MAX98357A + Loa)",
    modelSpec: "Micro MEMS I2S INMP441 + Amp Class-D MAX98357A + Loa 4 Ω 3 W",
    quantity: 1,
    unitPriceVnd: 135000,
    role: "Thu giọng nói số ít nhiễu để bắt Wake-Word và phát lại lời giải đáp của trợ lý vườn.",
    functionDetail:
      "Tách hoàn toàn hai bus I2S độc lập: micro INMP441 thu liên tục 16 kHz cho ring buffer Wake-Word/VAD; ampli số MAX98357A kéo loa 4 Ω đồng thời cấp biên độ thời gian thực `liveSpeakerLevel` cho hiệu ứng lip-sync.",
    pinsAndSpecs: [
      "Loa MAX98357A: BCLK GPIO17 • LRC GPIO15 • DIN GPIO16",
      "Micro INMP441: SCK GPIO7 • WS GPIO8 • SD GPIO9",
      "Phát âm chào '/coconut_hello.wav' từ bộ nhớ FFat",
    ],
    crossSectionNote:
      "Lát cắt qua đáy Kiosk lộ rõ nam châm, cuộn dây đồng và màng nón củ loa cùng lưới thoát âm đục lỗ mặt trước.",
    subExplodeVector: [0.12, -0.18, 0.2],
  },
];

export const CROSS_SECTION_PRESETS = [
  {
    id: "full-view",
    name: "Toàn cảnh nguyên vẹn",
    badge: "Đầy đủ",
    description:
      "Tắt toàn bộ mặt cắt để quan sát tổng thể mô hình Khu Vườn Thông Minh 3D cùng 7 phân hệ hoạt động đồng bộ.",
    whatYouSee: [
      "Khung bồn trồng gỗ 4.4×2.6 cùng tán cây & trái cà chua/ớt",
      "Mái trượt polycarbonate song sinh, tủ điều khiển chính, bồn phun sương",
      "Đầu đo quang phổ NPK, trụ AI Camera và Kiosk 'Hey Coconut'",
    ],
    planes: {
      x: { enabled: false, value: 0, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: false, value: 0, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: null,
  },
  {
    id: "soil-strata",
    name: "Luống đất 3 tầng & Rễ",
    badge: "Trục Z",
    description:
      "Cắt dọc mặt trước luống đất theo trục Z để bóc tách 3 lớp đất mặt – tầng rễ – sỏi thoát nước và ống PVC.",
    whatYouSee: [
      "Đất mặt đánh rãnh tách rõ với tầng rễ và lớp sỏi LECA đáy",
      "Mạng rễ cây nhánh 3D cùng hạt ẩm H₂O và ion N/P/K phát sáng",
      "Độ sâu cắm thực tế của que ẩm đất (GPIO35) & điện cực EC/DS18B20",
    ],
    planes: {
      x: { enabled: false, value: 0, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: true, value: 0.08, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: "soil-bed-roots",
  },
  {
    id: "npk-chamber",
    name: "Buồng quang phổ NPK 7×9",
    badge: "Cận cảnh",
    description:
      "Cắt thẳng qua buồng chuẩn trắng PTFE và bo mạch PCB 2 lớp 7×9 cm để soi đường quang 470 / 625 / 890 nm.",
    whatYouSee: [
      "3 chùm LED (Lam 470 / Đỏ 625 / IR 890 nm) hội tụ xuống mặt đất",
      "Cửa sổ sapphire và cảm biến phản xạ photodiode BPW34 + MCP6002",
      "Bo PCB xanh 7×9 cm có đường mạch đồng, ESP32-C3 và ADC ADS1115",
    ],
    planes: {
      x: { enabled: true, value: 0.03, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: false, value: 0, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: "npk-ptfe-chamber",
  },
  {
    id: "main-enclosure",
    name: "Tủ điều khiển chính ESP32",
    badge: "Khoang trong",
    description:
      "Xẻ ngang mặt trước hộp ABS IP65 nhằm kiểm tra bố trí linh kiện, thanh gá và màn hình OLED SSD1306.",
    whatYouSee: [
      "Thành hộp nhựa dày rỗng cùng gioăng mặt và ốc siết cáp PG7",
      "Bo ESP32-D0WD-V3 trên đế gá, cầu đấu domino và dây tín hiệu",
      "Màn hình OLED 0.96\" (0x3C) và tiếp điểm nút nhấn GPIO13 phía sau",
    ],
    planes: {
      x: { enabled: false, value: 0, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: true, value: 0.15, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: "main-box",
  },
  {
    id: "roof-mechanism",
    name: "Mái che & Trục vít me",
    badge: "Trục Y",
    description:
      "Cắt bỏ phần đỉnh polycarbonate để quan sát trực diện cơ cấu ray trượt, trục vít me T8, NEMA14 và công tắc hành trình.",
    whatYouSee: [
      "2 thanh ray song song, trục vít me T8 và đai ốc đồng dẫn động",
      "Động cơ bước NEMA14 kèm khớp nối mềm ở đầu ray",
      "2 công tắc hành trình KW11 tại D33 (MỞ) và D32 (ĐÓNG)",
    ],
    planes: {
      x: { enabled: false, value: 0, invert: false },
      y: { enabled: true, value: 0.57, invert: false },
      z: { enabled: false, value: 0, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: "roof-rails-screw",
  },
  {
    id: "ai-kiosk-inside",
    name: "Kiosk 'Hey Coconut' & Loa",
    badge: "Trục X",
    description:
      "Mặt cắt đứng xuyên qua Kiosk trợ lý AI để quan sát kiến trúc 2 tầng bên trong vỏ máy vát cạnh.",
    whatYouSee: [
      "Bo ESP32-S3 tích hợp PSRAM 8 MB xử lý Wake-Word & VAD",
      "Cụm micro kép INMP441 (I2S) phía trên và mạch MAX98357A",
      "Cấu trúc nam châm, cuộn dây và màng loa 4 Ω bên dưới màn ST7789",
    ],
    planes: {
      x: { enabled: true, value: 0.76, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: false, value: 0, invert: false },
      diagonal: { enabled: false, value: 0, invert: false },
    },
    focusTarget: "voice-esp32s3-core",
  },
  {
    id: "diagonal-all",
    name: "Mặt cắt chéo toàn hệ thống",
    badge: "Chéo 45°",
    description:
      "Sử dụng mặt cắt chéo 45° kết hợp để trình diễn đồng thời kết cấu luống đất, cơ cấu mái, bồn nước và nội thất hộp mạch.",
    whatYouSee: [
      "Mặt cắt xuyên góc phô diễn cùng lúc 3 tầng đất & ống thoát nước",
      "Đối chiếu không gian giữa bồn phun sương, tủ chính và bo NPK",
      "Góc trình bày ấn tượng cho báo cáo khoa học kỹ thuật trước hội đồng",
    ],
    planes: {
      x: { enabled: false, value: 0, invert: false },
      y: { enabled: false, value: 0, invert: false },
      z: { enabled: false, value: 0, invert: false },
      diagonal: { enabled: true, value: 0.05, invert: false },
    },
    focusTarget: null,
  },
];

export const SCHEMATICS = [
  {
    id: "sch-mai-che",
    title: "Sơ đồ nguyên lý hệ mái che tự động",
    category: "Mái che",
    src: "./assets/so-do-mai-che.png",
    caption:
      "Đấu nối ESP32 với driver bước A4988, động cơ NEMA14 (VMOT +12 V ≥ 2 A) và 2 công tắc hành trình D33 (MỞ) / D32 (ĐÓNG).",
    short: "Đấu nối ESP32, A4988, NEMA14 12 V và công tắc D33/D32.",
    highlights: [
      "EN → GPIO25, STEP → GPIO26, DIR → GPIO27",
      "Công tắc D33 (OPEN) & D32 (CLOSE) đấu NO → GND (INPUT_PULLUP)",
      "MS1/MS2/MS3 để hở chạy full-step 200 bước/vòng; RST nối tắt SLP",
    ],
  },
  {
    id: "sch-npk-principle",
    title: "Sơ đồ nguyên lý cảm biến quang phổ NPK",
    category: "Quang phổ",
    src: "./assets/so-do-npk.png",
    caption:
      "Sơ đồ khối ESP32-C3 kết nối ADS1115 (I2C 0x48), 3 kênh MOSFET AO3400 kích LED 470/625/890 nm, photodiode BPW34 + TIA MCP6002 và DS18B20.",
    short: "Khối quang phổ ESP32-C3, ADS1115, 3 LED, BPW34 và DS18B20.",
    highlights: [
      "SDA GPIO0, SCL GPIO1 → ADS1115 (A0: TIA, A1: phân áp +5 V, A2: EC)",
      "Q1 IR 890 nm (R1 120 Ω), Q2 Đỏ 625 nm (R2 150 Ω), Q3 Lam 470 nm (R3 82 Ω)",
      "DS18B20 (GPIO7, pull-up 4.7 kΩ) bù nhiệt EC về chuẩn 25 °C",
    ],
  },
  {
    id: "pcb-3d-right",
    title: "Phối cảnh 3D mạch PCB NPK 7×9 cm (chéo phải)",
    category: "PCB NPK",
    src: "./assets/pcb-3d-cheo-phai.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Bản dựng 3D tổng thể bo mạch PCB 7×9 cm kèm đầy đủ vị trí ESP32-C3, ADS1115, op-amp MCP6002, terminal nguồn và hàng LED quang phổ.",
    short: "Phối cảnh 3D tổng thể bo PCB quang phổ NPK 7×9 cm.",
    highlights: [
      "Tích hợp trọn vẹn phần quang học & điện tử trong khổ 70×90 mm",
      "Đính kèm tệp gốc PDF PCB_7x9_NPK.pdf để in/ủi mạch trực tiếp",
    ],
  },
  {
    id: "pcb-1-parts",
    title: "PCB NPK — Bước 1: Bố trí linh kiện",
    category: "PCB NPK",
    src: "./assets/pcb-1-linh-kien.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Sơ đồ mặt linh kiện phân tách rõ vùng nguồn công suất LED và vùng tín hiệu analog độ nhạy cao của photodiode BPW34.",
    short: "Bố trí linh kiện tách riêng vùng nguồn LED và analog.",
    highlights: [
      "Đặt ADS1115 sát MCP6002 để rút ngắn tối đa đường analog A0",
      "Tối ưu không gian khoan lỗ & chân header cắm rút dễ bảo trì",
    ],
  },
  {
    id: "pcb-2-signal",
    title: "PCB NPK — Đường dây tín hiệu",
    category: "PCB NPK",
    src: "./assets/pcb-2-day-tin-hieu.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Lớp đường mạch I2C (SDA/SCL), xung điều khiển Q1–Q3 AO3400, 1-Wire DS18B20 và tín hiệu đo quang V_OUT về ADS1115.",
    short: "Tuyến dây tín hiệu I2C, kích LED, 1-Wire và V_OUT analog.",
    highlights: [
      "Đi dây tín hiệu tách biệt hạn chế nhiễu đóng cắt LED vào op-amp",
      "Đánh dấu rõ ràng từng tuyến màu giúp sinh viên/học sinh hàn kiểm tra nhanh",
    ],
  },
  {
    id: "pcb-3-power",
    title: "PCB NPK — Đường dây nguồn",
    category: "PCB NPK",
    src: "./assets/pcb-3-day-nguon.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Phân phối tuyến +5 V nuôi LED, +3.3 V cho logic/ADS1115 và mặt mass GND chung giúp giảm sụt áp khi đóng tải.",
    short: "Phân phối nguồn +5 V LED, +3.3 V logic và mass chung.",
    highlights: [
      "Đường nguồn to hơn đường tín hiệu để chịu dòng xung 3 LED",
      "Tích hợp cầu phân áp 10 kΩ/10 kΩ hồi tiếp +5 V vào kênh A1",
    ],
  },
  {
    id: "pcb-front-b1",
    title: "PCB mặt trước — B1: Đi dây nguồn",
    category: "PCB NPK",
    src: "./assets/pcb-truoc-b1-nguon.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Minh họa thao tác hàn/câu dây bước 1 (các đường nguồn chính +5 V / +3.3 V / GND) khi nhìn trực diện mặt trước.",
    short: "Hướng dẫn mặt trước bước 1: đi dây nguồn chính.",
    highlights: [
      "Hỗ trợ thi công mạch thủ công đúng thứ tự, chống chạm chập nguồn",
      "Dễ đối chiếu trực tiếp bằng đồng hồ vạn năng trước khi gắn IC",
    ],
  },
  {
    id: "pcb-front-b2",
    title: "PCB mặt trước — B2: Đi dây tín hiệu",
    category: "PCB NPK",
    src: "./assets/pcb-truoc-b2-tin-hieu.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Minh họa bước 2 câu toàn bộ đường tín hiệu I2C, GPIO kích LED, 1-Wire và đường hồi tiếp analog trên mặt trước PCB.",
    short: "Hướng dẫn mặt trước bước 2: đi dây tín hiệu.",
    highlights: [
      "Mỗi đường đều tránh cắt chéo dây nguồn gây nhiễu cảm ứng",
      "Chuẩn hóa theo mã chân ESP32-C3 trong Do_NPK_Dat_v2.ino",
    ],
  },
  {
    id: "pcb-front-all",
    title: "PCB mặt trước — Hoàn chỉnh tất cả tuyến mạch",
    category: "PCB NPK",
    src: "./assets/pcb-truoc-tat-ca.png",
    pdfSrc: "./assets/pcb-7x9-npk.pdf",
    caption:
      "Tổng hợp hoàn chỉnh cả đường nguồn và đường tín hiệu mặt trước bo NPK 7×9 cm để kiểm tra đối chiếu cuối cùng trước khi cấp điện.",
    short: "Tổng hợp hoàn chỉnh nguồn và tín hiệu mặt trước PCB.",
    highlights: [
      "Kiểm tra thông mạch 100% trước khi nạp firmware USB CDC",
      "Đi kèm tệp PDF tỉ lệ 1:1 (pcb-7x9-npk.pdf)",
    ],
  },
];
