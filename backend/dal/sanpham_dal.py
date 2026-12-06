from typing import Any, Dict, List, Optional
from backend.dal.database import execute_non_query, execute_one, execute_query


class SanPhamDAL:
    def get_all(self, search: str = "", ma_dm: str = "", stock_status: str = "") -> List[Dict[str, Any]]:
        sql = """
        SELECT sp.MaSP, sp.TenSP, sp.DonViTinh, sp.SoLuongTon, sp.GiaNhap, sp.DonGia, sp.MaDM, sp.GhiChu,
               dm.TenDM
        FROM SanPham sp
        LEFT JOIN DanhMuc dm ON sp.MaDM = dm.MaDM
        WHERE 1=1
        """
        params: List[Any] = []
        if search:
            sql += " AND (LOWER(sp.MaSP) LIKE %s OR LOWER(sp.TenSP) LIKE %s)"
            kw = f"%{search.strip().lower()}%"
            params.extend([kw, kw])
        if ma_dm:
            sql += " AND sp.MaDM = %s"
            params.append(ma_dm)
        if stock_status == "out":
            sql += " AND sp.SoLuongTon = 0"
        elif stock_status == "low":
            sql += " AND sp.SoLuongTon > 0 AND sp.SoLuongTon <= 10"
        elif stock_status == "in":
            sql += " AND sp.SoLuongTon > 10"
        sql += " ORDER BY sp.MaSP ASC"
        return execute_query(sql, tuple(params))

    def get_by_id(self, ma_sp: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            """
            SELECT sp.MaSP, sp.TenSP, sp.DonViTinh, sp.SoLuongTon, sp.GiaNhap, sp.DonGia, sp.MaDM, sp.GhiChu, dm.TenDM
            FROM SanPham sp
            LEFT JOIN DanhMuc dm ON sp.MaDM = dm.MaDM
            WHERE sp.MaSP = %s
            """,
            (ma_sp,),
        )

    def create(self, data: Dict[str, Any]) -> None:
        execute_non_query(
            """
            INSERT INTO SanPham (MaSP, TenSP, DonViTinh, SoLuongTon, GiaNhap, DonGia, MaDM, GhiChu)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                data["ma_sp"],
                data["ten_sp"],
                data["don_vi_tinh"],
                data["so_luong_ton"],
                data["gia_nhap"],
                data["don_gia"],
                data["ma_dm"],
                data.get("ghi_chu", ""),
            ),
        )

    def update(self, ma_sp: str, data: Dict[str, Any]) -> int:
        return execute_non_query(
            """
            UPDATE SanPham
            SET TenSP = %s, DonViTinh = %s, SoLuongTon = %s, GiaNhap = %s, DonGia = %s, MaDM = %s, GhiChu = %s
            WHERE MaSP = %s
            """,
            (
                data["ten_sp"],
                data["don_vi_tinh"],
                data["so_luong_ton"],
                data["gia_nhap"],
                data["don_gia"],
                data["ma_dm"],
                data.get("ghi_chu", ""),
                ma_sp,
            ),
        )

    def delete(self, ma_sp: str) -> int:
        return execute_non_query("DELETE FROM SanPham WHERE MaSP = %s", (ma_sp,))

    def has_transactions(self, ma_sp: str) -> bool:
        r1 = execute_one("SELECT COUNT(*) AS cnt FROM ChiTietHoaDon WHERE MaSP = %s", (ma_sp,))
        r2 = execute_one("SELECT COUNT(*) AS cnt FROM ChiTietPhieuNhap WHERE MaSP = %s", (ma_sp,))
        return (int(r1["cnt"]) if r1 else 0) > 0 or (int(r2["cnt"]) if r2 else 0) > 0
