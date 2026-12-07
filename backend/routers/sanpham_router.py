from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from backend.bll.auth_bll import get_current_user, require_roles
from backend.bll.sanpham_bll import SanPhamBLL

router = APIRouter(prefix="/api/sanpham", tags=["Quản lý Sản phẩm"])


class SanPhamCreate(BaseModel):
    ma_sp: str
    ten_sp: str
    don_vi_tinh: str
    so_luong_ton: int = 0
    gia_nhap: float
    don_gia: float
    ma_dm: str
    ghi_chu: str = ""


class SanPhamUpdate(BaseModel):
    ten_sp: str
    don_vi_tinh: str
    so_luong_ton: int = 0
    gia_nhap: float
    don_gia: float
    ma_dm: str
    ghi_chu: str = ""


@router.get("")
def list_san_pham(
    search: str = Query(""),
    ma_dm: str = Query(""),
    stock_status: str = Query(""),
    current_user=Depends(get_current_user),
):
    return SanPhamBLL().lay_danh_sach(search=search, ma_dm=ma_dm, stock_status=stock_status)


@router.get("/{ma_sp}")
def get_san_pham(ma_sp: str, current_user=Depends(get_current_user)):
    try:
        return SanPhamBLL().lay_chi_tiet(ma_sp)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("")
def create_san_pham(body: SanPhamCreate, current_user=Depends(require_roles(["Quản lý"]))):
    try:
        return SanPhamBLL().them_san_pham(
            body.ma_sp,
            body.ten_sp,
            body.don_vi_tinh,
            body.so_luong_ton,
            body.gia_nhap,
            body.don_gia,
            body.ma_dm,
            body.ghi_chu,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/{ma_sp}")
def update_san_pham(
    ma_sp: str, body: SanPhamUpdate, current_user=Depends(require_roles(["Quản lý"]))
):
    try:
        return SanPhamBLL().cap_nhat_san_pham(
            ma_sp,
            body.ten_sp,
            body.don_vi_tinh,
            body.so_luong_ton,
            body.gia_nhap,
            body.don_gia,
            body.ma_dm,
            body.ghi_chu,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.delete("/{ma_sp}")
def delete_san_pham(ma_sp: str, current_user=Depends(require_roles(["Quản lý"]))):
    try:
        SanPhamBLL().xoa_san_pham(ma_sp)
        return {"message": f"Đã xóa sản phẩm '{ma_sp}' thành công."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
