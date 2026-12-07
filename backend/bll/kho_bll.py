from typing import Any, Dict, List
from backend.dal.phieunhap_dal import PhieuNhapDAL
from backend.dal.sanpham_dal import SanPhamDAL


class KhoBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Kiểm soát tồn kho và Lập phiếu nhập kho."""

    def __init__(self):
        self.sp_dal = SanPhamDAL()
        self.pn_dal = PhieuNhapDAL()

    def lay_ton_kho(self, search: str = "", ma_dm: str = "", stock_status: str = "") -> Dict[str, Any]:
        all_products = self.sp_dal.get_all()
        filtered = self.sp_dal.get_all(search=search, ma_dm=ma_dm, stock_status=stock_status)

        tong_mat_hang = len(all_products)
        sap_het = sum(1 for p in all_products if 0 < int(p["soluongton"]) <= 10)
        het_hang = sum(1 for p in all_products if int(p["soluongton"]) == 0)
        tong_gia_tri = sum(int(p["soluongton"]) * float(p["gianhap"]) for p in all_products)

        return {
            "summary": {
                "tong_mat_hang": tong_mat_hang,
                "sap_het": sap_het,
                "het_hang": het_hang,
                "tong_gia_tri": tong_gia_tri,
            },
            "items": filtered,
        }

    def lay_ma_phieu_nhap_moi(self) -> str:
        return self.pn_dal.generate_next_id()

    def tao_phieu_nhap(
        self,
        ma_nv: str,
        ma_ncc: str,
        ghi_chu: str,
        items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        ma_ncc = (ma_ncc or "").strip()
        if not ma_ncc:
            raise ValueError("Vui lòng chọn Nhà cung cấp trước khi lưu phiếu nhập.")
        if not items:
            raise ValueError("Phiếu nhập phải có ít nhất một dòng sản phẩm.")

        merged: Dict[str, Dict[str, Any]] = {}
        for item in items:
            ma_sp = str(item.get("ma_sp", "")).strip()
            sl = int(item.get("so_luong_nhap", 0))
            dg = float(item.get("don_gia_nhap", 0))
            if not ma_sp:
                raise ValueError("Mã sản phẩm không được để trống.")
            if sl <= 0:
                raise ValueError(f"Số lượng nhập của sản phẩm '{ma_sp}' phải lớn hơn 0.")
            if dg <= 0:
                raise ValueError(f"Đơn giá nhập của sản phẩm '{ma_sp}' phải lớn hơn 0.")

            if ma_sp in merged:
                merged[ma_sp]["so_luong_nhap"] += sl
                merged[ma_sp]["don_gia_nhap"] = dg
            else:
                merged[ma_sp] = {
                    "ma_sp": ma_sp,
                    "so_luong_nhap": sl,
                    "don_gia_nhap": dg,
                }

        ma_pn = self.pn_dal.generate_next_id()
        return self.pn_dal.create_import_transaction(
            ma_pn=ma_pn,
            ma_nv=ma_nv,
            ma_ncc=ma_ncc,
            ghi_chu=(ghi_chu or "").strip(),
            items=list(merged.values()),
        )

    def lay_lich_su_phieu_nhap(self, search: str = "") -> List[Dict[str, Any]]:
        return self.pn_dal.get_all(search=search)

    def lay_chi_tiet_phieu_nhap(self, ma_pn: str) -> Dict[str, Any]:
        detail = self.pn_dal.get_detail(ma_pn)
        if not detail:
            raise ValueError(f"Không tìm thấy phiếu nhập '{ma_pn}'.")
        return detail
