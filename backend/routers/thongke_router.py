from fastapi import APIRouter, Depends, HTTPException
from backend.bll.auth_bll import require_roles
from backend.bll.thongke_bll import ThongKeBLL

router = APIRouter(prefix="/api/thongke", tags=["Thống kê báo cáo"])
bll = ThongKeBLL()


@router.get("/overview")
def get_report(from_date: str = "", to_date: str = "", user=Depends(require_roles(["Quản lý"]))):
    try:
        return bll.lay_bao_cao(from_date=from_date, to_date=to_date)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
