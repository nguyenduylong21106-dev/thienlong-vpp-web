from datetime import datetime, timedelta
from typing import Any, Dict
from backend.dal.thongke_dal import ThongKeDAL


class ThongKeBLL:
    def __init__(self):
        self.dal = ThongKeDAL()

    def lay_bao_cao(self, from_date: str = "", to_date: str = "") -> Dict[str, Any]:
        today = datetime.now().date()
        if not to_date:
            to_date = today.strftime("%Y-%m-%d")
        if not from_date:
            from_date = (today - timedelta(days=30)).strftime("%Y-%m-%d")

        try:
            d1 = datetime.strptime(from_date, "%Y-%m-%d").date()
            d2 = datetime.strptime(to_date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError("Định dạng ngày không hợp lệ (YYYY-MM-DD).")

        if d1 > d2:
            raise ValueError("Khoảng thời gian không hợp lệ: Từ ngày không được lớn hơn Đến ngày.")

        return {
            "range": {"from_date": from_date, "to_date": to_date},
            "summary": self.dal.get_summary(from_date, to_date),
            "daily_revenue": self.dal.get_daily_revenue(from_date, to_date),
            "top_products": self.dal.get_top_products(from_date, to_date),
            "category_revenue": self.dal.get_category_revenue(from_date, to_date),
            "inventory_movement": self.dal.get_inventory_movement(from_date, to_date),
        }
