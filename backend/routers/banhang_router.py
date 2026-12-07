from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from backend.bll.auth_bll import require_roles
from backend.bll.banhang_bll import BanHangBLL

router = APIRouter(prefix="/api/banhang", tags=["Bán hàng POS & Hóa đơn"])


class SaleItemBody(BaseModel):
    ma_sp: str
    so_luong_ban: int


class CheckoutBody(BaseModel):
    ten_khach_hang: str = "Khách lẻ"
    phuong_thuc_tt: str = "Tiền mặt"
    tien_khach_dua: float = 0
    items: List[SaleItemBody]


@router.get("/hoadon/next-id")
def get_next_invoice_id(
    current_user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"])),
):
    return {"mahd": BanHangBLL().lay_ma_hoa_don_moi()}


@router.get("/hoadon")
def list_hoa_don(
    search: str = Query(""),
    from_date: str = Query(""),
    to_date: str = Query(""),
    current_user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"])),
):
    try:
        return BanHangBLL().lay_lich_su_hoa_don(
            search=search, from_date=from_date, to_date=to_date
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/hoadon/{ma_hd}")
def get_hoa_don_detail(
    ma_hd: str,
    current_user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"])),
):
    try:
        return BanHangBLL().lay_chi_tiet_hoa_don(ma_hd)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/checkout")
def checkout(
    body: CheckoutBody,
    current_user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"])),
):
    try:
        items_data = [item.model_dump() for item in body.items]
        return BanHangBLL().thanh_toan_hoa_don(
            ma_nv=current_user["manv"],
            ten_khach_hang=body.ten_khach_hang,
            phuong_thuc_tt=body.phuong_thuc_tt,
            tien_khach_dua=body.tien_khach_dua,
            items=items_data,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
