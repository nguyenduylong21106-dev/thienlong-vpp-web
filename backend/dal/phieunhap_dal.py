import re
from datetime import datetime
from typing import Any, Dict, List, Optional

from backend.dal.database import (
    USE_POSTGRES,
    _adapt_sql,
    _normalize_row,
    execute_one,
    execute_query,
    get_connection,
)

if USE_POSTGRES:
    from psycopg2.extras import RealDictCursor


class PhieuNhapDAL:
    def generate_next_id(self) -> str:
        rows = execute_query("SELECT MaPN FROM PhieuNhap")
        max_num = 0
        for r in rows:
            m = re.search(r"(\d+)$", str(r.get("mapn", "")))
            if m:
                max_num = max(max_num, int(m.group(1)))
        return f"PN{max_num + 1:05d}"

    def get_all(self, search: str = "") -> List[Dict[str, Any]]:
        params = ()
        where = ""
        if search.strip():
            kw = f"%{search.strip()}%"
            where = (
                "WHERE LOWER(pn.MaPN) LIKE LOWER(%s) "
                "OR LOWER(ncc.TenNCC) LIKE LOWER(%s) "
                "OR LOWER(nv.TenNV) LIKE LOWER(%s)"
            )
            params = (kw, kw, kw)

        sql = f"""
            SELECT pn.MaPN, pn.NgayLap, pn.TongTienNhap, pn.MaNV, pn.MaNCC, pn.GhiChu,
                   ncc.TenNCC, nv.TenNV,
                   COALESCE(SUM(ct.SoLuongNhap), 0) AS tong_sl
            FROM PhieuNhap pn
            LEFT JOIN NhaCungCap ncc ON ncc.MaNCC = pn.MaNCC
            LEFT JOIN NhanVien nv ON nv.MaNV = pn.MaNV
            LEFT JOIN ChiTietPhieuNhap ct ON ct.MaPN = pn.MaPN
            {where}
            GROUP BY pn.MaPN, pn.NgayLap, pn.TongTienNhap, pn.MaNV, pn.MaNCC, pn.GhiChu, ncc.TenNCC, nv.TenNV
            ORDER BY pn.NgayLap DESC, pn.MaPN DESC
        """
        return execute_query(sql, params)

    def get_detail(self, ma_pn: str) -> Optional[Dict[str, Any]]:
        header = execute_one(
            """
            SELECT pn.MaPN, pn.NgayLap, pn.TongTienNhap, pn.MaNV, pn.MaNCC, pn.GhiChu,
                   ncc.TenNCC, ncc.SoDienThoai, ncc.DiaChi, nv.TenNV
            FROM PhieuNhap pn
            LEFT JOIN NhaCungCap ncc ON ncc.MaNCC = pn.MaNCC
            LEFT JOIN NhanVien nv ON nv.MaNV = pn.MaNV
            WHERE pn.MaPN = %s
            """,
            (ma_pn,),
        )
        if not header:
            return None

        items = execute_query(
            """
            SELECT ct.MaPN, ct.MaSP, sp.TenSP, sp.DonViTinh,
                   ct.SoLuongNhap, ct.DonGiaNhap, ct.ThanhTien
            FROM ChiTietPhieuNhap ct
            LEFT JOIN SanPham sp ON sp.MaSP = ct.MaSP
            WHERE ct.MaPN = %s
            ORDER BY ct.MaSP ASC
            """,
            (ma_pn,),
        )
        header["items"] = items
        return header

    def create_import_transaction(
        self,
        ma_pn: str,
        ma_nv: str,
        ma_ncc: str,
        ghi_chu: str,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Giao dịch nguyên tử (ACID): Lưu PhieuNhap, ChiTietPhieuNhap và cộng dồn tồn kho."""
        ngay_lap = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        with get_connection() as conn:
            def fetch_all(sql: str, params=()):
                q = _adapt_sql(sql)
                if USE_POSTGRES:
                    with conn.cursor(cursor_factory=RealDictCursor) as cur:
                        cur.execute(q, params)
                        return [_normalize_row(r) for r in cur.fetchall()]
                else:
                    cur = conn.execute(q, params)
                    return [_normalize_row(r) for r in cur.fetchall()]

            def fetch_one(sql: str, params):
                q = _adapt_sql(sql)
                if USE_POSTGRES:
                    with conn.cursor(cursor_factory=RealDictCursor) as cur:
                        cur.execute(q, params)
                        row = cur.fetchone()
                        return _normalize_row(row) if row else None
                else:
                    cur = conn.execute(q, params)
                    row = cur.fetchone()
                    return _normalize_row(row) if row else None

            def run(sql: str, params):
                q = _adapt_sql(sql)
                if USE_POSTGRES:
                    with conn.cursor() as cur:
                        cur.execute(q, params)
                else:
                    conn.execute(q, params)

            if not ma_pn or fetch_one("SELECT MaPN FROM PhieuNhap WHERE MaPN = %s", (ma_pn,)):
                max_num = 0
                for r in fetch_all("SELECT MaPN FROM PhieuNhap"):
                    m = re.search(r"(\d+)$", str(r.get("mapn", "")))
                    if m:
                        max_num = max(max_num, int(m.group(1)))
                ma_pn = f"PN{max_num + 1:05d}"

            ncc = fetch_one("SELECT MaNCC FROM NhaCungCap WHERE MaNCC = %s", (ma_ncc,))
            if not ncc:
                raise ValueError(f"Nhà cung cấp '{ma_ncc}' không tồn tại trong hệ thống.")

            tong_tien_nhap = 0.0
            validated_items = []
            for item in items:
                ma_sp = item["ma_sp"]
                sl = int(item["so_luong_nhap"])
                dg = float(item["don_gia_nhap"])
                lock_sp_sql = (
                    "SELECT MaSP, TenSP FROM SanPham WHERE MaSP = %s FOR UPDATE"
                    if USE_POSTGRES
                    else "SELECT MaSP, TenSP FROM SanPham WHERE MaSP = %s"
                )
                sp = fetch_one(lock_sp_sql, (ma_sp,))
                if not sp:
                    raise ValueError(
                        f"Sản phẩm '{ma_sp}' chưa có trong danh mục. Vui lòng đề nghị Quản lý bổ sung trước."
                    )
                thanh_tien = sl * dg
                tong_tien_nhap += thanh_tien
                validated_items.append((ma_sp, sl, dg, thanh_tien))

            run(
                "INSERT INTO PhieuNhap (MaPN, NgayLap, TongTienNhap, MaNV, MaNCC, GhiChu) "
                "VALUES (%s, %s, %s, %s, %s, %s)",
                (ma_pn, ngay_lap, tong_tien_nhap, ma_nv, ma_ncc, ghi_chu),
            )

            for ma_sp, sl, dg, thanh_tien in validated_items:
                run(
                    "INSERT INTO ChiTietPhieuNhap (MaPN, MaSP, SoLuongNhap, DonGiaNhap, ThanhTien) "
                    "VALUES (%s, %s, %s, %s, %s)",
                    (ma_pn, ma_sp, sl, dg, thanh_tien),
                )
                run(
                    "UPDATE SanPham SET SoLuongTon = SoLuongTon + %s, GiaNhap = %s WHERE MaSP = %s",
                    (sl, dg, ma_sp),
                )

        detail = self.get_detail(ma_pn)
        return detail or {"mapn": ma_pn}
