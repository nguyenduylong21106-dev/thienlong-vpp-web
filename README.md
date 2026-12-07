# Hệ thống Quản lý Kho và Bán hàng — Văn phòng phẩm Thiên Long (Web 2.0)

Đề tài học phần **Thực tập cơ sở ngành (IT6040004)** — **Nhóm 16 (HaUI)**:
- Chu Đức Thủy
- Nguyễn Duy Long
- Nguyễn Đăng Khoa

## Kiến trúc hệ thống (3-Tier Architecture)
- **Presentation Tier (GUI):** HTML5, Tailwind CSS, JavaScript (SPA), Chart.js (`frontend/`)
- **Business Logic Tier (BLL) & REST API:** Python 3.12, FastAPI, Pydantic, PyJWT, PBKDF2-HMAC-SHA256 (`backend/bll/`, `backend/routers/`)
- **Data Access Tier (DAL):** PostgreSQL 16 (kèm SQLite Dev fallback) với 8 bảng chuẩn ERD (`backend/dal/`, `database/init.sql`)

## Phân quyền 3 vai trò (Mật khẩu mặc định: `123456`)
| Tài khoản | Chức vụ | Quyền hạn |
| :--- | :--- | :--- |
| `admin` | Quản lý | Toàn quyền 7 phân hệ (Thống kê, POS, Hóa đơn, Kho, Sản phẩm, Danh mục & NCC, Nhân viên) |
| `thungan` | Nhân viên bán hàng | Bán hàng POS, Lịch sử Hóa đơn, Tra cứu Sản phẩm |
| `nhankho` | Nhân viên kho | Quản lý Kho (Tồn kho, Lập phiếu nhập, Lịch sử nhập), Tra cứu Sản phẩm, Tra cứu Danh mục & NCC (chỉ xem & chọn khi nhập kho) |

## Khởi chạy nhanh bằng Docker Compose
```bash
docker compose up --build -d
```
- Trang Web ứng dụng: `http://localhost:8000`
- Tài liệu API Swagger UI: `http://localhost:8000/docs`
- Quản trị CSDL Adminer: `http://localhost:8080` (`PostgreSQL` / `db` / `thienlong_user` / `thienlong_password_2026` / `qlvpp_thienlong`)
