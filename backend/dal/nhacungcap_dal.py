from typing import Any, Dict, List, Optional
from backend.dal.database import execute_modify, execute_one, execute_query


class NhaCungCapDAL:
    def get_all(self) -> List[Dict[str, Any]]:
        return execute_query(
            "SELECT MaNCC, TenNCC, SoDienThoai, DiaChi FROM NhaCungCap ORDER BY MaNCC ASC"
        )

    def get_by_id(self, ma_ncc: str) -> Optional[Dict[str, Any]]:
        return execute_one(
            "SELECT MaNCC, TenNCC, SoDienThoai, DiaChi FROM NhaCungCap WHERE MaNCC = %s",
            (ma_ncc,),
        )

    def create(self, ma_ncc: str, ten_ncc: str, so_dien_thoai: str, dia_chi: str) -> None:
        execute_modify(
            "INSERT INTO NhaCungCap (MaNCC, TenNCC, SoDienThoai, DiaChi) VALUES (%s, %s, %s, %s)",
            (ma_ncc, ten_ncc, so_dien_thoai, dia_chi),
        )

    def update(self, ma_ncc: str, ten_ncc: str, so_dien_thoai: str, dia_chi: str) -> None:
        execute_modify(
            "UPDATE NhaCungCap SET TenNCC = %s, SoDienThoai = %s, DiaChi = %s WHERE MaNCC = %s",
            (ten_ncc, so_dien_thoai, dia_chi, ma_ncc),
        )

    def count_imports(self, ma_ncc: str) -> int:
        row = execute_one("SELECT COUNT(*) AS cnt FROM PhieuNhap WHERE MaNCC = %s", (ma_ncc,))
        return int(row["cnt"]) if row else 0

    def delete(self, ma_ncc: str) -> None:
        execute_modify("DELETE FROM NhaCungCap WHERE MaNCC = %s", (ma_ncc,))
