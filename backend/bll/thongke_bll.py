from datetime import datetime, timedelta
from typing import Any, Dict, Tuple
from backend.dal.thongke_dal import ThongKeDAL


class ThongKeBLL:
    """Tầng xử lý nghiệp vụ (BLL) – Kiểm tra khoảng ngày báo cáo và tổng hợp số liệu."""

    def __init__(self):
        self.tk_dal = ThongKeDAL()

    def _validate_range(self, from_date: str, to_date: str) -> Tuple[str, str, str, str]:
        today = datetime.now().date()
        f_str = (from_date or "").strip() or (today - timedelta(days=30)).strftime("%Y-%m-%d")
        t_str = (to_date or "").strip() or today.strftime("%Y-%m-%d")

        try:
            d_from = datetime.strptime(f_str, "%Y-%m-%d").date()
            d_to = datetime.strptime(t_str, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError("Định dạng ngày không hợp lệ (yêu cầu YYYY-MM-DD).")

        if d_from > d_to:
            raise ValueError("Khoảng thời gian không hợp lệ: Từ ngày phải <= Đến ngày!")

        return f_str, t_str, f"{f_str} 00:00:00", f"{t_str} 23:59:59"

    def lay_bao_cao_tong_hop(self, from_date: str = "", to_date: str = "") -> Dict[str, Any]:
        f_str, t_str, from_ts, to_ts = self._validate_range(from_date, to_date)
        return {
            "from_date": f_str,
            "to_date": t_str,
            "overview": self.tk_dal.get_overview(from_ts, to_ts),
            "daily": self.tk_dal.get_daily_revenue_profit(from_ts, to_ts),
            "by_category": self.tk_dal.get_category_share(from_ts, to_ts),
            "top_products": self.tk_dal.get_top_products(from_ts, to_ts),
            "inventory_movement": self.tk_dal.get_inventory_movement(from_ts, to_ts),
        }

    def khoi_phuc_du_lieu_mau(self) -> Dict[str, str]:
        self.tk_dal.reset_standard_demo_data()
        return {"message": "Đã khôi phục bộ dữ liệu mẫu chuẩn báo cáo thành công."}
