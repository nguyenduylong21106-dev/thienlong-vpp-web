from typing import Any, Dict, List
from backend.dal.database import hash_password
from backend.dal.nhanvien_dal import NhanVienDAL

VALID_ROLES = ("Quản lý", "Nhân viên bán hàng", "Nhân viên kho")


class NhanVienBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Quản lý Nhân viên & Phân quyền."""

    def __init__(self):
        self.nv_dal = NhanVienDAL()

    def lay_danh_sach(self) -> List[Dict[str, Any]]:
        return self.nv_dal.get_all()

    def them_nhan_vien(
        self, ma_nv: str, ten_nv: str, chuc_vu: str, ten_dang_nhap: str, mat_khau: str
    ) -> Dict[str, Any]:
        ma_nv = (ma_nv or "").strip().upper()
        ten_nv = (ten_nv or "").strip()
        chuc_vu = (chuc_vu or "").strip()
        ten_dang_nhap = (ten_dang_nhap or "").strip()
        mat_khau = mat_khau or ""

        if not ma_nv or not ten_nv or not ten_dang_nhap or not mat_khau:
            raise ValueError("Vui lòng nhập đầy đủ Mã NV, Họ tên, Tên đăng nhập và Mật khẩu.")
        if chuc_vu not in VALID_ROLES:
            raise ValueError("Chức vụ phân quyền không hợp lệ.")
        if len(mat_khau) < 6:
            raise ValueError("Mật khẩu phải có tối thiểu 6 ký tự.")
        if self.nv_dal.get_by_id(ma_nv):
            raise ValueError(f"Mã nhân viên '{ma_nv}' đã tồn tại trong hệ thống.")
        if self.nv_dal.get_by_username(ten_dang_nhap):
            raise ValueError("Tên đăng nhập đã bị trùng, vui lòng chọn tên khác.")

        pw_hash = hash_password(mat_khau)
        self.nv_dal.create(ma_nv, ten_nv, chuc_vu, ten_dang_nhap, pw_hash, True)
        created = self.nv_dal.get_by_id(ma_nv) or {}
        created.pop("matkhau", None)
        return created

    def cap_nhat_nhan_vien(self, ma_nv: str, ten_nv: str, chuc_vu: str) -> Dict[str, Any]:
        nv = self.nv_dal.get_by_id(ma_nv)
        if not nv:
            raise ValueError(f"Không tìm thấy nhân viên '{ma_nv}'.")
        ten_nv = (ten_nv or "").strip()
        chuc_vu = (chuc_vu or "").strip()

        if not ten_nv:
            raise ValueError("Họ tên nhân viên không được để trống.")
        if chuc_vu not in VALID_ROLES:
            raise ValueError("Chức vụ phân quyền không hợp lệ.")

        self.nv_dal.update(ma_nv, ten_nv, chuc_vu)
        updated = self.nv_dal.get_by_id(ma_nv) or {}
        updated.pop("matkhau", None)
        return updated

    def dat_lai_mat_khau(self, ma_nv: str, mat_khau_moi: str) -> None:
        if not self.nv_dal.get_by_id(ma_nv):
            raise ValueError(f"Không tìm thấy nhân viên '{ma_nv}'.")
        if not mat_khau_moi or len(mat_khau_moi) < 6:
            raise ValueError("Mật khẩu mới phải có tối thiểu 6 ký tự.")
        self.nv_dal.update_password(ma_nv, hash_password(mat_khau_moi))

    def doi_trang_thai(self, ma_nv: str, trang_thai: bool, current_ma_nv: str) -> Dict[str, Any]:
        nv = self.nv_dal.get_by_id(ma_nv)
        if not nv:
            raise ValueError(f"Không tìm thấy nhân viên '{ma_nv}'.")
        if ma_nv == current_ma_nv and not trang_thai:
            raise ValueError("Không thể tự vô hiệu hóa tài khoản đang đăng nhập.")
        self.nv_dal.set_status(ma_nv, bool(trang_thai))
        updated = self.nv_dal.get_by_id(ma_nv) or {}
        updated.pop("matkhau", None)
        return updated
