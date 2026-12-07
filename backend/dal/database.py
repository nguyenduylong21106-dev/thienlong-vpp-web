import hashlib
import hmac
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from backend.config import DATABASE_URL, SQLITE_PATH

USE_POSTGRES = DATABASE_URL.startswith("postgresql://") or DATABASE_URL.startswith("postgres://")

if USE_POSTGRES:
    import psycopg2
    from psycopg2.extras import RealDictCursor


def hash_password(password: str, salt: Optional[str] = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt, expected_hex = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        computed = hash_password(password, salt)
        return hmac.compare_digest(computed, stored_hash)
    except Exception:
        return False


def _adapt_sql(sql: str) -> str:
    if USE_POSTGRES:
        return sql
    # Convert PostgreSQL %s placeholders to SQLite ?
    return sql.replace("%s", "?")


def _normalize_row(row: Any) -> Dict[str, Any]:
    d = {k.lower(): v for k, v in dict(row).items()}
    for k, v in d.items():
        if isinstance(v, datetime):
            d[k] = v.strftime("%Y-%m-%d %H:%M:%S")
    return d


@contextmanager
def get_connection():
    if USE_POSTGRES:
        conn = psycopg2.connect(DATABASE_URL)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    else:
        conn = sqlite3.connect(SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def execute_query(sql: str, params: Tuple = ()) -> List[Dict[str, Any]]:
    query = _adapt_sql(sql)
    with get_connection() as conn:
        if USE_POSTGRES:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, params)
                rows = cur.fetchall()
                return [_normalize_row(r) for r in rows]
        else:
            cur = conn.execute(query, params)
            rows = cur.fetchall()
            return [_normalize_row(r) for r in rows]


def execute_one(sql: str, params: Tuple = ()) -> Optional[Dict[str, Any]]:
    rows = execute_query(sql, params)
    return rows[0] if rows else None


def execute_non_query(sql: str, params: Tuple = ()) -> int:
    query = _adapt_sql(sql)
    with get_connection() as conn:
        if USE_POSTGRES:
            with conn.cursor() as cur:
                cur.execute(query, params)
                return cur.rowcount
        else:
            cur = conn.execute(query, params)
            return cur.rowcount


def _create_tables_if_needed():
    ddl_statements = [
        """
        CREATE TABLE IF NOT EXISTS DanhMuc (
            MaDM VARCHAR(50) PRIMARY KEY,
            TenDM VARCHAR(255) NOT NULL,
            DanhMucCha VARCHAR(50) NULL REFERENCES DanhMuc(MaDM) ON DELETE SET NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS SanPham (
            MaSP VARCHAR(50) PRIMARY KEY,
            TenSP VARCHAR(255) NOT NULL,
            DonViTinh VARCHAR(50) NOT NULL,
            SoLuongTon INTEGER NOT NULL DEFAULT 0 CHECK (SoLuongTon >= 0),
            GiaNhap DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (GiaNhap >= 0),
            DonGia DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (DonGia >= 0),
            MaDM VARCHAR(50) NOT NULL REFERENCES DanhMuc(MaDM),
            GhiChu VARCHAR(255) DEFAULT ''
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS NhanVien (
            MaNV VARCHAR(50) PRIMARY KEY,
            TenNV VARCHAR(255) NOT NULL,
            ChucVu VARCHAR(100) NOT NULL,
            TenDangNhap VARCHAR(100) UNIQUE NOT NULL,
            MatKhau VARCHAR(255) NOT NULL,
            TrangThai BOOLEAN NOT NULL DEFAULT TRUE
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS NhaCungCap (
            MaNCC VARCHAR(50) PRIMARY KEY,
            TenNCC VARCHAR(255) NOT NULL,
            SoDienThoai VARCHAR(30) NOT NULL,
            DiaChi VARCHAR(255) NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS PhieuNhap (
            MaPN VARCHAR(50) PRIMARY KEY,
            NgayLap TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            TongTienNhap DOUBLE PRECISION NOT NULL DEFAULT 0,
            MaNV VARCHAR(50) NOT NULL REFERENCES NhanVien(MaNV),
            MaNCC VARCHAR(50) NOT NULL REFERENCES NhaCungCap(MaNCC),
            GhiChu VARCHAR(255) DEFAULT ''
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS ChiTietPhieuNhap (
            MaPN VARCHAR(50) NOT NULL REFERENCES PhieuNhap(MaPN) ON DELETE CASCADE,
            MaSP VARCHAR(50) NOT NULL REFERENCES SanPham(MaSP),
            SoLuongNhap INTEGER NOT NULL CHECK (SoLuongNhap > 0),
            DonGiaNhap DOUBLE PRECISION NOT NULL CHECK (DonGiaNhap > 0),
            ThanhTien DOUBLE PRECISION NOT NULL,
            PRIMARY KEY (MaPN, MaSP)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS HoaDon (
            MaHD VARCHAR(50) PRIMARY KEY,
            NgayLap TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            TongTien DOUBLE PRECISION NOT NULL DEFAULT 0,
            TienKhachDua DOUBLE PRECISION NOT NULL DEFAULT 0,
            TienThua DOUBLE PRECISION NOT NULL DEFAULT 0,
            TenKhachHang VARCHAR(255) DEFAULT 'Khách lẻ',
            PhuongThucTT VARCHAR(50) DEFAULT 'Tiền mặt',
            MaNV VARCHAR(50) NOT NULL REFERENCES NhanVien(MaNV)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS ChiTietHoaDon (
            MaHD VARCHAR(50) NOT NULL REFERENCES HoaDon(MaHD) ON DELETE CASCADE,
            MaSP VARCHAR(50) NOT NULL REFERENCES SanPham(MaSP),
            SoLuongBan INTEGER NOT NULL CHECK (SoLuongBan > 0),
            DonGiaBan DOUBLE PRECISION NOT NULL CHECK (DonGiaBan >= 0),
            GiaNhapLucBan DOUBLE PRECISION NOT NULL DEFAULT 0,
            ThanhTien DOUBLE PRECISION NOT NULL,
            PRIMARY KEY (MaHD, MaSP)
        )
        """,
    ]
    with get_connection() as conn:
        for stmt in ddl_statements:
            if USE_POSTGRES:
                with conn.cursor() as cur:
                    cur.execute(stmt)
            else:
                conn.execute(stmt)


def _ensure_seed_import_consistency():
    """Đồng bộ số lượng 3 phiếu nhập mẫu (nếu CSDL cũ khởi tạo từ bản trước) để Tồn đầu kỳ >= 0."""
    old_seed = execute_one(
        "SELECT SoLuongNhap FROM ChiTietPhieuNhap WHERE MaPN = %s AND MaSP = %s",
        ("PN00001", "SP008"),
    )
    if not old_seed or int(old_seed["soluongnhap"]) != 40:
        return

    updates = [
        ("PN00001", [("SP001", 100, 3500), ("SP008", 10, 5500), ("SP011", 10, 6000)]),
        ("PN00002", [("SP003", 25, 60000), ("SP014", 6, 7000)]),
        ("PN00003", [("SP002", 60, 9000), ("SP009", 15, 30000)]),
    ]
    for mapn, items in updates:
        for masp, sl, dg in items:
            execute_non_query(
                "UPDATE ChiTietPhieuNhap SET SoLuongNhap = %s, DonGiaNhap = %s, ThanhTien = %s WHERE MaPN = %s AND MaSP = %s",
                (sl, dg, sl * dg, mapn, masp),
            )
        tong = sum(sl * dg for _, sl, dg in items)
        execute_non_query("UPDATE PhieuNhap SET TongTienNhap = %s WHERE MaPN = %s", (tong, mapn))


def seed_initial_data():
    # Wait briefly if PostgreSQL just came up
    for attempt in range(10):
        try:
            _create_tables_if_needed()
            break
        except Exception:
            if attempt == 9:
                raise
            time.sleep(1.5)

    existing = execute_one("SELECT COUNT(*) AS cnt FROM NhanVien")
    if existing and int(existing["cnt"]) > 0:
        _ensure_seed_import_consistency()
        return

    # 1. Seed DanhMuc
    categories = [
        ("DM01", "Bút, viết", None),
        ("DM02", "Vở, sổ", None),
        ("DM03", "Giấy in & Giấy note", None),
        ("DM04", "Dụng cụ học tập", None),
        ("DM05", "Dụng cụ văn phòng", None),
    ]
    for dm in categories:
        execute_non_query("INSERT INTO DanhMuc (MaDM, TenDM, DanhMucCha) VALUES (%s, %s, %s)", dm)

    # 2. Seed NhanVien (Mật khẩu mã hóa PBKDF2-SHA256)
    pwd_hash = hash_password("123456")
    staff = [
        ("NV01", "Nguyễn Duy Long", "Quản lý", "admin", pwd_hash, True),
        ("NV02", "Nguyễn Văn Hùng", "Nhân viên bán hàng", "thungan", pwd_hash, True),
        ("NV03", "Trần Văn Bình", "Nhân viên kho", "nhankho", pwd_hash, True),
        ("NV04", "Chu Đức Thủy", "Nhân viên bán hàng", "nvbanhang", pwd_hash, True),
    ]
    for nv in staff:
        execute_non_query(
            "INSERT INTO NhanVien (MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai) VALUES (%s, %s, %s, %s, %s, %s)",
            nv,
        )

    # 3. Seed NhaCungCap
    suppliers = [
        ("NCC01", "Công ty CP Tập đoàn Thiên Long", "028 3750 5555", "Lô 6-8-10-12 Đường số 3, KCN Tân Tạo, TP.HCM"),
        ("NCC02", "Công ty CP Văn phòng phẩm Hồng Hà", "024 3852 1030", "25 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội"),
        ("NCC03", "Công ty TNHH Giấy Double A Việt Nam", "024 3974 8899", "Tầng 12, Cầu Giấy, Hà Nội"),
        ("NCC04", "Nhà phân phối VPP Deli & Kokuyo Miền Bắc", "024 3556 7788", "Số 88 Khuất Duy Tiến, Thanh Xuân, Hà Nội"),
    ]
    for ncc in suppliers:
        execute_non_query(
            "INSERT INTO NhaCungCap (MaNCC, TenNCC, SoDienThoai, DiaChi) VALUES (%s, %s, %s, %s)",
            ncc,
        )

    # 4. Seed SanPham (Bao gồm đầy đủ mẫu từ báo cáo + các trạng thái Còn hàng / Sắp hết / Hết hàng)
    products = [
        ("SP001", "Bút bi Thiên Long TL-027 xanh", "Chiếc", 150, 3500, 5000, "DM01", "Bán chạy"),
        ("SP002", "Vở ô ly Hồng Hà 96 trang", "Quyển", 80, 9000, 12000, "DM02", "Chuẩn học sinh"),
        ("SP003", "Giấy in A4 Double A 70gsm", "Ram", 30, 60000, 75000, "DM03", "500 tờ/ram"),
        ("SP004", "Kẹp bướm Deli 15mm", "Hộp", 25, 12000, 18000, "DM05", "Hộp 60 chiếc"),
        ("SP005", "Máy tính Casio FX-580VN X", "Chiếc", 12, 580000, 680000, "DM04", "Chính hãng Bitex"),
        ("SP006", "Thước kẻ nhựa WinQ 20cm", "Chiếc", 200, 2500, 5000, "DM04", "Nhựa trong"),
        ("SP007", "File càng cua Kokuyo 7cm", "Chiếc", 14, 32000, 45000, "DM05", "Khổ A4"),
        ("SP008", "Bút dạ quang Thiên Long HL-03", "Chiếc", 6, 5500, 8000, "DM01", "Sắp hết hàng"),
        ("SP009", "Sổ tay bìa da A5 Thiên Long", "Quyển", 20, 30000, 45000, "DM02", "200 trang"),
        ("SP010", "File lá nhựa A4 40 lá", "Cái", 35, 10000, 15000, "DM05", "Chống thấm"),
        ("SP011", "Bút gel Thiên Long GEL-08 đen", "Chiếc", 8, 6000, 9000, "DM01", "Sắp hết hàng"),
        ("SP012", "Gôm tẩy Thiên Long E-010", "Cục", 0, 2000, 4000, "DM04", "Cần nhập gấp"),
        ("SP013", "Bấm kim số 10 Plus Nhật Bản", "Chiếc", 18, 28000, 42000, "DM05", "Bền nhẹ"),
        ("SP014", "Giấy note vàng 3x3 inch", "Xấp", 5, 7000, 12000, "DM03", "100 tờ/xấp"),
        ("SP015", "Bút chì gỗ 2B Thiên Long GP-01", "Hộp", 0, 22000, 32000, "DM01", "Hộp 12 cây"),
    ]
    for sp in products:
        execute_non_query(
            "INSERT INTO SanPham (MaSP, TenSP, DonViTinh, SoLuongTon, GiaNhap, DonGia, MaDM, GhiChu) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            sp,
        )

    # 5. Seed PhieuNhap mẫu (trong 6 ngày gần đây — đảm bảo Tồn đầu kỳ + Nhập - Xuất = Tồn cuối kỳ >= 0)
    now = datetime.now()
    sample_imports = [
        (
            "PN00001",
            (now - timedelta(days=6, hours=3)).strftime("%Y-%m-%d %H:%M:%S"),
            "NV03",
            "NCC01",
            "Nhập lô bút Thiên Long đầu tháng",
            [("SP001", 100, 3500), ("SP008", 10, 5500), ("SP011", 10, 6000)],
        ),
        (
            "PN00002",
            (now - timedelta(days=4, hours=2)).strftime("%Y-%m-%d %H:%M:%S"),
            "NV03",
            "NCC03",
            "Nhập giấy in Double A và giấy note",
            [("SP003", 25, 60000), ("SP014", 6, 7000)],
        ),
        (
            "PN00003",
            (now - timedelta(days=2, hours=4)).strftime("%Y-%m-%d %H:%M:%S"),
            "NV01",
            "NCC02",
            "Nhập bổ sung vở học sinh & sổ da",
            [("SP002", 60, 9000), ("SP009", 15, 30000)],
        ),
    ]
    for mapn, ngay, manv, mancc, ghichu, items in sample_imports:
        tong = sum(sl * dg for _, sl, dg in items)
        execute_non_query(
            "INSERT INTO PhieuNhap (MaPN, NgayLap, TongTienNhap, MaNV, MaNCC, GhiChu) VALUES (%s, %s, %s, %s, %s, %s)",
            (mapn, ngay, tong, manv, mancc, ghichu),
        )
        for masp, sl, dg in items:
            execute_non_query(
                "INSERT INTO ChiTietPhieuNhap (MaPN, MaSP, SoLuongNhap, DonGiaNhap, ThanhTien) VALUES (%s, %s, %s, %s, %s)",
                (mapn, masp, sl, dg, sl * dg),
            )

    # 6. Seed HoaDon mẫu (trải đều 7 ngày gần đây để Dashboard & Biểu đồ sinh động ngay lập tức)
    sp_map = {p[0]: (p[4], p[5]) for p in products}
    sample_invoices = [
        ("HD00120", 6, "Nguyễn Minh Anh", "Tiền mặt", "NV02", [("SP001", 20), ("SP002", 10), ("SP006", 5), ("SP012", 5)]),
        ("HD00121", 5, "Công ty TNHH Sao Mai", "Chuyển khoản", "NV02", [("SP003", 5), ("SP007", 4), ("SP004", 6)]),
        ("HD00122", 4, "Trần Hoàng Nam", "Tiền mặt", "NV04", [("SP005", 1), ("SP001", 10), ("SP009", 2)]),
        ("HD00123", 3, "Lê Thị Lan", "Chuyển khoản", "NV02", [("SP003", 4), ("SP010", 8), ("SP013", 3)]),
        ("HD00124", 2, "Phạm Quốc Huy", "Tiền mặt", "NV04", [("SP002", 15), ("SP008", 6), ("SP011", 5)]),
        ("HD00125", 1, "Chu Đức Thủy", "Tiền mặt", "NV02", [("SP001", 10), ("SP002", 5), ("SP003", 2), ("SP007", 1), ("SP008", 2)]),
        ("HD00126", 0, "Nguyễn Đăng Khoa", "Chuyển khoản", "NV02", [("SP005", 1), ("SP009", 3), ("SP014", 4)]),
        ("HD00127", 0, "Khách lẻ", "Tiền mặt", "NV04", [("SP001", 12), ("SP003", 2), ("SP010", 3)]),
    ]
    for mahd, days_ago, kh, pttt, manv, items in sample_invoices:
        ngay = (now - timedelta(days=days_ago, hours=1)).strftime("%Y-%m-%d %H:%M:%S")
        tong = sum(sl * sp_map[masp][1] for masp, sl in items)
        khach_dua = tong if pttt == "Chuyển khoản" else ((int(tong // 50000) + 1) * 50000 if tong % 50000 else tong)
        tien_thua = khach_dua - tong
        execute_non_query(
            "INSERT INTO HoaDon (MaHD, NgayLap, TongTien, TienKhachDua, TienThua, TenKhachHang, PhuongThucTT, MaNV) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (mahd, ngay, tong, khach_dua, tien_thua, kh, pttt, manv),
        )
        for masp, sl in items:
            gn, gb = sp_map[masp]
            execute_non_query(
                "INSERT INTO ChiTietHoaDon (MaHD, MaSP, SoLuongBan, DonGiaBan, GiaNhapLucBan, ThanhTien) VALUES (%s, %s, %s, %s, %s, %s)",
                (mahd, masp, sl, gb, gn, sl * gb),
            )
