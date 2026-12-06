from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import require_roles
from backend.bll.nhanvien_bll import NhanVienBLL

router = APIRouter(prefix="/api/nhanvien", tags=["Nhân viên"])
bll = NhanVienBLL()


class CreateNhanVienPayload(BaseModel):
    ma_nv: str
    ten_nv: str
    chuc_vu: str
    ten_dang_nhap: str
    mat_khau: str


class UpdateNhanVienPayload(BaseModel):
    ten_nv: str
    chuc_vu: str
    trang_thai: bool = True
    mat_khau: Optional[str] = None


class StatusPayload(BaseModel):
    trang_thai: bool


@router.get("")
def list_staff(user=Depends(require_roles(["Quản lý"]))):
    return bll.lay_danh_sach()


@router.post("")
def create_staff(body: CreateNhanVienPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.them_nhan_vien(body.model_dump())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{ma_nv}")
def update_staff(ma_nv: str, body: UpdateNhanVienPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.cap_nhat_nhan_vien(ma_nv, body.model_dump(), current_manv=user["manv"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/{ma_nv}/status")
def toggle_staff_status(ma_nv: str, body: StatusPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.doi_trang_thai(ma_nv, body.trang_thai, current_manv=user["manv"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
