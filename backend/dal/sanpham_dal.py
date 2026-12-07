from typing import Any, Dict, List, Optional
from backend.dal.database import execute_modify, execute_one, execute_query


class SanPhamDAL:
    def get_all(
        self,
        search: str = "",
        ma_dm: str = "",
        stock_status: str = "",
    ) -> List[Dict[str, Any]]:
        conditions = []
        params: List[Any] = []

        if search.strip():
            kw = f"%{search.strip()}%"
            conditions.append("(LOWER(sp.MaSP) LIKE LOWER(%s) OR LOWER(sp.TenSP) LIKE LOWER(%s))")
            params.extend([kw, kw])

        if ma_dm.strip():
            conditions.append("sp.MaDM = %s")
            params.append(ma_dm.strip())

        if stock_status == "in":
            conditions.append("sp.SoLuongTon > 10")
        elif stock_status == "low":
            conditions.append("sp.SoLuongTon > 0 AND sp.SoLuongTon <= 10")
        elif stock_status == "out":
            conditions.append("sp.SoLuongTon = 0")

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        sql = f"""
            SELECT sp.MaSP, sp.TenSP, sp.DonViTinh, sp.SoLuongTon,
                   sp.GiaNhap, sp.DonGia, sp.MaDM, sp.GhiChu,
                   dm.TenDM
            FROM SanPham sp
            LEFT JOIN DanhMuc dm ON dm.MaDM = sp.MaDM
            {where_clause}
            ORDER BY sp.MaSP ASC
        """
        return execute_query(sql, tuple(params))

    def get_by_id(self, ma_sp: str) -> Optional[Dict[str, Any]]:
        sql = """
            SELECT sp.MaSP, sp.TenSP, sp.DonViTinh, sp.SoLuongTon,
                   sp.GiaNhap, sp.DonGia, sp.MaDM, sp.GhiChu,
                   dm.TenDM
            FROM SanPham sp
            LEFT JOIN DanhMuc dm ON dm.MaDM = sp.MaDM
            WHERE sp.MaSP = %s
        """
        return execute_one(sql, (ma_sp,))

    def create(
        self,
        ma_sp: str,
        ten_sp: str,
        don_vi_tinh: str,
        so_luong_ton: int,
        gia_nhap: float,
        don_gia: float,
        ma_dm: str,
        ghi_chu: str = "",
    ) -> None:
        execute_modify(
            "INSERT INTO SanPham (MaSP, TenSP, DonViTinh, SoLuongTon, GiaNhap, DonGia, MaDM, GhiChu) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (ma_sp, ten_sp, don_vi_tinh, so_luong_ton, gia_nhap, don_gia, ma_dm, ghi_chu),
        )

    def update(
        self,
        ma_sp: str,
        ten_sp: str,
        don_vi_tinh: str,
        so_luong_ton: int,
        gia_nhap: float,
        don_gia: float,
        ma_dm: str,
        ghi_chu: str = "",
    ) -> None:
        execute_modify(
            "UPDATE SanPham SET TenSP = %s, DonViTinh = %s, SoLuongTon = %s, "
            "GiaNhap = %s, DonGia = %s, MaDM = %s, GhiChu = %s WHERE MaSP = %s",
            (ten_sp, don_vi_tinh, so_luong_ton, gia_nhap, don_gia, ma_dm, ghi_chu, ma_sp),
        )

    def has_transactions(self, ma_sp: str) -> bool:
        r1 = execute_one("SELECT COUNT(*) AS cnt FROM ChiTietHoaDon WHERE MaSP = %s", (ma_sp,))
        r2 = execute_one("SELECT COUNT(*) AS cnt FROM ChiTietPhieuNhap WHERE MaSP = %s", (ma_sp,))
        c1 = int(r1["cnt"]) if r1 else 0
        c2 = int(r2["cnt"]) if r2 else 0
        return (c1 + c2) > 0

    def delete(self, ma_sp: str) -> None:
        execute_modify("DELETE FROM SanPham WHERE MaSP = %s", (ma_sp,))
