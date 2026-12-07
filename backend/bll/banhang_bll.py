from typing import Any, Dict, List
from backend.dal.hoadon_dal import HoaDonDAL


class BanHangBLL:
    """Tầng Xử lý nghiệp vụ (BLL) – Kiểm tra giỏ hàng, tồn kho và thanh toán POS."""

    def __init__(self):
        self.hd_dal = HoaDonDAL()

    def lay_ma_hoa_don_moi(self) -> str:
        return self.hd_dal.generate_next_id()

    def thanh_toan_hoa_don(
        self,
        ma_nv: str,
        ten_khach_hang: str,
        phuong_thuc_tt: str,
        tien_khach_dua: float,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        if not items:
            raise ValueError("Giỏ hàng đang trống. Vui lòng thêm ít nhất một sản phẩm để thanh toán.")

        if phuong_thuc_tt not in ("Tiền mặt", "Chuyển khoản"):
            raise ValueError("Phương thức thanh toán không hợp lệ.")

        merged: Dict[str, Dict[str, Any]] = {}
        for item in items:
            ma_sp = str(item.get("ma_sp", "")).strip()
            sl = int(item.get("so_luong_ban", 0))
            if not ma_sp:
                raise ValueError("Mã sản phẩm trong giỏ hàng không hợp lệ.")
            if sl <= 0:
                raise ValueError(f"Số lượng mua của sản phẩm '{ma_sp}' phải lớn hơn 0.")
            if ma_sp in merged:
                merged[ma_sp]["so_luong_ban"] += sl
            else:
                merged[ma_sp] = {"ma_sp": ma_sp, "so_luong_ban": sl}

        ma_hd = self.hd_dal.generate_next_id()
        return self.hd_dal.create_invoice_transaction(
            ma_hd=ma_hd,
            ma_nv=ma_nv,
            ten_khach_hang=(ten_khach_hang or "").strip() or "Khách lẻ",
            phuong_thuc_tt=phuong_thuc_tt,
            tien_khach_dua=float(tien_khach_dua or 0),
            items=list(merged.values()),
        )

    def lay_lich_su_hoa_don(
        self, search: str = "", from_date: str = "", to_date: str = ""
    ) -> List[Dict[str, Any]]:
        if from_date and to_date and from_date > to_date:
            raise ValueError("Khoảng thời gian không hợp lệ: Từ ngày phải <= Đến ngày!")
        return self.hd_dal.get_all(search=search, from_date=from_date, to_date=to_date)

    def lay_chi_tiet_hoa_don(self, ma_hd: str) -> Dict[str, Any]:
        detail = self.hd_dal.get_detail(ma_hd)
        if not detail:
            raise ValueError(f"Không tìm thấy hóa đơn '{ma_hd}'.")
        return detail
