from typing import Any, Dict, List
from backend.dal.database import execute_one, execute_query


class ThongKeDAL:
    def get_summary(self, from_date: str, to_date: str) -> Dict[str, Any]:
        start_ts = f"{from_date} 00:00:00"
        end_ts = f"{to_date} 23:59:59"

        rev_row = execute_one(
            """
            SELECT COALESCE(SUM(TongTien), 0) AS doanh_thu,
                   COUNT(*) AS so_hoa_don
            FROM HoaDon
            WHERE NgayLap >= %s AND NgayLap <= %s
            """,
            (start_ts, end_ts),
        )
        profit_row = execute_one(
            """
            SELECT COALESCE(SUM((ct.DonGiaBan - ct.GiaNhapLucBan) * ct.SoLuongBan), 0) AS loi_nhuan,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS tong_sp_ban
            FROM ChiTietHoaDon ct
            JOIN HoaDon hd ON ct.MaHD = hd.MaHD
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            """,
            (start_ts, end_ts),
        )
        imp_row = execute_one(
            """
            SELECT COALESCE(SUM(TongTienNhap), 0) AS tong_tien_nhap,
                   COUNT(*) AS so_phieu_nhap
            FROM PhieuNhap
            WHERE NgayLap >= %s AND NgayLap <= %s
            """,
            (start_ts, end_ts),
        )
        inv_row = execute_one(
            """
            SELECT COUNT(*) AS tong_mat_hang,
                   COALESCE(SUM(SoLuongTon), 0) AS tong_ton_kho,
                   COALESCE(SUM(SoLuongTon * GiaNhap), 0) AS gia_tri_ton_kho,
                   SUM(CASE WHEN SoLuongTon > 0 AND SoLuongTon <= 10 THEN 1 ELSE 0 END) AS sap_het_hang,
                   SUM(CASE WHEN SoLuongTon = 0 THEN 1 ELSE 0 END) AS het_hang
            FROM SanPham
            """
        )
        return {
            "doanh_thu": float(rev_row["doanh_thu"] or 0) if rev_row else 0.0,
            "so_hoa_don": int(rev_row["so_hoa_don"] or 0) if rev_row else 0,
            "loi_nhuan": float(profit_row["loi_nhuan"] or 0) if profit_row else 0.0,
            "tong_sp_ban": int(profit_row["tong_sp_ban"] or 0) if profit_row else 0,
            "tong_tien_nhap": float(imp_row["tong_tien_nhap"] or 0) if imp_row else 0.0,
            "so_phieu_nhap": int(imp_row["so_phieu_nhap"] or 0) if imp_row else 0,
            "tong_mat_hang": int(inv_row["tong_mat_hang"] or 0) if inv_row else 0,
            "tong_ton_kho": int(inv_row["tong_ton_kho"] or 0) if inv_row else 0,
            "gia_tri_ton_kho": float(inv_row["gia_tri_ton_kho"] or 0) if inv_row else 0.0,
            "sap_het_hang": int(inv_row["sap_het_hang"] or 0) if inv_row else 0,
            "het_hang": int(inv_row["het_hang"] or 0) if inv_row else 0,
        }

    def get_daily_revenue(self, from_date: str, to_date: str) -> List[Dict[str, Any]]:
        start_ts = f"{from_date} 00:00:00"
        end_ts = f"{to_date} 23:59:59"
        rows = execute_query(
            """
            SELECT SUBSTR(CAST(hd.NgayLap AS VARCHAR(30)), 1, 10) AS ngay,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu,
                   COALESCE(SUM((ct.DonGiaBan - ct.GiaNhapLucBan) * ct.SoLuongBan), 0) AS loi_nhuan,
                   COUNT(DISTINCT hd.MaHD) AS so_hoa_don
            FROM HoaDon hd
            JOIN ChiTietHoaDon ct ON hd.MaHD = ct.MaHD
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY SUBSTR(CAST(hd.NgayLap AS VARCHAR(30)), 1, 10)
            ORDER BY ngay ASC
            """,
            (start_ts, end_ts),
        )
        return rows

    def get_top_products(self, from_date: str, to_date: str, limit: int = 8) -> List[Dict[str, Any]]:
        start_ts = f"{from_date} 00:00:00"
        end_ts = f"{to_date} 23:59:59"
        return execute_query(
            """
            SELECT sp.MaSP, sp.TenSP, sp.DonViTinh,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS so_luong_ban,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu,
                   COALESCE(SUM((ct.DonGiaBan - ct.GiaNhapLucBan) * ct.SoLuongBan), 0) AS loi_nhuan
            FROM ChiTietHoaDon ct
            JOIN HoaDon hd ON ct.MaHD = hd.MaHD
            JOIN SanPham sp ON ct.MaSP = sp.MaSP
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY sp.MaSP, sp.TenSP, sp.DonViTinh
            ORDER BY so_luong_ban DESC, doanh_thu DESC
            LIMIT %s
            """,
            (start_ts, end_ts, limit),
        )

    def get_category_revenue(self, from_date: str, to_date: str) -> List[Dict[str, Any]]:
        start_ts = f"{from_date} 00:00:00"
        end_ts = f"{to_date} 23:59:59"
        return execute_query(
            """
            SELECT dm.TenDM,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS so_luong
            FROM ChiTietHoaDon ct
            JOIN HoaDon hd ON ct.MaHD = hd.MaHD
            JOIN SanPham sp ON ct.MaSP = sp.MaSP
            JOIN DanhMuc dm ON sp.MaDM = dm.MaDM
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY dm.TenDM
            ORDER BY doanh_thu DESC
            """,
            (start_ts, end_ts),
        )

    def get_inventory_movement(self, from_date: str, to_date: str) -> List[Dict[str, Any]]:
        start_ts = f"{from_date} 00:00:00"
        end_ts = f"{to_date} 23:59:59"
        rows = execute_query(
            """
            SELECT sp.MaSP, sp.TenSP, dm.TenDM, sp.DonViTinh, sp.GiaNhap, sp.DonGia, sp.SoLuongTon,
                   COALESCE((
                       SELECT SUM(ctpn.SoLuongNhap)
                       FROM ChiTietPhieuNhap ctpn
                       JOIN PhieuNhap pn ON ctpn.MaPN = pn.MaPN
                       WHERE ctpn.MaSP = sp.MaSP AND pn.NgayLap >= %s AND pn.NgayLap <= %s
                   ), 0) AS tong_nhap,
                   COALESCE((
                       SELECT SUM(cthd.SoLuongBan)
                       FROM ChiTietHoaDon cthd
                       JOIN HoaDon hd ON cthd.MaHD = hd.MaHD
                       WHERE cthd.MaSP = sp.MaSP AND hd.NgayLap >= %s AND hd.NgayLap <= %s
                   ), 0) AS tong_xuat,
                   COALESCE((
                       SELECT SUM(ctpn.SoLuongNhap)
                       FROM ChiTietPhieuNhap ctpn
                       JOIN PhieuNhap pn ON ctpn.MaPN = pn.MaPN
                       WHERE ctpn.MaSP = sp.MaSP AND pn.NgayLap > %s
                   ), 0) AS nhap_sau_ky,
                   COALESCE((
                       SELECT SUM(cthd.SoLuongBan)
                       FROM ChiTietHoaDon cthd
                       JOIN HoaDon hd ON cthd.MaHD = hd.MaHD
                       WHERE cthd.MaSP = sp.MaSP AND hd.NgayLap > %s
                   ), 0) AS xuat_sau_ky
            FROM SanPham sp
            LEFT JOIN DanhMuc dm ON sp.MaDM = dm.MaDM
            ORDER BY sp.SoLuongTon ASC, sp.MaSP ASC
            """,
            (start_ts, end_ts, start_ts, end_ts, end_ts, end_ts),
        )
        for r in rows:
            ton_hien_tai = int(r["soluongton"] or 0)
            nhap_ky = int(r["tong_nhap"] or 0)
            xuat_ky = int(r["tong_xuat"] or 0)
            nhap_sau = int(r.pop("nhap_sau_ky", 0) or 0)
            xuat_sau = int(r.pop("xuat_sau_ky", 0) or 0)
            ton_cuoi_ky = ton_hien_tai - nhap_sau + xuat_sau
            r["ton_dau_ky"] = ton_cuoi_ky - nhap_ky + xuat_ky
            r["ton_cuoi_ky"] = ton_cuoi_ky
        return rows
