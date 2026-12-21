# Hướng dẫn kết nối tên miền `smartgd.com` (GoDaddy) với GitHub Pages

Tài liệu này hướng dẫn từng bước cách trỏ tên miền **`smartgd.com`** mua tại GoDaddy về trang GitHub Pages của kho lưu trữ **`ndhquag/smartgd`** (`https://ndhquag.github.io/smartgd/`).

> **Lưu ý quan trọng về trạng thái hiện tại:**  
> Kiểm tra WHOIS/DNS cho thấy `smartgd.com` **hiện đang trỏ nameserver về `ns1.afternic.com` / `ns2.afternic.com`** (trang đỗ/parking của GoDaddy–Afternic).  
> Vì vậy, kho lưu trữ **chưa tạo tệp `CNAME` ở thư mục gốc** để tránh việc GitHub Pages tự động chuyển hướng 301 làm mất truy cập tới `https://ndhquag.github.io/smartgd/`. Chỉ thêm tệp `CNAME` hoặc điền *Custom domain* sau khi DNS đã cập nhật và phân giải đúng về IP của GitHub Pages.

---

## Bước 1: Đưa nameserver về DNS mặc định của GoDaddy (nếu đang ở Afternic)

1. Đăng nhập tài khoản **GoDaddy** → **My Products** → chọn tên miền **`smartgd.com`** → **DNS**.
2. Kiểm tra mục **Nameservers**:
   - Nếu đang là `ns1.afternic.com` / `ns2.afternic.com`, chọn **Change Nameservers** → chuyển về **GoDaddy Nameservers (recommended / Default)**.
   - Nếu tên miền đang có bản ghi *Forwarding* (chuyển tiếp) hoặc trang *Parking* của Afternic, hãy tắt/gỡ liên kết đỗ tên miền để có thể chỉnh sửa trực tiếp DNS Zone.

## Bước 2: Cấu hình bản ghi DNS trên GoDaddy

Trong trang **DNS Records** của `smartgd.com`, xóa các bản ghi `A` cũ của `@` (nếu có, ví dụ IP parking) và thêm chính xác **4 bản ghi `A`** cùng **1 bản ghi `CNAME`** sau:

| Loại (Type) | Tên / Host (Name) | Giá trị (Value / Points to) | TTL |
| :---: | :---: | :--- | :---: |
| `A` | `@` | `185.199.108.153` | 600 giây (hoặc Default) |
| `A` | `@` | `185.199.109.153` | 600 giây (hoặc Default) |
| `A` | `@` | `185.199.110.153` | 600 giây (hoặc Default) |
| `A` | `@` | `185.199.111.153` | 600 giây (hoặc Default) |
| `CNAME` | `www` | `ndhquag.github.io` | 600 giây (hoặc Default) |

> Mẹo: Nếu đã tồn tại bản ghi `CNAME` cho `www` trỏ về `@` hoặc parking, hãy sửa trực tiếp thành `ndhquag.github.io`. Không cần tạo bản ghi `AAAA` trừ khi bạn cấu hình thêm IPv6 của GitHub Pages.

## Bước 3: Chờ DNS lan truyền & kiểm tra

Thời gian cập nhật DNS thường mất từ **15 phút đến vài giờ** (tối đa 24–48 giờ khi đổi nameserver từ Afternic). Kiểm tra bằng Terminal:

```bash
dig +short NS smartgd.com
dig +short A smartgd.com
dig +short CNAME www.smartgd.com
```

Kết quả mong đợi:
- `dig +short A smartgd.com` trả về đủ 4 IP: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
- `dig +short CNAME www.smartgd.com` trả về `ndhquag.github.io.`.

## Bước 4: Thêm tệp `CNAME` và bật HTTPS trên GitHub Pages

**Chỉ thực hiện sau khi Bước 3 đã trả về đúng IP của GitHub Pages:**

1. Tạo tệp `CNAME` ở thư mục gốc của kho `ndhquag/smartgd` với duy nhất 1 dòng:
   ```text
   smartgd.com
   ```
   Commit và push lên nhánh `main` (hoặc nhập `smartgd.com` tại **Settings → Pages → Custom domain → Save** — GitHub sẽ tự tạo tệp `CNAME`).
2. Chờ GitHub kiểm tra DNS thành công (*DNS check successful*).
3. Khi chứng chỉ SSL/TLS đã sẵn sàng, tích chọn **Enforce HTTPS** trong **Settings → Pages**.
4. Kiểm tra truy cập cuối cùng:
   - `https://smartgd.com/`
   - `https://www.smartgd.com/` (tự chuyển về `https://smartgd.com/`)
   - `https://ndhquag.github.io/smartgd/` (GitHub sẽ chuyển hướng về `https://smartgd.com/`).
