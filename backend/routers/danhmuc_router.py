from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import get_current_user, require_roles
from backend.bll.danhmuc_bll import DanhMucBLL

router = APIRouter(prefix="/api/danhmuc", tags=["Danh mục"])
bll = DanhMucBLL()


class DanhMucPayload(BaseModel):
    ma_dm: Optional[str] = None
    ten_dm: str
    danh_muc_cha: Optional[str] = None


@router.get("")
def list_categories(user=Depends(get_current_user)):
    return bll.lay_danh_sach()


@router.post("")
def create_category(body: DanhMucPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.them_danh_muc(body.ma_dm, body.ten_dm, body.danh_muc_cha)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{ma_dm}")
def update_category(ma_dm: str, body: DanhMucPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.cap_nhat_danh_muc(ma_dm, body.ten_dm, body.danh_muc_cha)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{ma_dm}")
def delete_category(ma_dm: str, user=Depends(require_roles(["Quản lý"]))):
    try:
        bll.xoa_danh_muc(ma_dm)
        return {"message": "Đã xóa danh mục thành công."}
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
