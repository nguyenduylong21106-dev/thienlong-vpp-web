from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import require_roles
from backend.bll.banhang_bll import BanHangBLL

router = APIRouter(prefix="/api/banhang", tags=["Bán hàng POS"])
bll = BanHangBLL()


class CartItem(BaseModel):
    ma_sp: str
    so_luong_ban: int


class CheckoutPayload(BaseModel):
    ten_khach_hang: Optional[str] = "Khách lẻ"
    phuong_thuc_tt: str = "Tiền mặt"
    tien_khach_dua: float = 0
    items: List[CartItem]


@router.get("/hoadon/next-id")
def next_invoice_id(user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"]))):
    return {"ma_hd": bll.lay_ma_hoa_don_moi()}


@router.post("/checkout")
def checkout(body: CheckoutPayload, user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"]))):
    try:
        return bll.thanh_toan_hoa_don(
            ma_nv=user["manv"],
            ten_khach_hang=body.ten_khach_hang or "Khách lẻ",
            phuong_thuc_tt=body.phuong_thuc_tt,
            tien_khach_dua=body.tien_khach_dua,
            items=[i.model_dump() for i in body.items],
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/hoadon")
def list_invoices(
    search: str = "",
    from_date: str = "",
    to_date: str = "",
    user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"])),
):
    try:
        return bll.lay_danh_sach_hoa_don(search=search, from_date=from_date, to_date=to_date)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/hoadon/{ma_hd}")
def get_invoice(ma_hd: str, user=Depends(require_roles(["Quản lý", "Nhân viên bán hàng"]))):
    try:
        return bll.lay_chi_tiet_hoa_don(ma_hd)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
