from typing import Any, Dict, List, Optional
from backend.dal.database import execute_non_query, execute_one, execute_query


class NhaCungCapDAL:
    def get_all(self, search: str = "") -> List[Dict[str, Any]]:
        sql = """
        SELECT ncc.MaNCC, ncc.TenNCC, ncc.SoDienThoai, ncc.DiaChi,
               (SELECT COUNT(*) FROM PhieuNhap pn WHERE pn.MaNCC = ncc.MaNCC) AS SoPhieuNhap
        FROM NhaCungCap ncc
        WHERE 1=1
        """
        params: List[Any] = []
        if search:
            sql += " AND (LOWER(ncc.MaNCC) LIKE %s OR LOWER(ncc.TenNCC) LIKE %s OR ncc.SoDienThoai LIKE %s)"
            kw = f"%{search.strip().lower()}%"
            params.extend([kw, kw, kw])
        sql += " ORDER BY ncc.MaNCC ASC"
        return execute_query(sql, tuple(params))

    def get_by_id(self, ma_ncc: str) -> Optional[Dict[str, Any]]:
        return execute_one("SELECT MaNCC, TenNCC, SoDienThoai, DiaChi FROM NhaCungCap WHERE MaNCC = %s", (ma_ncc,))

    def create(self, ma_ncc: str, ten_ncc: str, sdt: str, dia_chi: str) -> None:
        execute_non_query(
            "INSERT INTO NhaCungCap (MaNCC, TenNCC, SoDienThoai, DiaChi) VALUES (%s, %s, %s, %s)",
            (ma_ncc, ten_ncc, sdt, dia_chi),
        )

    def update(self, ma_ncc: str, ten_ncc: str, sdt: str, dia_chi: str) -> int:
        return execute_non_query(
            "UPDATE NhaCungCap SET TenNCC = %s, SoDienThoai = %s, DiaChi = %s WHERE MaNCC = %s",
            (ten_ncc, sdt, dia_chi, ma_ncc),
        )

    def delete(self, ma_ncc: str) -> int:
        return execute_non_query("DELETE FROM NhaCungCap WHERE MaNCC = %s", (ma_ncc,))

    def has_imports(self, ma_ncc: str) -> bool:
        row = execute_one("SELECT COUNT(*) AS cnt FROM PhieuNhap WHERE MaNCC = %s", (ma_ncc,))
        return (int(row["cnt"]) if row else 0) > 0
