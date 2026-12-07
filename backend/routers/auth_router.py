from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from backend.bll.auth_bll import AuthBLL, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Xác thực & Phân quyền"])


class LoginRequest(BaseModel):
    ten_dang_nhap: str
    mat_khau: str


@router.post("/login")
def login(body: LoginRequest):
    try:
        return AuthBLL().login(body.ten_dang_nhap, body.mat_khau)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/me")
def get_me(current_user=Depends(get_current_user)):
    return current_user
