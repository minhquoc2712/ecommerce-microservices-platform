# Hướng dẫn Demo VS Code & Danh sách Chụp Minh Chứng (Task 5 + Task 6a)

**Môn học:** CO3103 – Software Engineering Project (Nhóm 4 – CC01)  
**Tài khoản Demo (Mật khẩu chung: `Password123!`):**
- Customer: `customer@shop.com`
- Seller / Admin: `admin@shop.com`

---

## Phần A — Chuẩn bị nhanh trong VS Code (trước khi vào phòng báo cáo 5 phút)

Mở 2 Terminal trong VS Code (`Ctrl + Shift + ~`):
- **Terminal 1 (Chạy Web Live):**
  ```powershell
  npm.cmd run dev
  ```
  - Storefront: `http://localhost:5173`
  - Admin Portal: `http://localhost:5173/#/admin`
  - Health API: `http://localhost:5000/health`
- **Terminal 2 (Để chạy trực tiếp các lệnh Test / Build / Docker / Backup cho thầy xem):** giữ trống sẵn ở thư mục `D:\ProjectCNPM`.

---

## Phần B — Danh sách ảnh chụp & phần cần Demo cho **Task 5 (Sprint 2 & System Testing)**

| STT | Hạng mục Task 5 | Cách chạy / Mở trong VS Code & Trình duyệt | Điểm nhấn để nói với thầy |
|---|---|---|---|
| **5.1** | **UI Refinements — Admin Modals (Screen A6 & Stock)** | Mở `http://localhost:5173/#/admin` → bấm **Fill Demo Admin** → Log in → vào **Products** bấm `Variants` → bấm `+/- Stock` và `Delete` → qua **Orders** chọn 1 đơn `PENDING` → bấm `Cancel order`. | Giải thích Sprint 2 đã bỏ toàn bộ `prompt()`/`confirm()` mặc định, thay bằng modal có nút preset `-10..+20`, kiểm tra trước không cho tồn kho âm, giải thích rõ Safe Delete (`204`) vs Soft-Archive (`200`), và bộ lọc theo khoảng ngày (`startDate`/`endDate`). |
| **5.2** | **Admin Login RBAC Guard (UC7)** | Đăng xuất Admin Portal → thử nhập `customer@shop.com` / `Password123!` tại `/#/admin`. | Chụp/demo dòng lỗi đỏ `Access denied: This account does not have SELLER_ADMIN privileges.` — chứng minh phân quyền chặt cả Frontend lẫn Backend (`requireRole`). |
| **5.3** | **Checkout Payment Decline Rollback (UC5, UC10, Test F1)** | Mở Storefront `http://localhost:5173` → đăng nhập `customer@shop.com` → vào **Cart** → **Checkout** → **Confirm & Pay** → bấm **Simulate Failure** trước, rồi bấm **Try Again** → **Simulate Success**. | Chứng minh khi thanh toán thất bại (`402 PAYMENT_FAILED`), tồn kho đặt trước được hoàn lại nguyên tử và giỏ hàng vẫn giữ nguyên cho khách thử lại. |
| **5.4** | **Chạy System Testing Suite trực tiếp trong VS Code (Task 5.2)** | Ở Terminal 2 của VS Code chạy: `npm.cmd test` (và mở song song file `backend/tests/unit/system/system-scenarios.test.js`). | Chụp terminal xanh **73 / 73 PASS** (`fail 0`, chạy ~1.2 giây): bao gồm kiểm thử miền nghiệp vụ, mã giảm giá và 18 tình huống hệ thống Sprint 2 (**Normal N1–N6, Edge E1–E6, Failure F1–F5, Ops O1**). Nhấn mạnh test gọi service/route thật (`orderService`, `catalogRoutes`, `checkoutService`) chứ không mock giả logic. |
| **5.5** | **Static Quality Gates trong VS Code (Task 5.2)** | Ở Terminal 2 chạy: `npm.cmd run lint; npm.cmd run typecheck; npm.cmd run build` | Chụp output `eslint` 0 lỗi, `tsc --noEmit` 0 lỗi, `vite build` thành công (~300ms). |
| **5.6** | **API / OpenAPI & Documentation (Task 5.3)** | Mở nhanh trong VS Code: `docs/task3/openapi-admin.yaml` và `docs/DEPLOYMENT-RUN-GUIDE.md`. | Cho thầy thấy đủ OpenAPI 3.0 YAML (22 endpoints) + Runbook hướng dẫn chạy 1 lệnh. |

