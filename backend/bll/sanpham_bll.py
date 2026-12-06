from typing import Any, Dict, List
from backend.dal.danhmuc_dal import DanhMucDAL
from backend.dal.sanpham_dal import SanPhamDAL


class SanPhamBLL:
    def __init__(self):
        self.sp_dal = SanPhamDAL()
        self.dm_dal = DanhMucDAL()

    def lay_danh_sach(self, search: str = "", ma_dm: str = "", stock_status: str = "") -> List[Dict[str, Any]]:
        return self.sp_dal.get_all(search=search, ma_dm=ma_dm, stock_status=stock_status)

    def them_san_pham(self, data: Dict[str, Any]) -> Dict[str, Any]:
        ma_sp = str(data.get("ma_sp", "")).strip().upper()
        ten_sp = str(data.get("ten_sp", "")).strip()
        don_vi_tinh = str(data.get("don_vi_tinh", "")).strip()
        ma_dm = str(data.get("ma_dm", "")).strip()

        if not ma_sp or not ten_sp or not don_vi_tinh or not ma_dm:
            raise ValueError("Vui lòng nhập đầy đủ Mã SP, Tên sản phẩm, Đơn vị tính và Danh mục.")
        if self.sp_dal.get_by_id(ma_sp):
            raise ValueError(f"Mã sản phẩm '{ma_sp}' đã tồn tại trong hệ thống.")
        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError("Danh mục sản phẩm không tồn tại.")

        so_luong_ton = int(data.get("so_luong_ton", 0))
        gia_nhap = float(data.get("gia_nhap", 0))
        don_gia = float(data.get("don_gia", 0))

        if so_luong_ton < 0:
            raise ValueError("Số lượng tồn kho không được âm.")
        if gia_nhap < 0 or don_gia <= 0:
            raise ValueError("Giá nhập phải >= 0 và giá bán phải lớn hơn 0.")

        payload = {
            "ma_sp": ma_sp,
            "ten_sp": ten_sp,
            "don_vi_tinh": don_vi_tinh,
            "so_luong_ton": so_luong_ton,
            "gia_nhap": gia_nhap,
            "don_gia": don_gia,
            "ma_dm": ma_dm,
            "ghi_chu": str(data.get("ghi_chu", "")).strip(),
        }
        self.sp_dal.create(payload)
        return self.sp_dal.get_by_id(ma_sp)  # type: ignore

    def cap_nhat_san_pham(self, ma_sp: str, data: Dict[str, Any]) -> Dict[str, Any]:
        existing = self.sp_dal.get_by_id(ma_sp)
        if not existing:
            raise ValueError(f"Không tìm thấy sản phẩm '{ma_sp}'.")

        ten_sp = str(data.get("ten_sp", "")).strip()
        don_vi_tinh = str(data.get("don_vi_tinh", "")).strip()
        ma_dm = str(data.get("ma_dm", "")).strip()
        if not ten_sp or not don_vi_tinh or not ma_dm:
            raise ValueError("Vui lòng nhập đầy đủ Tên sản phẩm, Đơn vị tính và Danh mục.")
        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError("Danh mục sản phẩm không tồn tại.")

        so_luong_ton = int(data.get("so_luong_ton", existing["soluongton"]))
        gia_nhap = float(data.get("gia_nhap", existing["gianhap"]))
        don_gia = float(data.get("don_gia", existing["dongia"]))
        if so_luong_ton < 0 or gia_nhap < 0 or don_gia <= 0:
            raise ValueError("Số lượng tồn, giá nhập không được âm và giá bán phải > 0.")

        self.sp_dal.update(ma_sp, {
            "ten_sp": ten_sp,
            "don_vi_tinh": don_vi_tinh,
            "so_luong_ton": so_luong_ton,
            "gia_nhap": gia_nhap,
            "don_gia": don_gia,
            "ma_dm": ma_dm,
            "ghi_chu": str(data.get("ghi_chu", "")).strip(),
        })
        return self.sp_dal.get_by_id(ma_sp)  # type: ignore

    def xoa_san_pham(self, ma_sp: str) -> None:
        if not self.sp_dal.get_by_id(ma_sp):
            raise ValueError(f"Không tìm thấy sản phẩm '{ma_sp}'.")
        if self.sp_dal.has_transactions(ma_sp):
            raise ValueError("Không thể xóa sản phẩm đã phát sinh hóa đơn bán hoặc phiếu nhập kho.")
        self.sp_dal.delete(ma_sp)
