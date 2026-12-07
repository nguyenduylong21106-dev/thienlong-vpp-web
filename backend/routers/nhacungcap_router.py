from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.bll.auth_bll import require_roles
from backend.bll.nhacungcap_bll import NhaCungCapBLL

router = APIRouter(prefix="/api/nhacungcap", tags=["Quản lý Nhà cung cấp"])


class NhaCungCapCreate(BaseModel):
    ma_ncc: str
    ten_ncc: str
    so_dien_thoai: str
    dia_chi: str


class NhaCungCapUpdate(BaseModel):
    ten_ncc: str
    so_dien_thoai: str
    dia_chi: str


@router.get("")
def list_nha_cung_cap(
    current_user=Depends(require_roles(["Quản lý", "Nhân viên kho"])),
):
    """Quản lý và Nhân viên kho được tra cứu danh sách NCC (chọn khi lập phiếu nhập)."""
    return NhaCungCapBLL().lay_danh_sach()


@router.post("")
def create_nha_cung_cap(
    body: NhaCungCapCreate,
    current_user=Depends(require_roles(["Quản lý"])),
):
    """Chỉ Quản lý có quyền thêm mới Nhà cung cấp (theo mục 2.2 báo cáo)."""
    try:
        return NhaCungCapBLL().them_nha_cung_cap(
            body.ma_ncc, body.ten_ncc, body.so_dien_thoai, body.dia_chi
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/{ma_ncc}")
def update_nha_cung_cap(
    ma_ncc: str,
    body: NhaCungCapUpdate,
    current_user=Depends(require_roles(["Quản lý"])),
):
    """Chỉ Quản lý có quyền cập nhật Nhà cung cấp (theo mục 2.2 báo cáo)."""
    try:
        return NhaCungCapBLL().cap_nhat_nha_cung_cap(
            ma_ncc, body.ten_ncc, body.so_dien_thoai, body.dia_chi
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.delete("/{ma_ncc}")
def delete_nha_cung_cap(
    ma_ncc: str,
    current_user=Depends(require_roles(["Quản lý"])),
):
    """Chỉ Quản lý có quyền xóa Nhà cung cấp (chặn xóa nếu đã có phiếu nhập)."""
    try:
        NhaCungCapBLL().xoa_nha_cung_cap(ma_ncc)
        return {"message": f"Đã xóa nhà cung cấp '{ma_ncc}' thành công."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
