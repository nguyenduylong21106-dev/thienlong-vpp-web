from typing import Any, Dict, List, Optional
from backend.dal.nhacungcap_dal import NhaCungCapDAL


class NhaCungCapBLL:
    def __init__(self):
        self.dal = NhaCungCapDAL()

    def lay_danh_sach(self, search: str = "") -> List[Dict[str, Any]]:
        return self.dal.get_all(search=search)

    def them_nha_cung_cap(self, ma_ncc: Optional[str], ten_ncc: str, so_dien_thoai: str, dia_chi: str) -> Dict[str, Any]:
        code = (ma_ncc or "").strip().upper()
        name = (ten_ncc or "").strip()
        phone = (so_dien_thoai or "").strip()
        addr = (dia_chi or "").strip()

        if not code or not name:
            raise ValueError("Vui lòng nhập đầy đủ Mã NCC và Tên nhà cung cấp.")
        if not phone or not addr:
            raise ValueError("Vui lòng nhập đầy đủ Số điện thoại và Địa chỉ nhà cung cấp.")
        if self.dal.get_by_id(code):
            raise ValueError(f"Mã nhà cung cấp '{code}' đã tồn tại.")

        self.dal.create(code, name, phone, addr)
        return self.dal.get_by_id(code)  # type: ignore

    def cap_nhat_nha_cung_cap(self, ma_ncc: str, ten_ncc: str, so_dien_thoai: str, dia_chi: str) -> Dict[str, Any]:
        code = (ma_ncc or "").strip().upper()
        name = (ten_ncc or "").strip()
        phone = (so_dien_thoai or "").strip()
        addr = (dia_chi or "").strip()

        if not self.dal.get_by_id(code):
            raise LookupError(f"Không tìm thấy nhà cung cấp '{code}'.")
        if not name or not phone or not addr:
            raise ValueError("Tên nhà cung cấp, Số điện thoại và Địa chỉ không được để trống.")

        self.dal.update(code, name, phone, addr)
        return self.dal.get_by_id(code)  # type: ignore

    def xoa_nha_cung_cap(self, ma_ncc: str) -> None:
        code = (ma_ncc or "").strip().upper()
        if not self.dal.get_by_id(code):
            raise LookupError(f"Không tìm thấy nhà cung cấp '{code}'.")
        if self.dal.has_imports(code):
            raise ValueError("Không thể xóa nhà cung cấp đã phát sinh phiếu nhập kho.")
        self.dal.delete(code)
