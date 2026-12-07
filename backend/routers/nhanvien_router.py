from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.bll.auth_bll import require_roles
from backend.bll.nhanvien_bll import NhanVienBLL

router = APIRouter(prefix="/api/nhanvien", tags=["Quản lý Nhân viên"])


class NhanVienCreate(BaseModel):
    ma_nv: str
    ten_nv: str
    chuc_vu: str
    ten_dang_nhap: str
    mat_khau: str


class NhanVienUpdate(BaseModel):
    ten_nv: str
    chuc_vu: str


class ResetPasswordBody(BaseModel):
    mat_khau_moi: str


class StatusBody(BaseModel):
    trang_thai: bool


@router.get("")
def list_nhan_vien(current_user=Depends(require_roles(["Quản lý"]))):
    return NhanVienBLL().lay_danh_sach()


@router.post("")
def create_nhan_vien(body: NhanVienCreate, current_user=Depends(require_roles(["Quản lý"]))):
    try:
        return NhanVienBLL().them_nhan_vien(
            body.ma_nv, body.ten_nv, body.chuc_vu, body.ten_dang_nhap, body.mat_khau
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/{ma_nv}")
def update_nhan_vien(
    ma_nv: str, body: NhanVienUpdate, current_user=Depends(require_roles(["Quản lý"]))
):
    try:
        return NhanVienBLL().cap_nhat_nhan_vien(ma_nv, body.ten_nv, body.chuc_vu)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/{ma_nv}/password")
def reset_password(
    ma_nv: str, body: ResetPasswordBody, current_user=Depends(require_roles(["Quản lý"]))
):
    try:
        NhanVienBLL().dat_lai_mat_khau(ma_nv, body.mat_khau_moi)
        return {"message": f"Đã đặt lại mật khẩu cho nhân viên '{ma_nv}'."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.patch("/{ma_nv}/status")
def toggle_status(
    ma_nv: str, body: StatusBody, current_user=Depends(require_roles(["Quản lý"]))
):
    try:
        return NhanVienBLL().doi_trang_thai(ma_nv, body.trang_thai, current_user["manv"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
