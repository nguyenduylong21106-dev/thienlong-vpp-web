from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import get_current_user, require_roles
from backend.bll.sanpham_bll import SanPhamBLL

router = APIRouter(prefix="/api/sanpham", tags=["Sản phẩm"])
bll = SanPhamBLL()


class SanPhamPayload(BaseModel):
    ma_sp: Optional[str] = None
    ten_sp: str
    don_vi_tinh: str
    so_luong_ton: int = 0
    gia_nhap: float = 0
    don_gia: float
    ma_dm: str
    ghi_chu: Optional[str] = ""


@router.get("")
def list_products(search: str = "", ma_dm: str = "", stock_status: str = "", user=Depends(get_current_user)):
    return bll.lay_danh_sach(search=search, ma_dm=ma_dm, stock_status=stock_status)


@router.post("")
def create_product(body: SanPhamPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.them_san_pham(body.model_dump())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{ma_sp}")
def update_product(ma_sp: str, body: SanPhamPayload, user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.cap_nhat_san_pham(ma_sp, body.model_dump())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{ma_sp}")
def delete_product(ma_sp: str, user=Depends(require_roles(["Quản lý"]))):
    try:
        bll.xoa_san_pham(ma_sp)
        return {"message": "Đã xóa sản phẩm thành công."}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
