# Hệ thống Quản lý Kho và Bán hàng — Văn phòng phẩm Thiên Long (Web + Docker)

**Học phần:** Thực tập cơ sở ngành (IT6040004) — Đại học Công nghiệp Hà Nội (HaUI)  
**Nhóm thực hiện:** Nhóm 16 (Chu Đức Thủy, Nguyễn Duy Long, Nguyễn Đăng Khoa)  
**Kiến trúc:** Mô hình 3 lớp (**Presentation / GUI** – **Business Logic / BLL** – **Data Access / DAL**) đóng gói Docker.

---

## 1. Công nghệ sử dụng
- **Frontend (Presentation Tier):** HTML5, Tailwind CSS, JavaScript (Modular SPA), Chart.js, FontAwesome.
- **Backend (BLL + DAL):** Python 3.12, FastAPI (RESTful API), JWT Authentication, mã hóa mật khẩu `PBKDF2-SHA256`, Parameterized SQL Queries chống SQL Injection, Transaction nguyên tử cho Hóa đơn & Phiếu nhập.
- **Cơ sở dữ liệu:** PostgreSQL 16 (8 bảng chuẩn mô hình ERD: `DanhMuc`, `SanPham`, `NhanVien`, `NhaCungCap`, `PhieuNhap`, `ChiTietPhieuNhap`, `HoaDon`, `ChiTietHoaDon`).
- **Triển khai:** Docker & Docker Compose (kèm **Adminer** để xem trực quan cơ sở dữ liệu trên trình duyệt).

---

## 2. Hướng dẫn chạy nhanh bằng Docker (Khuyên dùng)

### Yêu cầu
- Đã cài đặt **Docker Desktop** (Windows/macOS) hoặc **Docker Engine + Docker Compose** (Ubuntu/WSL).

### Các bước chạy
1. Giải nén thư mục dự án và mở Terminal (PowerShell / CMD / WSL) tại thư mục chứa `docker-compose.yml`.
2. Chạy lệnh:
   ```bash
   docker compose up --build -d
   ```
3. Đợi khoảng 10–20 giây để Docker build và khởi tạo PostgreSQL + dữ liệu mẫu tự động.
4. Truy cập các địa chỉ:
   - **Trang web ứng dụng chính:** http://localhost:8000
   - **Tài liệu Swagger API (chụp ảnh báo cáo Chương 3):** http://localhost:8000/docs
   - **Quản trị CSDL Adminer (xem 8 bảng PostgreSQL):** http://localhost:8080
     - System: `PostgreSQL`
     - Server: `db`
     - Username: `thienlong_user`
     - Password: `thienlong_password_2026`
     - Database: `qlvpp_thienlong`

### Dừng hệ thống
```bash
docker compose down
```
*(Nếu muốn xóa sạch dữ liệu cũ và khởi tạo lại dữ liệu mẫu từ đầu: `docker compose down -v`)*

---

## 3. Tài khoản đăng nhập mẫu (Phân quyền 3 vai trò)

| Vai trò (Actor) | Tên đăng nhập | Mật khẩu | Chức năng được phép |
| :--- | :---: | :---: | :--- |
| **Quản lý (Admin)** | `admin` | `123456` | Toàn quyền: Thống kê, Bán hàng POS, Lịch sử HĐ, Quản lý Kho, Sản phẩm, Danh mục, NCC, Quản lý Nhân viên |
| **Nhân viên bán hàng** | `thungan` | `123456` | Bán hàng POS, Lịch sử Hóa đơn, Tra cứu Sản phẩm |
| **Nhân viên kho** | `nhankho` | `123456` | Quản lý Kho (Tồn kho, Lập phiếu nhập, Lịch sử phiếu nhập), Danh mục & NCC, Tra cứu Sản phẩm |

---

## 4. Cấu trúc mã nguồn theo Kiến trúc 3 lớp
```
thienlong-vpp-web/
├── docker-compose.yml          # Triển khai Web + PostgreSQL 16 + Adminer
├── Dockerfile                  # Đóng gói container ứng dụng
├── database/init.sql           # Script khởi tạo 8 bảng chuẩn ERD
├── backend/
│   ├── main.py                 # Khởi chạy FastAPI & phục vụ giao diện Web
│   ├── dal/                    # Tầng Truy cập dữ liệu (DAL) - 8 lớp DAL + SQL tham số hóa & Transaction
│   ├── bll/                    # Tầng Xử lý nghiệp vụ (BLL) - 8 lớp BLL kiểm tra dữ liệu, phân quyền, tính toán
│   └── routers/                # Tầng Giao tiếp API (8 Routers) kết nối Frontend ↔ BLL
└── frontend/                   # Tầng Giao diện người dùng (Presentation / GUI)
    ├── index.html
    ├── css/style.css
    └── js/ (api.js, app.js, pos.js, kho.js, danhmuc.js, nhanvien.js, thongke.js)
```
