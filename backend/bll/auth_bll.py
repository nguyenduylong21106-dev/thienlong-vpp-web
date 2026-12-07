from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.config import JWT_ALGORITHM, JWT_EXPIRE_HOURS, JWT_SECRET
from backend.dal.database import verify_password
from backend.dal.nhanvien_dal import NhanVienDAL

security_scheme = HTTPBearer(auto_error=False)


class AuthBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Xác thực mật khẩu PBKDF2, cấp phát JWT và phân quyền."""

    def __init__(self):
        self.nv_dal = NhanVienDAL()

    def login(self, ten_dang_nhap: str, mat_khau: str) -> Dict[str, Any]:
        username = (ten_dang_nhap or "").strip()
        password = mat_khau or ""
        if not username or not password:
            raise ValueError("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.")

        nv = self.nv_dal.get_by_username(username)
        if not nv or not verify_password(password, nv["matkhau"]):
            raise ValueError("Tên đăng nhập hoặc mật khẩu không đúng.")

        if not bool(nv.get("trangthai", True)):
            raise PermissionError("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ Quản lý.")

        now = datetime.now(timezone.utc)
        payload = {
            "sub": nv["manv"],
            "ten_dang_nhap": nv["tendangnhap"],
            "ten_nv": nv["tennv"],
            "chuc_vu": nv["chucvu"],
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
        }
        token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "manv": nv["manv"],
                "tennv": nv["tennv"],
                "chucvu": nv["chucvu"],
                "tendangnhap": nv["tendangnhap"],
                "trangthai": True,
            },
        }

    def get_user_from_token(self, token: str) -> Dict[str, Any]:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        except jwt.ExpiredSignatureError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
            )
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Mã xác thực không hợp lệ.",
            )

        nv = self.nv_dal.get_by_id(payload.get("sub", ""))
        if not nv:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Tài khoản không tồn tại.",
            )
        if not bool(nv.get("trangthai", True)):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ Quản lý.",
            )
        return {
            "manv": nv["manv"],
            "tennv": nv["tennv"],
            "chucvu": nv["chucvu"],
            "tendangnhap": nv["tendangnhap"],
            "trangthai": True,
        }


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để tiếp tục.",
        )
    return AuthBLL().get_user_from_token(credentials.credentials)


def require_roles(allowed_roles: List[str]):
    def _checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if current_user.get("chucvu") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bạn không có quyền thực hiện chức năng này.",
            )
        return current_user

    return _checker
