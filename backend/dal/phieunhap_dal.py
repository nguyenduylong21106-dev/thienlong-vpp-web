from datetime import datetime
from typing import Any, Dict, List, Optional
from backend.dal.database import USE_POSTGRES, _adapt_sql, _normalize_row, execute_one, execute_query, get_connection

if USE_POSTGRES:
    from psycopg2.extras import RealDictCursor


class PhieuNhapDAL:
    def generate_next_id(self) -> str:
        row = execute_one("SELECT MaPN FROM PhieuNhap ORDER BY MaPN DESC LIMIT 1")
        if not row:
            return "PN00001"
        last = row["mapn"]
        try:
            num = int("".join(ch for ch in last if ch.isdigit())) + 1
            return f"PN{num:05d}"
        except Exception:
            return f"PN{int(datetime.now().timestamp())}"

    def create_import_transaction(
        self,
        ma_pn: str,
        ma_nv: str,
        ma_ncc: str,
        ghi_chu: str,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        ngay_lap = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        tong_tien = sum(item["so_luong_nhap"] * item["don_gia_nhap"] for item in items)

        with get_connection() as conn:
            cur = conn.cursor(cursor_factory=RealDictCursor) if USE_POSTGRES else conn.cursor()
            try:
                cur.execute(
                    _adapt_sql(
                        "INSERT INTO PhieuNhap (MaPN, NgayLap, TongTienNhap, MaNV, MaNCC, GhiChu) VALUES (%s, %s, %s, %s, %s, %s)"
                    ),
                    (ma_pn, ngay_lap, tong_tien, ma_nv, ma_ncc, ghi_chu),
                )
                for item in items:
                    thanh_tien = item["so_luong_nhap"] * item["don_gia_nhap"]
                    cur.execute(
                        _adapt_sql(
                            "INSERT INTO ChiTietPhieuNhap (MaPN, MaSP, SoLuongNhap, DonGiaNhap, ThanhTien) VALUES (%s, %s, %s, %s, %s)"
                        ),
                        (ma_pn, item["ma_sp"], item["so_luong_nhap"], item["don_gia_nhap"], thanh_tien),
                    )
                    cur.execute(
                        _adapt_sql(
                            "UPDATE SanPham SET SoLuongTon = SoLuongTon + %s, GiaNhap = %s WHERE MaSP = %s"
                        ),
                        (item["so_luong_nhap"], item["don_gia_nhap"], item["ma_sp"]),
                    )
            finally:
                cur.close()

        return self.get_by_id(ma_pn)  # type: ignore

    def get_all(self, search: str = "") -> List[Dict[str, Any]]:
        sql = """
        SELECT pn.MaPN, pn.NgayLap, pn.TongTienNhap, pn.MaNV, pn.MaNCC, pn.GhiChu,
               nv.TenNV, ncc.TenNCC,
               (SELECT COUNT(*) FROM ChiTietPhieuNhap ct WHERE ct.MaPN = pn.MaPN) AS SoMatHang,
               (SELECT COALESCE(SUM(ct.SoLuongNhap), 0) FROM ChiTietPhieuNhap ct WHERE ct.MaPN = pn.MaPN) AS TongSoLuong
        FROM PhieuNhap pn
        LEFT JOIN NhanVien nv ON pn.MaNV = nv.MaNV
        LEFT JOIN NhaCungCap ncc ON pn.MaNCC = ncc.MaNCC
        WHERE 1=1
        """
        params: List[Any] = []
        if search:
            sql += " AND (LOWER(pn.MaPN) LIKE %s OR LOWER(ncc.TenNCC) LIKE %s OR LOWER(nv.TenNV) LIKE %s)"
            kw = f"%{search.strip().lower()}%"
            params.extend([kw, kw, kw])
        sql += " ORDER BY pn.NgayLap DESC, pn.MaPN DESC"
        return execute_query(sql, tuple(params))

    def get_by_id(self, ma_pn: str) -> Optional[Dict[str, Any]]:
        header = execute_one(
            """
            SELECT pn.MaPN, pn.NgayLap, pn.TongTienNhap, pn.MaNV, pn.MaNCC, pn.GhiChu,
                   nv.TenNV, ncc.TenNCC, ncc.SoDienThoai AS SdtNCC, ncc.DiaChi AS DiaChiNCC
            FROM PhieuNhap pn
            LEFT JOIN NhanVien nv ON pn.MaNV = nv.MaNV
            LEFT JOIN NhaCungCap ncc ON pn.MaNCC = ncc.MaNCC
            WHERE pn.MaPN = %s
            """,
            (ma_pn,),
        )
        if not header:
            return None
        details = execute_query(
            """
            SELECT ct.MaSP, sp.TenSP, sp.DonViTinh, ct.SoLuongNhap, ct.DonGiaNhap, ct.ThanhTien
            FROM ChiTietPhieuNhap ct
            LEFT JOIN SanPham sp ON ct.MaSP = sp.MaSP
            WHERE ct.MaPN = %s
            ORDER BY ct.MaSP ASC
            """,
            (ma_pn,),
        )
        header["chi_tiet"] = details
        return header
