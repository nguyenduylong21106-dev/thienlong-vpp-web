from typing import Any, Dict, List
from backend.dal.danhmuc_dal import DanhMucDAL
from backend.dal.sanpham_dal import SanPhamDAL


class SanPhamBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Quản lý Sản phẩm văn phòng phẩm."""

    def __init__(self):
        self.sp_dal = SanPhamDAL()
        self.dm_dal = DanhMucDAL()

    def lay_danh_sach(self, search: str = "", ma_dm: str = "", stock_status: str = "") -> List[Dict[str, Any]]:
        return self.sp_dal.get_all(search=search, ma_dm=ma_dm, stock_status=stock_status)

    def lay_chi_tiet(self, ma_sp: str) -> Dict[str, Any]:
        sp = self.sp_dal.get_by_id(ma_sp)
        if not sp:
            raise ValueError(f"Không tìm thấy sản phẩm '{ma_sp}'.")
        return sp

    def them_san_pham(
        self,
        ma_sp: str,
        ten_sp: str,
        don_vi_tinh: str,
        so_luong_ton: int,
        gia_nhap: float,
        don_gia: float,
        ma_dm: str,
        ghi_chu: str = "",
    ) -> Dict[str, Any]:
        ma_sp = (ma_sp or "").strip().upper()
        ten_sp = (ten_sp or "").strip()
        don_vi_tinh = (don_vi_tinh or "").strip()
        ma_dm = (ma_dm or "").strip()
        ghi_chu = (ghi_chu or "").strip()

        if not ma_sp or not ten_sp or not don_vi_tinh or not ma_dm:
            raise ValueError("Vui lòng nhập đầy đủ Mã SP, Tên SP, Đơn vị tính và Danh mục.")
        if self.sp_dal.get_by_id(ma_sp):
            raise ValueError(f"Mã sản phẩm '{ma_sp}' đã tồn tại trong hệ thống.")
        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError(f"Danh mục '{ma_dm}' không tồn tại.")
        if so_luong_ton < 0:
            raise ValueError("Số lượng tồn kho không được âm.")
        if gia_nhap < 0:
            raise ValueError("Giá nhập không được âm.")
        if don_gia <= 0:
            raise ValueError("Giá bán lẻ niêm yết phải lớn hơn 0.")
        if don_gia < gia_nhap:
            raise ValueError("Giá bán niêm yết không được nhỏ hơn giá nhập để tránh bán dưới giá vốn.")

        self.sp_dal.create(ma_sp, ten_sp, don_vi_tinh, so_luong_ton, gia_nhap, don_gia, ma_dm, ghi_chu)
        return self.sp_dal.get_by_id(ma_sp) or {"masp": ma_sp}

    def cap_nhat_san_pham(
        self,
        ma_sp: str,
        ten_sp: str,
        don_vi_tinh: str,
        so_luong_ton: int,
        gia_nhap: float,
        don_gia: float,
        ma_dm: str,
        ghi_chu: str = "",
    ) -> Dict[str, Any]:
        existing = self.sp_dal.get_by_id(ma_sp)
        if not existing:
            raise ValueError(f"Không tìm thấy sản phẩm '{ma_sp}'.")
        ten_sp = (ten_sp or "").strip()
        don_vi_tinh = (don_vi_tinh or "").strip()
        ma_dm = (ma_dm or "").strip()
        ghi_chu = (ghi_chu or "").strip()

        if not ten_sp or not don_vi_tinh or not ma_dm:
            raise ValueError("Tên sản phẩm, Đơn vị tính và Danh mục không được để trống.")
        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError(f"Danh mục '{ma_dm}' không tồn tại.")
        if so_luong_ton < 0:
            raise ValueError("Số lượng tồn kho không được âm.")
        if gia_nhap < 0:
            raise ValueError("Giá nhập không được âm.")
        if don_gia <= 0:
            raise ValueError("Giá bán lẻ niêm yết phải lớn hơn 0.")
        if don_gia < gia_nhap:
            raise ValueError("Giá bán niêm yết không được nhỏ hơn giá nhập để tránh bán dưới giá vốn.")

        current_ton = int(existing.get("soluongton", 0))
        if int(so_luong_ton) != current_ton and self.sp_dal.has_transactions(ma_sp):
            raise ValueError(
                "Sản phẩm đã phát sinh giao dịch; số lượng tồn kho chỉ được cập nhật qua Phiếu nhập kho hoặc Hóa đơn bán hàng để bảo toàn đối soát Nhập – Xuất – Tồn."
            )

        self.sp_dal.update(ma_sp, ten_sp, don_vi_tinh, so_luong_ton, gia_nhap, don_gia, ma_dm, ghi_chu)
        return self.sp_dal.get_by_id(ma_sp) or {"masp": ma_sp}

    def xoa_san_pham(self, ma_sp: str) -> None:
        if not self.sp_dal.get_by_id(ma_sp):
            raise ValueError(f"Không tìm thấy sản phẩm '{ma_sp}'.")
        if self.sp_dal.has_transactions(ma_sp):
            raise ValueError(
                f"Không thể xóa sản phẩm '{ma_sp}' vì đã phát sinh hóa đơn hoặc phiếu nhập (bảo toàn lịch sử giao dịch)."
            )
        self.sp_dal.delete(ma_sp)
