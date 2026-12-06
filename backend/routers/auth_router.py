from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.bll.auth_bll import AuthBLL, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Xác thực"])
auth_bll = AuthBLL()


class LoginRequest(BaseModel):
    ten_dang_nhap: str
    mat_khau: str


@router.post("/login")
def login(body: LoginRequest):
    try:
        return auth_bll.login(body.ten_dang_nhap, body.mat_khau)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/me")
def me(current_user=Depends(get_current_user)):
    return {"user": current_user}
