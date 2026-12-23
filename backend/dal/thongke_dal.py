from typing import Any, Dict, List
from backend.dal.database import date_only_sql, execute_one, execute_query, reset_demo_data


class ThongKeDAL:
    def reset_standard_demo_data(self) -> None:
        reset_demo_data()
    def get_overview(self, from_ts: str, to_ts: str) -> Dict[str, Any]:
        sales = execute_one(
            """
            SELECT COUNT(DISTINCT hd.MaHD) AS so_hoa_don,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS tong_sp_ban,
                   COALESCE(SUM(ct.ThanhTien), 0) AS tong_doanh_thu,
                   COALESCE(SUM((ct.DonGiaBan - ct.GiaNhapLucBan) * ct.SoLuongBan), 0) AS loi_nhuan_gop
            FROM HoaDon hd
            JOIN ChiTietHoaDon ct ON ct.MaHD = hd.MaHD
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            """,
            (from_ts, to_ts),
        ) or {}

        imports = execute_one(
            """
            SELECT COUNT(*) AS so_phieu_nhap,
                   COALESCE(SUM(TongTienNhap), 0) AS tong_tien_nhap
            FROM PhieuNhap
            WHERE NgayLap >= %s AND NgayLap <= %s
            """,
            (from_ts, to_ts),
        ) or {}

        stock = execute_one(
            """
            SELECT COUNT(*) AS tong_mat_hang,
                   SUM(CASE WHEN SoLuongTon > 0 AND SoLuongTon <= 10 THEN 1 ELSE 0 END) AS sap_het,
                   SUM(CASE WHEN SoLuongTon = 0 THEN 1 ELSE 0 END) AS het_hang,
                   COALESCE(SUM(SoLuongTon * GiaNhap), 0) AS gia_tri_ton
            FROM SanPham
            """
        ) or {}

        doanh_thu = float(sales.get("tong_doanh_thu") or 0)
        loi_nhuan = float(sales.get("loi_nhuan_gop") or 0)
        bien_ln = round((loi_nhuan / doanh_thu) * 100, 1) if doanh_thu > 0 else 0.0

        return {
            "so_hoa_don": int(sales.get("so_hoa_don") or 0),
            "tong_sp_ban": int(sales.get("tong_sp_ban") or 0),
            "tong_doanh_thu": doanh_thu,
            "loi_nhuan_gop": loi_nhuan,
            "bien_loi_nhuan": bien_ln,
            "so_phieu_nhap": int(imports.get("so_phieu_nhap") or 0),
            "tong_tien_nhap": float(imports.get("tong_tien_nhap") or 0),
            "tong_mat_hang": int(stock.get("tong_mat_hang") or 0),
            "sap_het": int(stock.get("sap_het") or 0),
            "het_hang": int(stock.get("het_hang") or 0),
            "gia_tri_ton": float(stock.get("gia_tri_ton") or 0),
        }

    def get_daily_revenue_profit(self, from_ts: str, to_ts: str) -> List[Dict[str, Any]]:
        day_expr = date_only_sql("hd.NgayLap")
        sql = f"""
            SELECT {day_expr} AS ngay,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu,
                   COALESCE(SUM((ct.DonGiaBan - ct.GiaNhapLucBan) * ct.SoLuongBan), 0) AS loi_nhuan
            FROM HoaDon hd
            JOIN ChiTietHoaDon ct ON ct.MaHD = hd.MaHD
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY {day_expr}
            ORDER BY ngay ASC
        """
        return execute_query(sql, (from_ts, to_ts))

    def get_category_share(self, from_ts: str, to_ts: str) -> List[Dict[str, Any]]:
        sql = """
            SELECT dm.MaDM, dm.TenDM,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS so_luong
            FROM HoaDon hd
            JOIN ChiTietHoaDon ct ON ct.MaHD = hd.MaHD
            JOIN SanPham sp ON sp.MaSP = ct.MaSP
            JOIN DanhMuc dm ON dm.MaDM = sp.MaDM
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY dm.MaDM, dm.TenDM
            ORDER BY doanh_thu DESC
        """
        return execute_query(sql, (from_ts, to_ts))

    def get_top_products(self, from_ts: str, to_ts: str, limit: int = 8) -> List[Dict[str, Any]]:
        sql = """
            SELECT sp.MaSP, sp.TenSP, sp.DonViTinh,
                   COALESCE(SUM(ct.SoLuongBan), 0) AS da_ban,
                   COALESCE(SUM(ct.ThanhTien), 0) AS doanh_thu
            FROM HoaDon hd
            JOIN ChiTietHoaDon ct ON ct.MaHD = hd.MaHD
            JOIN SanPham sp ON sp.MaSP = ct.MaSP
            WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
            GROUP BY sp.MaSP, sp.TenSP, sp.DonViTinh
            ORDER BY da_ban DESC, doanh_thu DESC
            LIMIT %s
        """
        return execute_query(sql, (from_ts, to_ts, limit))

    def get_inventory_movement(self, from_ts: str, to_ts: str) -> List[Dict[str, Any]]:
        """
        Đối soát Nhập – Xuất – Tồn chuẩn công thức:
        TonCuoi(to_ts) = TonHienTai - NhapSau(to_ts) + XuatSau(to_ts)
        TonDau(from_ts) = TonCuoi(to_ts) - NhapTrongKy + XuatTrongKy
        => TonDau + NhapKy - XuatKy == TonCuoi luôn đúng 100%.
        """
        products = execute_query(
            "SELECT MaSP, TenSP, DonViTinh, SoLuongTon FROM SanPham ORDER BY MaSP ASC"
        )
        nhap_in = {
            r["masp"]: int(r["sl"] or 0)
            for r in execute_query(
                """
                SELECT ct.MaSP, COALESCE(SUM(ct.SoLuongNhap), 0) AS sl
                FROM ChiTietPhieuNhap ct
                JOIN PhieuNhap pn ON pn.MaPN = ct.MaPN
                WHERE pn.NgayLap >= %s AND pn.NgayLap <= %s
                GROUP BY ct.MaSP
                """,
                (from_ts, to_ts),
            )
        }
        xuat_in = {
            r["masp"]: int(r["sl"] or 0)
            for r in execute_query(
                """
                SELECT ct.MaSP, COALESCE(SUM(ct.SoLuongBan), 0) AS sl
                FROM ChiTietHoaDon ct
                JOIN HoaDon hd ON hd.MaHD = ct.MaHD
                WHERE hd.NgayLap >= %s AND hd.NgayLap <= %s
                GROUP BY ct.MaSP
                """,
                (from_ts, to_ts),
            )
        }
        nhap_after = {
            r["masp"]: int(r["sl"] or 0)
            for r in execute_query(
                """
                SELECT ct.MaSP, COALESCE(SUM(ct.SoLuongNhap), 0) AS sl
                FROM ChiTietPhieuNhap ct
                JOIN PhieuNhap pn ON pn.MaPN = ct.MaPN
                WHERE pn.NgayLap > %s
                GROUP BY ct.MaSP
                """,
                (to_ts,),
            )
        }
        xuat_after = {
            r["masp"]: int(r["sl"] or 0)
            for r in execute_query(
                """
                SELECT ct.MaSP, COALESCE(SUM(ct.SoLuongBan), 0) AS sl
                FROM ChiTietHoaDon ct
                JOIN HoaDon hd ON hd.MaHD = ct.MaHD
                WHERE hd.NgayLap > %s
                GROUP BY ct.MaSP
                """,
                (to_ts,),
            )
        }

        result = []
        for sp in products:
            ma_sp = sp["masp"]
            ton_hien_tai = int(sp["soluongton"])
            nk = nhap_in.get(ma_sp, 0)
            xk = xuat_in.get(ma_sp, 0)
            ton_cuoi = ton_hien_tai - nhap_after.get(ma_sp, 0) + xuat_after.get(ma_sp, 0)
            ton_dau = ton_cuoi - nk + xk
            result.append({
                "masp": ma_sp,
                "tensp": sp["tensp"],
                "donvitinh": sp["donvitinh"],
                "ton_dau": ton_dau,
                "nhap_ky": nk,
                "xuat_ky": xk,
                "ton_cuoi": ton_cuoi,
            })
        return result
