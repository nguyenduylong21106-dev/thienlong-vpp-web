from typing import Any, Dict, List
from backend.dal.nhacungcap_dal import NhaCungCapDAL


class NhaCungCapBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Quản lý Nhà cung cấp."""

    def __init__(self):
        self.ncc_dal = NhaCungCapDAL()

    def lay_danh_sach(self) -> List[Dict[str, Any]]:
        return self.ncc_dal.get_all()

    def them_nha_cung_cap(
        self, ma_ncc: str, ten_ncc: str, so_dien_thoai: str, dia_chi: str
    ) -> Dict[str, Any]:
        ma_ncc = (ma_ncc or "").strip().upper()
        ten_ncc = (ten_ncc or "").strip()
        so_dien_thoai = (so_dien_thoai or "").strip()
        dia_chi = (dia_chi or "").strip()

        if not ma_ncc or not ten_ncc or not so_dien_thoai or not dia_chi:
            raise ValueError("Vui lòng nhập đầy đủ Mã NCC, Tên nhà cung cấp, Số điện thoại và Địa chỉ.")
        if self.ncc_dal.get_by_id(ma_ncc):
            raise ValueError(f"Mã nhà cung cấp '{ma_ncc}' đã tồn tại trong hệ thống.")

        self.ncc_dal.create(ma_ncc, ten_ncc, so_dien_thoai, dia_chi)
        return self.ncc_dal.get_by_id(ma_ncc) or {"mancc": ma_ncc}

    def cap_nhat_nha_cung_cap(
        self, ma_ncc: str, ten_ncc: str, so_dien_thoai: str, dia_chi: str
    ) -> Dict[str, Any]:
        if not self.ncc_dal.get_by_id(ma_ncc):
            raise ValueError(f"Không tìm thấy nhà cung cấp '{ma_ncc}'.")
        ten_ncc = (ten_ncc or "").strip()
        so_dien_thoai = (so_dien_thoai or "").strip()
        dia_chi = (dia_chi or "").strip()

        if not ten_ncc or not so_dien_thoai or not dia_chi:
            raise ValueError("Tên nhà cung cấp, Số điện thoại và Địa chỉ không được để trống.")

        self.ncc_dal.update(ma_ncc, ten_ncc, so_dien_thoai, dia_chi)
        return self.ncc_dal.get_by_id(ma_ncc) or {"mancc": ma_ncc}

    def xoa_nha_cung_cap(self, ma_ncc: str) -> None:
        if not self.ncc_dal.get_by_id(ma_ncc):
            raise ValueError(f"Không tìm thấy nhà cung cấp '{ma_ncc}'.")
        if self.ncc_dal.count_imports(ma_ncc) > 0:
            raise ValueError(
                f"Không thể xóa nhà cung cấp '{ma_ncc}' vì đã phát sinh phiếu nhập kho (bảo toàn lịch sử giao dịch)."
            )
        self.ncc_dal.delete(ma_ncc)
