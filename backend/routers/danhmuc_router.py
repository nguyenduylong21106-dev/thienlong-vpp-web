from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import get_current_user, require_roles
from backend.dal.danhmuc_dal import DanhMucDAL

router = APIRouter(prefix="/api/danhmuc", tags=["Danh mục"])
dal = DanhMucDAL()


class DanhMucPayload(BaseModel):
    ma_dm: Optional[str] = None
    ten_dm: str
    danh_muc_cha: Optional[str] = None


@router.get("")
def list_categories(user=Depends(get_current_user)):
    return dal.get_all()


@router.post("")
def create_category(body: DanhMucPayload, user=Depends(require_roles(["Quản lý"]))):
    ma_dm = (body.ma_dm or "").strip().upper()
    ten_dm = body.ten_dm.strip()
    if not ma_dm or not ten_dm:
        raise HTTPException(status_code=400, detail="Vui lòng nhập đầy đủ Mã danh mục và Tên danh mục.")
    if dal.get_by_id(ma_dm):
        raise HTTPException(status_code=400, detail=f"Mã danh mục '{ma_dm}' đã tồn tại.")
    dal.create(ma_dm, ten_dm, body.danh_muc_cha)
    return dal.get_by_id(ma_dm)


@router.put("/{ma_dm}")
def update_category(ma_dm: str, body: DanhMucPayload, user=Depends(require_roles(["Quản lý"]))):
    if not dal.get_by_id(ma_dm):
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục.")
    if body.danh_muc_cha == ma_dm:
        raise HTTPException(status_code=400, detail="Danh mục cha không thể là chính nó.")
    dal.update(ma_dm, body.ten_dm.strip(), body.danh_muc_cha)
    return dal.get_by_id(ma_dm)


@router.delete("/{ma_dm}")
def delete_category(ma_dm: str, user=Depends(require_roles(["Quản lý"]))):
    if not dal.get_by_id(ma_dm):
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục.")
    if dal.count_products(ma_dm) > 0:
        raise HTTPException(status_code=400, detail="Không thể xóa danh mục đang có sản phẩm.")
    dal.delete(ma_dm)
    return {"message": "Đã xóa danh mục thành công."}
