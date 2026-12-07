from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.bll.auth_bll import get_current_user, require_roles
from backend.bll.danhmuc_bll import DanhMucBLL

router = APIRouter(prefix="/api/danhmuc", tags=["Quản lý Danh mục"])


class DanhMucCreate(BaseModel):
    ma_dm: str
    ten_dm: str
    danh_muc_cha: Optional[str] = None


class DanhMucUpdate(BaseModel):
    ten_dm: str
    danh_muc_cha: Optional[str] = None


@router.get("")
def list_danh_muc(current_user=Depends(get_current_user)):
    return DanhMucBLL().lay_danh_sach()


@router.post("")
def create_danh_muc(body: DanhMucCreate, current_user=Depends(require_roles(["Quản lý"]))):
    try:
        return DanhMucBLL().them_danh_muc(body.ma_dm, body.ten_dm, body.danh_muc_cha)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/{ma_dm}")
def update_danh_muc(
    ma_dm: str, body: DanhMucUpdate, current_user=Depends(require_roles(["Quản lý"]))
):
    try:
        return DanhMucBLL().cap_nhat_danh_muc(ma_dm, body.ten_dm, body.danh_muc_cha)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.delete("/{ma_dm}")
def delete_danh_muc(ma_dm: str, current_user=Depends(require_roles(["Quản lý"]))):
    try:
        DanhMucBLL().xoa_danh_muc(ma_dm)
        return {"message": f"Đã xóa danh mục '{ma_dm}' thành công."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
