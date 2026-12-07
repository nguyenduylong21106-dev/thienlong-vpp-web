from typing import Any, Dict, List, Optional
from backend.dal.danhmuc_dal import DanhMucDAL


class DanhMucBLL:
    def __init__(self):
        self.dal = DanhMucDAL()

    def lay_danh_sach(self) -> List[Dict[str, Any]]:
        return self.dal.get_all()

    def them_danh_muc(self, ma_dm: Optional[str], ten_dm: str, danh_muc_cha: Optional[str] = None) -> Dict[str, Any]:
        code = (ma_dm or "").strip().upper()
        name = (ten_dm or "").strip()
        parent = (danh_muc_cha or "").strip().upper() or None

        if not code or not name:
            raise ValueError("Vui lòng nhập đầy đủ Mã danh mục và Tên danh mục.")
        if self.dal.get_by_id(code):
            raise ValueError(f"Mã danh mục '{code}' đã tồn tại.")
        if parent:
            if parent == code:
                raise ValueError("Danh mục cha không thể là chính nó.")
            if not self.dal.get_by_id(parent):
                raise ValueError(f"Danh mục cha '{parent}' không tồn tại.")

        self.dal.create(code, name, parent)
        return self.dal.get_by_id(code)  # type: ignore

    def cap_nhat_danh_muc(self, ma_dm: str, ten_dm: str, danh_muc_cha: Optional[str] = None) -> Dict[str, Any]:
        code = (ma_dm or "").strip().upper()
        name = (ten_dm or "").strip()
        parent = (danh_muc_cha or "").strip().upper() or None

        if not self.dal.get_by_id(code):
            raise LookupError(f"Không tìm thấy danh mục '{code}'.")
        if not name:
            raise ValueError("Tên danh mục không được để trống.")
        if parent:
            if parent == code:
                raise ValueError("Danh mục cha không thể là chính nó.")
            if not self.dal.get_by_id(parent):
                raise ValueError(f"Danh mục cha '{parent}' không tồn tại.")

        self.dal.update(code, name, parent)
        return self.dal.get_by_id(code)  # type: ignore

    def xoa_danh_muc(self, ma_dm: str) -> None:
        code = (ma_dm or "").strip().upper()
        if not self.dal.get_by_id(code):
            raise LookupError(f"Không tìm thấy danh mục '{code}'.")
        if self.dal.count_products(code) > 0:
            raise ValueError("Không thể xóa danh mục đang có sản phẩm trực thuộc.")
        self.dal.delete(code)
