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


class HoaDonDAL:
    def generate_next_id(self) -> str:
        rows = execute_query("SELECT MaHD FROM HoaDon")
        max_num = 0
        for r in rows:
            m = re.search(r"(\d+)$", str(r.get("mahd", "")))
            if m:
                max_num = max(max_num, int(m.group(1)))
        return f"HD{max_num + 1:05d}"

    def get_all(
        self,
        search: str = "",
        from_date: str = "",
        to_date: str = "",
    ) -> List[Dict[str, Any]]:
        conditions = []
        params: List[Any] = []

        if search.strip():
            kw = f"%{search.strip()}%"
            conditions.append(
                "(LOWER(hd.MaHD) LIKE LOWER(%s) "
                "OR LOWER(hd.TenKhachHang) LIKE LOWER(%s) "
                "OR LOWER(nv.TenNV) LIKE LOWER(%s))"
            )
            params.extend([kw, kw, kw])

        if from_date.strip():
            conditions.append("hd.NgayLap >= %s")
            params.append(f"{from_date.strip()} 00:00:00")

        if to_date.strip():
            conditions.append("hd.NgayLap <= %s")
            params.append(f"{to_date.strip()} 23:59:59")

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        sql = f"""
            SELECT hd.MaHD, hd.NgayLap, hd.TongTien, hd.TienKhachDua, hd.TienThua,
                   hd.TenKhachHang, hd.PhuongThucTT, hd.MaNV, nv.TenNV,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS tong_sl
            FROM HoaDon hd
            LEFT JOIN NhanVien nv ON nv.MaNV = hd.MaNV
            LEFT JOIN ChiTietHoaDon ct ON ct.MaHD = hd.MaHD
            {where_clause}
            GROUP BY hd.MaHD, hd.NgayLap, hd.TongTien, hd.TienKhachDua, hd.TienThua,
                     hd.TenKhachHang, hd.PhuongThucTT, hd.MaNV, nv.TenNV
            ORDER BY hd.NgayLap DESC, hd.MaHD DESC
        """
        return execute_query(sql, tuple(params))

    def get_detail(self, ma_hd: str) -> Optional[Dict[str, Any]]:
        header = execute_one(
            """
            SELECT hd.MaHD, hd.NgayLap, hd.TongTien, hd.TienKhachDua, hd.TienThua,
                   hd.TenKhachHang, hd.PhuongThucTT, hd.MaNV, nv.TenNV
            FROM HoaDon hd
            LEFT JOIN NhanVien nv ON nv.MaNV = hd.MaNV
            WHERE hd.MaHD = %s
            """,
            (ma_hd,),
        )
        if not header:
            return None

        items = execute_query(
            """
            SELECT ct.MaHD, ct.MaSP, sp.TenSP, sp.DonViTinh,
                   ct.SoLuongBan, ct.DonGiaBan, ct.GiaNhapLucBan, ct.ThanhTien
            FROM ChiTietHoaDon ct
            LEFT JOIN SanPham sp ON sp.MaSP = ct.MaSP
            WHERE ct.MaHD = %s
            ORDER BY ct.MaSP ASC
            """,
            (ma_hd,),
        )
        header["items"] = items
        return header

    def create_invoice_transaction(
        self,
        ma_hd: str,
        ma_nv: str,
        ten_khach_hang: str,
        phuong_thuc_tt: str,
        tien_khach_dua: float,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Giao dịch nguyên tử (ACID): Kiểm tra tồn kho, lưu HoaDon, ChiTietHoaDon và trừ tồn kho."""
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

            if not ma_hd or fetch_one("SELECT MaHD FROM HoaDon WHERE MaHD = %s", (ma_hd,)):
                max_num = 0
                for r in fetch_all("SELECT MaHD FROM HoaDon"):
                    m = re.search(r"(\d+)$", str(r.get("mahd", "")))
                    if m:
                        max_num = max(max_num, int(m.group(1)))
                ma_hd = f"HD{max_num + 1:05d}"

            tong_tien = 0.0
            prepared = []
            for item in items:
                ma_sp = item["ma_sp"]
                sl = int(item["so_luong_ban"])
                lock_sql = (
                    "SELECT MaSP, TenSP, SoLuongTon, GiaNhap, DonGia FROM SanPham WHERE MaSP = %s FOR UPDATE"
                    if USE_POSTGRES
                    else "SELECT MaSP, TenSP, SoLuongTon, GiaNhap, DonGia FROM SanPham WHERE MaSP = %s"
                )
                sp = fetch_one(lock_sql, (ma_sp,))
                if not sp:
                    raise ValueError(f"Sản phẩm '{ma_sp}' không tồn tại trong hệ thống.")
                ton = int(sp["soluongton"])
                if ton <= 0:
                    raise ValueError(f"Sản phẩm '{sp['tensp']}' hiện đã hết hàng.")
                if sl > ton:
                    raise ValueError(
                        f"Vượt quá tồn kho! Sản phẩm '{sp['tensp']}' chỉ còn {ton} trong kho."
                    )
                don_gia = float(sp["dongia"])
                gia_nhap = float(sp["gianhap"])
                thanh_tien = sl * don_gia
                tong_tien += thanh_tien
                prepared.append((ma_sp, sl, don_gia, gia_nhap, thanh_tien))

            if phuong_thuc_tt == "Chuyển khoản":
                tien_dua_thuc = tong_tien
                tien_thua = 0.0
            else:
                tien_dua_thuc = float(tien_khach_dua)
                if tien_dua_thuc < tong_tien:
                    thieu = int(round(tong_tien - tien_dua_thuc))
                    raise ValueError(f"Chưa đủ tiền thanh toán! Còn thiếu {thieu:,} đ.")
                tien_thua = tien_dua_thuc - tong_tien

            run(
                "INSERT INTO HoaDon (MaHD, NgayLap, TongTien, TienKhachDua, TienThua, TenKhachHang, PhuongThucTT, MaNV) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (ma_hd, ngay_lap, tong_tien, tien_dua_thuc, tien_thua, ten_khach_hang, phuong_thuc_tt, ma_nv),
            )

            for ma_sp, sl, don_gia, gia_nhap, thanh_tien in prepared:
                run(
                    "INSERT INTO ChiTietHoaDon (MaHD, MaSP, SoLuongBan, DonGiaBan, GiaNhapLucBan, ThanhTien) "
                    "VALUES (%s, %s, %s, %s, %s, %s)",
                    (ma_hd, ma_sp, sl, don_gia, gia_nhap, thanh_tien),
                )
                run(
                    "UPDATE SanPham SET SoLuongTon = SoLuongTon - %s WHERE MaSP = %s",
                    (sl, ma_sp),
                )

        detail = self.get_detail(ma_hd)
        return detail or {"mahd": ma_hd}
