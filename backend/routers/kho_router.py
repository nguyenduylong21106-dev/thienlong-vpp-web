from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from backend.bll.auth_bll import require_roles
from backend.bll.kho_bll import KhoBLL

router = APIRouter(prefix="/api/kho", tags=["Quản lý Kho & Nhập hàng"])


class ImportItemBody(BaseModel):
    ma_sp: str
    so_luong_nhap: int
    don_gia_nhap: float


class CreateImportBody(BaseModel):
    ma_ncc: str
    ghi_chu: str = ""
    items: List[ImportItemBody]


@router.get("/tonkho")
def get_ton_kho(
    search: str = Query(""),
    ma_dm: str = Query(""),
    stock_status: str = Query(""),
    current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"])),
):
    return KhoBLL().lay_ton_kho(search=search, ma_dm=ma_dm, stock_status=stock_status)


@router.get("/phieunhap/next-id")
def get_next_import_id(current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    return {"mapn": KhoBLL().lay_ma_phieu_nhap_moi()}


@router.get("/phieunhap")
def list_phieu_nhap(
    search: str = Query(""),
    current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"])),
):
    return KhoBLL().lay_lich_su_phieu_nhap(search=search)


@router.get("/phieunhap/{ma_pn}")
def get_phieu_nhap_detail(
    ma_pn: str, current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))
):
    try:
        return KhoBLL().lay_chi_tiet_phieu_nhap(ma_pn)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/phieunhap")
def create_phieu_nhap(
    body: CreateImportBody,
    current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"])),
):
    try:
        items_data = [item.model_dump() for item in body.items]
        return KhoBLL().tao_phieu_nhap(
            ma_nv=current_user["manv"],
            ma_ncc=body.ma_ncc,
            ghi_chu=body.ghi_chu,
            items=items_data,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
