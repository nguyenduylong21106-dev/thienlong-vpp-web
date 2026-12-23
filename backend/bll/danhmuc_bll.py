from typing import Any, Dict, List, Optional
from backend.dal.danhmuc_dal import DanhMucDAL


class DanhMucBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Quản lý Danh mục sản phẩm."""

    def __init__(self):
        self.dm_dal = DanhMucDAL()

    def lay_danh_sach(self) -> List[Dict[str, Any]]:
        return self.dm_dal.get_all()

    def them_danh_muc(self, ma_dm: str, ten_dm: str, danh_muc_cha: Optional[str] = None) -> Dict[str, Any]:
        ma_dm = (ma_dm or "").strip().upper()
        ten_dm = (ten_dm or "").strip()
        cha = (danh_muc_cha or "").strip().upper() or None

        if not ma_dm or not ten_dm:
            raise ValueError("Vui lòng nhập đầy đủ Mã danh mục và Tên danh mục.")
        if self.dm_dal.get_by_id(ma_dm):
            raise ValueError(f"Mã danh mục '{ma_dm}' đã tồn tại trong hệ thống.")
        if cha:
            if cha == ma_dm:
                raise ValueError("Danh mục cha không thể trùng với chính danh mục hiện tại.")
            if not self.dm_dal.get_by_id(cha):
                raise ValueError(f"Danh mục cha '{cha}' không tồn tại.")

        self.dm_dal.create(ma_dm, ten_dm, cha)
        return self.dm_dal.get_by_id(ma_dm) or {"madm": ma_dm, "tendm": ten_dm}

    def cap_nhat_danh_muc(self, ma_dm: str, ten_dm: str, danh_muc_cha: Optional[str] = None) -> Dict[str, Any]:
        ma_dm = (ma_dm or "").strip()
        ten_dm = (ten_dm or "").strip()
        cha = (danh_muc_cha or "").strip().upper() or None

        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError(f"Không tìm thấy danh mục '{ma_dm}'.")
        if not ten_dm:
            raise ValueError("Tên danh mục không được để trống.")
        if cha:
            if cha == ma_dm:
                raise ValueError("Danh mục cha không thể là chính nó.")
            parent = self.dm_dal.get_by_id(cha)
            if not parent:
                raise ValueError(f"Danh mục cha '{cha}' không tồn tại.")
            # Chống chu trình tham chiếu vòng cha - con (VD: DM01 -> DM02 -> DM01)
            visited = {ma_dm}
            curr = cha
            while curr:
                if curr in visited:
                    raise ValueError("Không thể chọn danh mục con làm danh mục cha (gây vòng lặp phân cấp).")
                visited.add(curr)
                node = self.dm_dal.get_by_id(curr)
                curr = (node.get("danhmuccha") or "").strip() if node else ""

        self.dm_dal.update(ma_dm, ten_dm, cha)
        return self.dm_dal.get_by_id(ma_dm) or {"madm": ma_dm, "tendm": ten_dm}

    def xoa_danh_muc(self, ma_dm: str) -> None:
        if not self.dm_dal.get_by_id(ma_dm):
            raise ValueError(f"Không tìm thấy danh mục '{ma_dm}'.")
        if self.dm_dal.count_products(ma_dm) > 0:
            raise ValueError(
                f"Không thể xóa danh mục '{ma_dm}' vì đang có sản phẩm thuộc danh mục này."
            )
        if self.dm_dal.count_children(ma_dm) > 0:
            raise ValueError(
                f"Không thể xóa danh mục '{ma_dm}' vì đang có danh mục con tham chiếu tới."
            )
        self.dm_dal.delete(ma_dm)
