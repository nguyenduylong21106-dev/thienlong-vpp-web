from typing import Any, Dict, List, Optional
from backend.dal.database import execute_modify, execute_one, execute_query


class NhanVienDAL:
    def get_all(self) -> List[Dict[str, Any]]:
        return execute_query(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, TrangThai FROM NhanVien ORDER BY MaNV ASC"
        )

    def get_by_id(self, ma_nv: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai FROM NhanVien WHERE MaNV = %s",
            (ma_nv,),
        )

    def get_by_username(self, ten_dang_nhap: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            "SELECT MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai "
            "FROM NhanVien WHERE LOWER(TenDangNhap) = LOWER(%s)",
            (ten_dang_nhap,),
        )

    def create(
        self,
        ma_nv: str,
        ten_nv: str,
        chuc_vu: str,
        ten_dang_nhap: str,
        mat_khau_hash: str,
        trang_thai: bool = True,
    ) -> None:
        execute_modify(
            "INSERT INTO NhanVien (MaNV, TenNV, ChucVu, TenDangNhap, MatKhau, TrangThai) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (ma_nv, ten_nv, chuc_vu, ten_dang_nhap, mat_khau_hash, trang_thai),
        )

    def update(self, ma_nv: str, ten_nv: str, chuc_vu: str) -> None:
        execute_modify(
            "UPDATE NhanVien SET TenNV = %s, ChucVu = %s WHERE MaNV = %s",
            (ten_nv, chuc_vu, ma_nv),
        )

    def update_password(self, ma_nv: str, mat_khau_hash: str) -> None:
        execute_modify(
            "UPDATE NhanVien SET MatKhau = %s WHERE MaNV = %s",
            (mat_khau_hash, ma_nv),
        )

    def set_status(self, ma_nv: str, trang_thai: bool) -> None:
        execute_modify(
            "UPDATE NhanVien SET TrangThai = %s WHERE MaNV = %s",
            (trang_thai, ma_nv),
        )
