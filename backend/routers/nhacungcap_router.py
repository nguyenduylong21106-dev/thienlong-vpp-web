from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import get_current_user, require_roles
from backend.dal.nhacungcap_dal import NhaCungCapDAL

router = APIRouter(prefix="/api/nhacungcap", tags=["Nhà cung cấp"])
dal = NhaCungCapDAL()


class NhaCungCapPayload(BaseModel):
    ma_ncc: Optional[str] = None
    ten_ncc: str
    so_dien_thoai: str
    dia_chi: str


@router.get("")
def list_suppliers(search: str = "", user=Depends(get_current_user)):
    return dal.get_all(search=search)


@router.post("")
def create_supplier(body: NhaCungCapPayload, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    ma_ncc = (body.ma_ncc or "").strip().upper()
    if not ma_ncc or not body.ten_ncc.strip():
        raise HTTPException(status_code=400, detail="Vui lòng nhập Mã NCC và Tên nhà cung cấp.")
    if dal.get_by_id(ma_ncc):
        raise HTTPException(status_code=400, detail=f"Mã nhà cung cấp '{ma_ncc}' đã tồn tại.")
    dal.create(ma_ncc, body.ten_ncc.strip(), body.so_dien_thoai.strip(), body.dia_chi.strip())
    return dal.get_by_id(ma_ncc)


@router.put("/{ma_ncc}")
def update_supplier(ma_ncc: str, body: NhaCungCapPayload, user=Depends(require_roles(["Quản lý", "Nhân viên kho"]))):
    if not dal.get_by_id(ma_ncc):
        raise HTTPException(status_code=404, detail="Không tìm thấy nhà cung cấp.")
    dal.update(ma_ncc, body.ten_ncc.strip(), body.so_dien_thoai.strip(), body.dia_chi.strip())
    return dal.get_by_id(ma_ncc)


@router.delete("/{ma_ncc}")
def delete_supplier(ma_ncc: str, user=Depends(require_roles(["Quản lý"]))):
    if not dal.get_by_id(ma_ncc):
        raise HTTPException(status_code=404, detail="Không tìm thấy nhà cung cấp.")
    if dal.has_imports(ma_ncc):
        raise HTTPException(status_code=400, detail="Không thể xóa nhà cung cấp đã có phiếu nhập kho.")
    dal.delete(ma_ncc)
    return {"message": "Đã xóa nhà cung cấp thành công."}
