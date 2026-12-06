from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.config import JWT_ALGORITHM, JWT_EXPIRE_HOURS, JWT_SECRET
from backend.dal.database import verify_password
from backend.dal.nhanvien_dal import NhanVienDAL

security = HTTPBearer(auto_error=False)
nv_dal = NhanVienDAL()


class AuthBLL:
    def login(self, username: str, password: str) -> Dict[str, Any]:
        if not username or not username.strip() or not password:
            raise ValueError("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.")

        user = nv_dal.get_by_username(username.strip())
        if not user or not verify_password(password, user["matkhau"]):
            raise ValueError("Tên đăng nhập hoặc mật khẩu không đúng.")

        if not bool(user["trangthai"]):
            raise ValueError("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ Quản lý.")

        payload = {
            "sub": user["manv"],
            "username": user["tendangnhap"],
            "name": user["tennv"],
            "role": user["chucvu"],
            "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS),
        }
        token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "manv": user["manv"],
                "tennv": user["tennv"],
                "chucvu": user["chucvu"],
                "tendangnhap": user["tendangnhap"],
            },
        }


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Chưa đăng nhập hệ thống.")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = nv_dal.get_by_id(payload["sub"])
        if not user or not bool(user["trangthai"]):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token xác thực không hợp lệ.")


def require_roles(allowed_roles: List[str]):
    def dependency(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if current_user["chucvu"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Chức vụ '{current_user['chucvu']}' không có quyền thực hiện chức năng này.",
            )
        return current_user
    return dependency