---

## Phần C — Danh sách ảnh chụp & phần cần Demo cho **Task 6a (Cloud-Native Deployment & DevOps)**

| STT | Hạng mục Track 6a | Cách chạy / Mở trong VS Code & Trình duyệt | Điểm nhấn để nói với thầy |
|---|---|---|---|
| **6a.1** | **Live Operational Monitoring trong UI (Observability)** | Ở Admin Portal (`/#/admin`), bấm tab **System Health** ở thanh bên trái (và mở thêm tab trình duyệt `http://localhost:5000/health`). | Chụp/demo màn hình **System Health** hiển thị trực tiếp trạng thái `OK`, version `1.2.0`, `uptime`, trạng thái MongoDB `CONNECTED`, thanh đo Heap/RSS Memory tự làm mới 10s, và JSON gốc từ `/health`. |
| **6a.2** | **Structured JSON Logging (Observability)** | Trong Terminal 1 khi bấm đặt hàng/hủy đơn (hoặc mở `backend/index.js` dòng 32–55). | Chỉ cho thầy middleware ghi log có `level`, `timestamp`, `method`, `path`, `status`, `durationMs`, tự xuất NDJSON khi bật `LOG_FORMAT=json` ở production và bỏ qua `/health` để khỏi rác log. |
| **6a.3** | **Docker Multi-Stage & Production Compose** | Mở trong VS Code `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.prod.yml` và chạy ở Terminal 2: `docker compose config -q; docker compose -f docker-compose.prod.yml config -q; Write-Output "Exit: $LASTEXITCODE"` *(Nếu máy đang mở Docker Desktop, có thể chạy `docker compose up --build -d` rồi `docker compose ps` để chụp 3 container Healthy!)*. | Nhấn mạnh multi-stage (`node:22-alpine` build → `nginx:1.27-alpine`), `npm ci --omit=dev`, mạng cách ly `ecomut-internal-net` không mở cổng `27017` ra ngoài, và giới hạn CPU/RAM + `healthcheck`. |
| **6a.4** | **Cloud Platform Blueprint + MongoDB Atlas** | Mở `render.yaml` trong VS Code. | Trình bày kiến trúc Cloud PaaS (Render Singapore + MongoDB Atlas SRV + tự động sinh `JWT_SECRET` + `healthCheckPath: /health`) song song với Cloud VM (`docker-compose.prod.yml`). |
| **6a.5** | **GitHub Actions CI/CD Pipeline** | Mở `.github/workflows/ci.yml` trong VS Code **VÀ** mở tab **Actions** trên GitHub repo (`https://github.com/minhquoc2712/ecommerce-microservices-platform/actions`) sau khi push code mới lên `main`. | Chụp trang GitHub Actions có đủ 3 job xanh: `frontend` (lint+typecheck+build) + `unit` (mongo:7 service + các bộ test trong CI) song song → `docker-build` (validate & build images). |
| **6a.6** | **Automated Database Backup & Disaster Recovery** | Ở Terminal 2 chạy trực tiếp: `npm.cmd run backup` → kiểm tra tệp `.gz` và SHA-256 trong manifest đi kèm ở thư mục `backups/` và mở `scripts/backup-db.sh`, `scripts/restore-db.sh`. | Chụp output backup thành công không lỗi; giải thích cơ chế `mongodump --gzip`, lưu xoay vòng 7 ngày, `RPO < 24h`, `RTO < 30 phút`, và `.gitignore` đã chặn `backups/` để bảo mật. |

---

## Phần D — Lệnh Push GitHub trước buổi báo cáo (để GitHub Actions chạy xanh lấy ảnh chụp!)

```powershell
git status
git add .
git commit -m "Complete Task 5 (Sprint 2 refinements, system tests, final report) & Track 6a (DevOps)"
git push origin main
```
Sau khi push khoảng 2–3 phút, mở mục **Actions** trên GitHub để chụp màn hình pipeline xanh 100% đưa vào slide hoặc mở trực tiếp cho thầy xem!
