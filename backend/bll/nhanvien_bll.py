from typing import Any, Dict, List, Optional
from backend.dal.database import hash_password
from backend.dal.nhanvien_dal import NhanVienDAL

VALID_ROLES = {"Quản lý", "Nhân viên bán hàng", "Nhân viên kho"}


class NhanVienBLL:
    def __init__(self):
        self.dal = NhanVienDAL()

    def lay_danh_sach(self) -> List[Dict[str, Any]]:
        return self.dal.get_all()

    def them_nhan_vien(self, data: Dict[str, Any]) -> Dict[str, Any]:
        ma_nv = str(data.get("ma_nv", "")).strip().upper()
        ten_nv = str(data.get("ten_nv", "")).strip()
        chuc_vu = str(data.get("chuc_vu", "")).strip()
        username = str(data.get("ten_dang_nhap", "")).strip().lower()
        password = str(data.get("mat_khau", ""))

        if not ma_nv or not ten_nv or not username or not password:
            raise ValueError("Vui lòng nhập đầy đủ Mã NV, Họ tên, Tên đăng nhập và Mật khẩu.")
        if len(password) < 6:
            raise ValueError("Mật khẩu phải có ít nhất 6 ký tự.")
        if chuc_vu not in VALID_ROLES:
            raise ValueError("Chức vụ không hợp lệ.")
        if self.dal.get_by_id(ma_nv):
            raise ValueError(f"Mã nhân viên '{ma_nv}' đã tồn tại.")
        if self.dal.get_by_username(username):
            raise ValueError("Tên đăng nhập đã bị trùng, vui lòng chọn tên khác.")

        self.dal.create(ma_nv, ten_nv, chuc_vu, username, hash_password(password))
        return self.dal.get_by_id(ma_nv)  # type: ignore

    def cap_nhat_nhan_vien(self, ma_nv: str, data: Dict[str, Any], current_manv: str) -> Dict[str, Any]:
        existing = self.dal.get_by_id(ma_nv)
        if not existing:
            raise ValueError(f"Không tìm thấy nhân viên '{ma_nv}'.")
        ten_nv = str(data.get("ten_nv", "")).strip()
        chuc_vu = str(data.get("chuc_vu", "")).strip()
        trang_thai = bool(data.get("trang_thai", True))
        new_pwd: Optional[str] = data.get("mat_khau")

        if not ten_nv or chuc_vu not in VALID_ROLES:
            raise ValueError("Họ tên và chức vụ không hợp lệ.")
        if ma_nv == current_manv and not trang_thai:
            raise ValueError("Không thể tự vô hiệu hóa tài khoản đang đăng nhập.")

        pwd_hash = None
        if new_pwd:
            if len(new_pwd) < 6:
                raise ValueError("Mật khẩu mới phải có ít nhất 6 ký tự.")
            pwd_hash = hash_password(new_pwd)

        self.dal.update(ma_nv, ten_nv, chuc_vu, trang_thai, pwd_hash)
        return self.dal.get_by_id(ma_nv)  # type: ignore

    def doi_trang_thai(self, ma_nv: str, trang_thai: bool, current_manv: str) -> Dict[str, Any]:
        if ma_nv == current_manv and not trang_thai:
            raise ValueError("Không thể tự vô hiệu hóa tài khoản của chính mình.")
        if not self.dal.get_by_id(ma_nv):
            raise ValueError(f"Không tìm thấy nhân viên '{ma_nv}'.")
        self.dal.toggle_status(ma_nv, trang_thai)
        return self.dal.get_by_id(ma_nv)  # type: ignore
