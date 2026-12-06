from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import require_roles
from backend.bll.kho_bll import KhoBLL

router = APIRouter(prefix="/api/kho", tags=["Quản lý kho"])
bll = KhoBLL()


class ImportItem(BaseModel):
    ma_sp: str
    so_luong_nhap: int
    don_gia_nhap: float


class CreateImportPayload(BaseModel):
    ma_ncc: str
    ghi_chu: Optional[str] = ""
    items: List[ImportItem]


@router.get("/tonkho")
def get_inventory(
    search: str = "",
    ma_dm: str = "",
    stock_status: str = "",
    user=Depends(require_roles(["Quản lý", "Nhân viên kho"])),
):
    return bll.lay_tong_quan_ton_kho(search=search, ma_dm=ma_dm, stock_status=stock_status)


@router.get("/phieunhap/next-id")
def get_next_import_id(user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    return {"ma_pn": bll.lay_ma_phieu_moi()}


@router.get("/phieunhap")
def list_imports(search: str = "", user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    return bll.lay_danh_sach_phieu_nhap(search=search)


@router.get("/phieunhap/{ma_pn}")
def get_import_detail(ma_pn: str, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    try:
        return bll.lay_chi_tiet_phieu_nhap(ma_pn)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/phieunhap")
def create_import(body: CreateImportPayload, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    try:
        return bll.lap_phieu_nhap(
            ma_nv=user["manv"],
            ma_ncc=body.ma_ncc,
            ghi_chu=body.ghi_chu or "",
            items=[i.model_dump() for i in body.items],
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
