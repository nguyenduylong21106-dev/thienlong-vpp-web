from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import get_current_user, require_roles
from backend.bll.nhacungcap_bll import NhaCungCapBLL

router = APIRouter(prefix="/api/nhacungcap", tags=["Nhà cung cấp"])
bll = NhaCungCapBLL()


class NhaCungCapPayload(BaseModel):
    ma_ncc: Optional[str] = None
    ten_ncc: str
    so_dien_thoai: str
    dia_chi: str


@router.get("")
def list_suppliers(search: str = "", user=Depends(get_current_user)):
    return bll.lay_danh_sach(search=search)


@router.post("")
def create_supplier(body: NhaCungCapPayload, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    try:
        return bll.them_nha_cung_cap(body.ma_ncc, body.ten_ncc, body.so_dien_thoai, body.dia_chi)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{ma_ncc}")
def update_supplier(ma_ncc: str, body: NhaCungCapPayload, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    try:
        return bll.cap_nhat_nha_cung_cap(ma_ncc, body.ten_ncc, body.so_dien_thoai, body.dia_chi)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{ma_ncc}")
def delete_supplier(ma_ncc: str, user=Depends(require_roles(["Quản lý"]))):
    try:
        bll.xoa_nha_cung_cap(ma_ncc)
        return {"message": "Đã xóa nhà cung cấp thành công."}
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
