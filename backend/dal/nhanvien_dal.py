from typing import Any, Dict, List, Optional
from backend.dal.database import execute_non_query, execute_one, execute_query


class NhanVienDAL:
    def get_by_username(self, username: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai FROM NhanVien WHERE LOWER(TenDangNhap) = LOWER(%s)",
            (username,),
        )

    def get_by_id(self, ma_nv: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, TrangThai FROM NhanVien WHERE MaNV = %s",
            (ma_nv,),
        )

    def get_all(self) -> List[Dict[str, Any]]:
        return execute_query(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, TrangThai FROM NhanVien ORDER BY MaNV ASC"
        )

    def create(self, ma_nv: str, ten_nv: str, chuc_vu: str, username: str, password_hash: str) -> None:
        execute_non_query(
            "INSERT INTO NhanVien (MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai) VALUES (%s, %s, %s, %s, %s, %s)",
            (ma_nv, ten_nv, chuc_vu, username, password_hash, True),
        )

    def update(self, ma_nv: str, ten_nv: str, chuc_vu: str, trang_thai: bool, password_hash: Optional[str] = None) -> int:
        if password_hash:
            return execute_non_query(
                "UPDATE NhanVien SET TenNV = %s, ChucVu = %s, TrangThai = %s, MatKhau = %s WHERE MaNV = %s",
                (ten_nv, chuc_vu, trang_thai, password_hash, ma_nv),
            )
        return execute_non_query(
            "UPDATE NhanVien SET TenNV = %s, ChucVu = %s, TrangThai = %s WHERE MaNV = %s",
            (ten_nv, chuc_vu, trang_thai, ma_nv),
        )

    def toggle_status(self, ma_nv: str, trang_thai: bool) -> int:
        return execute_non_query("UPDATE NhanVien SET TrangThai = %s WHERE MaNV = %s", (trang_thai, ma_nv))
