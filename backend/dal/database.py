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
    """Băm mật khẩu một chiều bằng thuật toán PBKDF2-HMAC-SHA256 (100.000 vòng lặp)."""
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Đối chiếu mật khẩu người dùng nhập với chuỗi băm PBKDF2 đã lưu."""
    try:
        algo, salt, expected_hash = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        computed = hash_password(password, salt)
        return hmac.compare_digest(computed, stored_hash)
    except Exception:
        return False


def _adapt_sql(sql: str) -> str:
    """Chuyển đổi placeholder %s -> ? khi chạy bằng SQLite cục bộ."""
    if USE_POSTGRES:
        return sql
    return sql.replace("%s", "?")


def date_only_sql(col: str) -> str:
    """Biểu thức SQL trích ngày YYYY-MM-DD tương thích cả PostgreSQL 16 và SQLite."""
    if USE_POSTGRES:
        return f"TO_CHAR({col}, 'YYYY-MM-DD')"
    return f"SUBSTR({col}, 1, 10)"


def _normalize_row(row: Any) -> Dict[str, Any]:
    """Chuẩn hóa khóa từ điển về chữ thường và định dạng ngày/boolean đồng nhất."""
    if row is None:
        return {}
    d = dict(row)
    out: Dict[str, Any] = {}
    for k, v in d.items():
        kl = k.lower()
        if isinstance(v, datetime):
            out[kl] = v.strftime("%Y-%m-%d %H:%M:%S")
        elif kl == "trangthai":
            out[kl] = bool(v)
        else:
            out[kl] = v
    return out


@contextmanager
def get_connection():
    """Trình quản lý kết nối và giao dịch nguyên tử (ACID Transaction)."""
    if USE_POSTGRES:
        conn = None
        last_err = None
        for _ in range(5):
            try:
                conn = psycopg2.connect(DATABASE_URL)
                break
            except Exception as exc:
                last_err = exc
                time.sleep(1)
        if conn is None:
            raise last_err  # type: ignore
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
                return [_normalize_row(r) for r in cur.fetchall()]
        else:
            cur = conn.execute(query, params)
            return [_normalize_row(r) for r in cur.fetchall()]


def execute_one(sql: str, params: Tuple = ()) -> Optional[Dict[str, Any]]:
    rows = execute_query(sql, params)
    return rows[0] if rows else None


def execute_modify(sql: str, params: Tuple = ()) -> int:
    query = _adapt_sql(sql)
    with get_connection() as conn:
        if USE_POSTGRES:
            with conn.cursor() as cur:
                cur.execute(query, params)
                return cur.rowcount
        else:
            cur = conn.execute(query, params)
            return cur.rowcount


SCHEMA_STATEMENTS = [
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


def init_schema() -> None:
    """Khởi tạo đủ 8 bảng dữ liệu chuẩn ERD nếu chưa tồn tại."""
    with get_connection() as conn:
        if USE_POSTGRES:
            with conn.cursor() as cur:
                for stmt in SCHEMA_STATEMENTS:
                    cur.execute(stmt)
        else:
            for stmt in SCHEMA_STATEMENTS:
                conn.execute(stmt)


def reset_demo_data() -> None:
    """Khôi phục toàn bộ 8 bảng về bộ dữ liệu mẫu chuẩn báo cáo (15 SP: 3 sắp hết, 2 hết hàng; 3 PN; 8 HĐ)."""
    init_schema()
    now = datetime.now()

    def ts(days_ago: int, hour: int, minute: int) -> str:
        dt = (now - timedelta(days=days_ago)).replace(hour=hour, minute=minute, second=0, microsecond=0)
        return dt.strftime("%Y-%m-%d %H:%M:%S")

    # 1. 5 Danh mục
    danh_mucs = [
        ("DM01", "Bút, viết", None),
        ("DM02", "Vở, sổ", None),
        ("DM03", "Giấy in & Giấy note", None),
        ("DM04", "Dụng cụ học tập", None),
        ("DM05", "Dụng cụ văn phòng", None),
    ]

    # 2. 4 Nhân viên (Mật khẩu mặc định: 123456)
    pw_default = hash_password("123456")
    nhan_viens = [
        ("NV01", "Nguyễn Duy Long", "Quản lý", "admin", pw_default, True),
        ("NV02", "Chu Đức Thủy", "Nhân viên bán hàng", "thungan", pw_default, True),
        ("NV03", "Nguyễn Đăng Khoa", "Nhân viên kho", "nhankho", pw_default, True),
        ("NV04", "Nguyễn Văn Hùng", "Nhân viên bán hàng", "nvbanhang", pw_default, True),
    ]

    # 3. 4 Nhà cung cấp
    nha_cung_caps = [
        ("NCC01", "Công ty CP Tập đoàn Thiên Long", "028 3750 5555", "Lô 6-8-10-12 Đường số 3, KCN Tân Tạo, TP.HCM"),
        ("NCC02", "Công ty CP Văn phòng phẩm Hồng Hà", "024 3852 1030", "25 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội"),
        ("NCC03", "Công ty TNHH Giấy Double A Việt Nam", "024 3974 8899", "Tầng 12, Cầu Giấy, Hà Nội"),
        ("NCC04", "Nhà phân phối VPP Deli & Kokuyo Miền Bắc", "024 3556 7788", "Số 88 Khuất Duy Tiến, Thanh Xuân, Hà Nội"),
    ]

    # 4. 15 Sản phẩm (Khớp 100% Bảng 3.2 & Mục 3.3.3: 3 sắp hết <= 10, 2 hết hàng = 0)
    san_phams = [
        ("SP001", "Bút bi Thiên Long TL-027 xanh", "Chiếc", 150, 3500, 5000, "DM01", "Bán chạy"),
        ("SP002", "Vở ô ly Hồng Hà 96 trang", "Quyển", 80, 9000, 12000, "DM02", "Chuẩn học sinh"),
        ("SP003", "Giấy in A4 Double A 70gsm", "Ram", 30, 60000, 75000, "DM03", "500 tờ/ram"),
        ("SP004", "Kẹp bướm Deli 15mm", "Hộp", 25, 12000, 18000, "DM05", "60 chiếc/hộp"),
        ("SP005", "Máy tính Casio FX-580VN X", "Chiếc", 12, 580000, 680000, "DM04", "Bảo hành chính hãng"),
        ("SP006", "Thước kẻ nhựa WinQ 20cm", "Chiếc", 200, 2500, 5000, "DM04", "Nhựa trong"),
        ("SP007", "File càng cua Kokuyo 7cm", "Chiếc", 14, 32000, 45000, "DM05", "Khổ F4/A4"),
        ("SP008", "Bút dạ quang Thiên Long HL-03", "Chiếc", 6, 5500, 8000, "DM01", "Cần nhập thêm"),
        ("SP009", "Sổ tay bìa da A5 Thiên Long", "Quyển", 20, 30000, 45000, "DM02", "200 trang"),
        ("SP010", "File lá nhựa A4 40 lá", "Cái", 35, 10000, 15000, "DM05", "Nhựa PP bền"),
        ("SP011", "Bút gel Thiên Long GEL-08 đen", "Chiếc", 8, 6000, 9000, "DM01", "Cần nhập thêm"),
        ("SP012", "Gôm tẩy Thiên Long E-010", "Cục", 0, 2000, 4000, "DM04", "Tạm hết hàng"),
        ("SP013", "Bấm kim số 10 Plus Nhật Bản", "Chiếc", 18, 28000, 42000, "DM05", "Kèm gỡ kim"),
        ("SP014", "Giấy note vàng 3x3 inch", "Xấp", 5, 7000, 12000, "DM03", "100 tờ/xấp"),
        ("SP015", "Bút chì gỗ 2B Thiên Long GP-01", "Hộp", 0, 22000, 32000, "DM01", "Tạm hết hàng"),
    ]
    sp_map = {s[0]: {"gia_nhap": s[4], "don_gia": s[5]} for s in san_phams}

    # 5. 3 Phiếu nhập (PN00001..PN00003 -> mã kế tiếp PN00004) & 7 Chi tiết phiếu nhập (Tồn đầu >= 0 cho mọi SP)
    phieu_nhaps_raw = [
        ("PN00001", ts(6, 8, 30), "NV03", "NCC01", "Nhập bổ sung đợt đầu tuần từ Tập đoàn Thiên Long", [
            ("SP001", 100, 3500),
            ("SP008", 10, 5500),
            ("SP011", 12, 6000),
        ]),
        ("PN00002", ts(4, 9, 15), "NV03", "NCC03", "Bổ sung giấy A4 Double A & giấy note", [
            ("SP003", 25, 60000),
            ("SP014", 6, 7000),
        ]),
        ("PN00003", ts(2, 14, 0), "NV03", "NCC02", "Nhập vở Hồng Hà & sổ tay bìa da", [
            ("SP002", 50, 9000),
            ("SP009", 18, 30000),
        ]),
    ]

    # 6. 8 Hóa đơn (HD00120..HD00127 -> hóa đơn kế tiếp là HD00128 khớp TC_POS_01)
    hoa_dons_raw = [
        ("HD00120", ts(6, 10, 15), "Trần Minh Anh", "Tiền mặt", 250000, "NV02", [
            ("SP001", 10), ("SP002", 5), ("SP006", 10), ("SP010", 5),
        ]),
        ("HD00121", ts(5, 11, 20), "Lê Quang Huy", "Chuyển khoản", None, "NV02", [
            ("SP003", 5), ("SP004", 6), ("SP009", 4),
        ]),
        ("HD00122", ts(4, 15, 40), "Phạm Thu Hà", "Tiền mặt", 850000, "NV04", [
            ("SP005", 1), ("SP001", 12), ("SP008", 4), ("SP014", 4),
        ]),
        ("HD00123", ts(3, 9, 50), "Nguyễn Đức Minh", "Chuyển khoản", None, "NV02", [
            ("SP002", 10), ("SP003", 4), ("SP007", 2), ("SP011", 4),
        ]),
        ("HD00124", ts(2, 16, 10), "Khách lẻ", "Tiền mặt", 320000, "NV04", [
            ("SP001", 15), ("SP012", 5), ("SP013", 3), ("SP015", 2),
        ]),
        ("HD00125", ts(1, 10, 30), "Chu Đức Thủy", "Tiền mặt", 350000, "NV04", [
            ("SP001", 10), ("SP002", 5), ("SP003", 2), ("SP007", 1), ("SP008", 2),
        ]),
        ("HD00126", ts(1, 15, 5), "Hoàng Gia Bảo", "Chuyển khoản", None, "NV02", [
            ("SP005", 1), ("SP009", 3), ("SP010", 4),
        ]),
        ("HD00127", ts(0, 9, 45), "Vũ Thảo Vy", "Tiền mặt", 500000, "NV02", [
            ("SP002", 10), ("SP003", 2), ("SP004", 4), ("SP008", 2), ("SP015", 1),
        ]),
    ]

    with get_connection() as conn:
        def run(sql: str, params: Tuple = ()):
            q = _adapt_sql(sql)
            if USE_POSTGRES:
                with conn.cursor() as cur:
                    cur.execute(q, params)
            else:
                conn.execute(q, params)

        for tbl in (
            "ChiTietHoaDon",
            "HoaDon",
            "ChiTietPhieuNhap",
            "PhieuNhap",
            "SanPham",
            "NhaCungCap",
            "NhanVien",
            "DanhMuc",
        ):
            run(f"DELETE FROM {tbl}")

        for row in danh_mucs:
            run("INSERT INTO DanhMuc (MaDM, TenDM, DanhMucCha) VALUES (%s, %s, %s)", row)

        for row in nhan_viens:
            run(
                "INSERT INTO NhanVien (MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai) VALUES (%s, %s, %s, %s, %s, %s)",
                row,
            )

        for row in nha_cung_caps:
            run(
                "INSERT INTO NhaCungCap (MaNCC, TenNCC, SoDienThoai, DiaChi) VALUES (%s, %s, %s, %s)",
                row,
            )

        for row in san_phams:
            run(
                "INSERT INTO SanPham (MaSP, TenSP, DonViTinh, SoLuongTon, GiaNhap, DonGia, MaDM, GhiChu) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                row,
            )

        for ma_pn, ngay_lap, ma_nv, ma_ncc, ghi_chu, items in phieu_nhaps_raw:
            tong_nhap = sum(sl * dg for _, sl, dg in items)
            run(
                "INSERT INTO PhieuNhap (MaPN, NgayLap, TongTienNhap, MaNV, MaNCC, GhiChu) "
                "VALUES (%s, %s, %s, %s, %s, %s)",
                (ma_pn, ngay_lap, tong_nhap, ma_nv, ma_ncc, ghi_chu),
            )
            for ma_sp, sl, dg in items:
                run(
                    "INSERT INTO ChiTietPhieuNhap (MaPN, MaSP, SoLuongNhap, DonGiaNhap, ThanhTien) "
                    "VALUES (%s, %s, %s, %s, %s)",
                    (ma_pn, ma_sp, sl, dg, sl * dg),
                )

        for ma_hd, ngay_lap, ten_kh, pttt, khach_dua, ma_nv, items in hoa_dons_raw:
            tong_tien = sum(sl * sp_map[ma_sp]["don_gia"] for ma_sp, sl in items)
            tien_dua = tong_tien if khach_dua is None else max(khach_dua, tong_tien)
            tien_thua = tien_dua - tong_tien
            run(
                "INSERT INTO HoaDon (MaHD, NgayLap, TongTien, TienKhachDua, TienThua, TenKhachHang, PhuongThucTT, MaNV) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (ma_hd, ngay_lap, tong_tien, tien_dua, tien_thua, ten_kh, pttt, ma_nv),
            )
            for ma_sp, sl in items:
                dg = sp_map[ma_sp]["don_gia"]
                gn = sp_map[ma_sp]["gia_nhap"]
                run(
                    "INSERT INTO ChiTietHoaDon (MaHD, MaSP, SoLuongBan, DonGiaBan, GiaNhapLucBan, ThanhTien) "
                    "VALUES (%s, %s, %s, %s, %s, %s)",
                    (ma_hd, ma_sp, sl, dg, gn, sl * dg),
                )


def seed_initial_data() -> None:
    """Tự động khởi tạo 8 bảng và đồng bộ dữ liệu mẫu chuẩn báo cáo khi CSDL trống hoặc đang ở bản seed thử nghiệm cũ."""
    init_schema()
    check = execute_one("SELECT COUNT(*) AS cnt FROM DanhMuc")
    if not check or int(check.get("cnt", 0)) == 0:
        reset_demo_data()
        return

    # Tự động chuẩn hóa 1 lần nếu CSDL đang lưu bản seed cũ trước khi đồng bộ báo cáo
    pn1 = execute_one("SELECT GhiChu FROM PhieuNhap WHERE MaPN = %s", ("PN00001",))
    if pn1 and pn1.get("ghichu") != "Nhập bổ sung đợt đầu tuần từ Tập đoàn Thiên Long":
        reset_demo_data()
