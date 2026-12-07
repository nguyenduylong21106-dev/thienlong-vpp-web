from typing import Any, Dict, List, Optional
from backend.dal.database import execute_modify, execute_one, execute_query


class DanhMucDAL:
    def get_all(self) -> List[Dict[str, Any]]:
        sql = """
            SELECT dm.MaDM, dm.TenDM, dm.DanhMucCha,
                   COUNT(sp.MaSP) AS so_sp
            FROM DanhMuc dm
            LEFT JOIN SanPham sp ON sp.MaDM = dm.MaDM
            GROUP BY dm.MaDM, dm.TenDM, dm.DanhMucCha
            ORDER BY dm.MaDM ASC
        """
        return execute_query(sql)

    def get_by_id(self, ma_dm: str) -> Optional[Dict[str, Any]]:
        return execute_one("SELECT MaDM, TenDM, DanhMucCha FROM DanhMuc WHERE MaDM = %s", (ma_dm,))

    def create(self, ma_dm: str, ten_dm: str, danh_muc_cha: Optional[str] = None) -> None:
        execute_modify(
            "INSERT INTO DanhMuc (MaDM, TenDM, DanhMucCha) VALUES (%s, %s, %s)",
            (ma_dm, ten_dm, danh_muc_cha or None),
        )

    def update(self, ma_dm: str, ten_dm: str, danh_muc_cha: Optional[str] = None) -> None:
        execute_modify(
            "UPDATE DanhMuc SET TenDM = %s, DanhMucCha = %s WHERE MaDM = %s",
            (ten_dm, danh_muc_cha or None, ma_dm),
        )

    def count_products(self, ma_dm: str) -> int:
        row = execute_one("SELECT COUNT(*) AS cnt FROM SanPham WHERE MaDM = %s", (ma_dm,))
        return int(row["cnt"]) if row else 0

    def count_children(self, ma_dm: str) -> int:
        row = execute_one("SELECT COUNT(*) AS cnt FROM DanhMuc WHERE DanhMucCha = %s", (ma_dm,))
        return int(row["cnt"]) if row else 0

    def delete(self, ma_dm: str) -> None:
        execute_modify("DELETE FROM DanhMuc WHERE MaDM = %s", (ma_dm,))
