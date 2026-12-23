from fastapi import APIRouter, Depends, HTTPException, Query

from backend.bll.auth_bll import require_roles
from backend.bll.thongke_bll import ThongKeBLL

router = APIRouter(prefix="/api/thongke", tags=["Thống kê & Báo cáo"])


@router.get("/overview")
def get_thong_ke(
    from_date: str = Query(""),
    to_date: str = Query(""),
    current_user=Depends(require_roles(["Quản lý"])),
):
    try:
        return ThongKeBLL().lay_bao_cao_tong_hop(from_date=from_date, to_date=to_date)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/reset-demo")
def reset_demo(current_user=Depends(require_roles(["Quản lý"]))):
    return ThongKeBLL().khoi_phuc_du_lieu_mau()
