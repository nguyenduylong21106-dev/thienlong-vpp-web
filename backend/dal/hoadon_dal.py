from datetime import datetime
from typing import Any, Dict, List, Optional
from backend.dal.database import USE_POSTGRES, _adapt_sql, _normalize_row, execute_one, execute_query, get_connection

if USE_POSTGRES:
    from psycopg2.extras import RealDictCursor


class HoaDonDAL:
    def generate_next_id(self) -> str:
        row = execute_one("SELECT MaHD FROM HoaDon ORDER BY MaHD DESC LIMIT 1")
        if not row:
            return "HD00001"
        last = row["mahd"]
        try:
            num = int("".join(ch for ch in last if ch.isdigit())) + 1
            return f"HD{num:05d}"
        except Exception:
            return f"HD{int(datetime.now().timestamp())}"

    def create_invoice_transaction(
        self,
        ma_hd: str,
        ma_nv: str,
        ten_khach_hang: str,
        phuong_thuc_tt: str,
        tien_khach_dua: float,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        ngay_lap = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        with get_connection() as conn:
            cur = conn.cursor(cursor_factory=RealDictCursor) if USE_POSTGRES else conn.cursor()
            try:
                resolved_items = []
                tong_tien = 0.0

                for item in items:
                    ma_sp = item["ma_sp"]
                    sl_ban = int(item["so_luong_ban"])
                    cur.execute(
                        _adapt_sql("SELECT MaSP, TenSP, SoLuongTon, GiaNhap, DonGia FROM SanPham WHERE MaSP = %s"),
                        (ma_sp,),
                    )
                    sp_row = cur.fetchone()
                    if not sp_row:
                        raise ValueError(f"Không tìm thấy sản phẩm có mã '{ma_sp}'.")
                    sp = _normalize_row(sp_row)
                    ton_hien_tai = int(sp["soluongton"])
                    if sl_ban > ton_hien_tai:
                        raise ValueError(
                            f"Sản phẩm '{sp['tensp']}' chỉ còn {ton_hien_tai} trong kho, không đủ bán {sl_ban}!"
                        )
                    don_gia_ban = float(sp["dongia"])
                    gia_nhap = float(sp["gianhap"])
                    thanh_tien = sl_ban * don_gia_ban
                    tong_tien += thanh_tien
                    resolved_items.append({
                        "ma_sp": ma_sp,
                        "so_luong_ban": sl_ban,
                        "don_gia_ban": don_gia_ban,
                        "gia_nhap": gia_nhap,
                        "thanh_tien": thanh_tien,
                    })

                if phuong_thuc_tt == "Chuyển khoản":
                    tien_khach_dua = tong_tien
                if tien_khach_dua < tong_tien:
                    raise ValueError(
                        f"Số tiền khách đưa ({tien_khach_dua:,.0f} đ) chưa đủ thanh toán tổng hóa đơn ({tong_tien:,.0f} đ)."
                    )
                tien_thua = tien_khach_dua - tong_tien

                cur.execute(
                    _adapt_sql(
                        """
                        INSERT INTO HoaDon (MaHD, NgayLap, TongTien, TienKhachDua, TienThua, TenKhachHang, PhuongThucTT, MaNV)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        """
                    ),
                    (ma_hd, ngay_lap, tong_tien, tien_khach_dua, tien_thua, ten_khach_hang or "Khách lẻ", phuong_thuc_tt, ma_nv),
                )

                for r in resolved_items:
                    cur.execute(
                        _adapt_sql(
                            """
                            INSERT INTO ChiTietHoaDon (MaHD, MaSP, SoLuongBan, DonGiaBan, GiaNhapLucBan, ThanhTien)
                            VALUES (%s, %s, %s, %s, %s, %s)
                            """
                        ),
                        (ma_hd, r["ma_sp"], r["so_luong_ban"], r["don_gia_ban"], r["gia_nhap"], r["thanh_tien"]),
                    )
                    cur.execute(
                        _adapt_sql("UPDATE SanPham SET SoLuongTon = SoLuongTon - %s WHERE MaSP = %s"),
                        (r["so_luong_ban"], r["ma_sp"]),
                    )
            finally:
                cur.close()

        return self.get_by_id(ma_hd)  # type: ignore

    def get_all(self, search: str = "", from_date: str = "", to_date: str = "") -> List[Dict[str, Any]]:
        sql = """
        SELECT hd.MaHD, hd.NgayLap, hd.TongTien, hd.TienKhachDua, hd.TienThua,
               hd.TenKhachHang, hd.PhuongThucTT, hd.MaNV, nv.TenNV,
               (SELECT COALESCE(SUM(ct.SoLuongBan), 0) FROM ChiTietHoaDon ct WHERE ct.MaHD = hd.MaHD) AS TongSoLuong
        FROM HoaDon hd
        LEFT JOIN NhanVien nv ON hd.MaNV = nv.MaNV
        WHERE 1=1
        """
        params: List[Any] = []
        if search:
            sql += " AND (LOWER(hd.MaHD) LIKE %s OR LOWER(hd.TenKhachHang) LIKE %s OR LOWER(nv.TenNV) LIKE %s)"
            kw = f"%{search.strip().lower()}%"
            params.extend([kw, kw, kw])
        if from_date:
            sql += " AND hd.NgayLap >= %s"
            params.append(f"{from_date} 00:00:00")
        if to_date:
            sql += " AND hd.NgayLap <= %s"
            params.append(f"{to_date} 23:59:59")
        sql += " ORDER BY hd.NgayLap DESC, hd.MaHD DESC"
        return execute_query(sql, tuple(params))

    def get_by_id(self, ma_hd: str) -> Optional[Dict[str, Any]]:
        header = execute_one(
            """
            SELECT hd.MaHD, hd.NgayLap, hd.TongTien, hd.TienKhachDua, hd.TienThua,
                   hd.TenKhachHang, hd.PhuongThucTT, hd.MaNV, nv.TenNV
            FROM HoaDon hd
            LEFT JOIN NhanVien nv ON hd.MaNV = nv.MaNV
            WHERE hd.MaHD = %s
            """,
            (ma_hd,),
        )
        if not header:
            return None
        details = execute_query(
            """
            SELECT ct.MaSP, sp.TenSP, sp.DonViTinh, ct.SoLuongBan, ct.DonGiaBan, ct.ThanhTien
            FROM ChiTietHoaDon ct
            LEFT JOIN SanPham sp ON ct.MaSP = sp.MaSP
            WHERE ct.MaHD = %s
            ORDER BY ct.MaSP ASC
            """,
            (ma_hd,),
        )
        header["chi_tiet"] = details
        return header
