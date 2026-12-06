import os

DATABASE_URL = os.getenv("DATABASE_URL", "")
SQLITE_PATH = os.getenv("SQLITE_PATH", "qlvpp_thienlong.db")
JWT_SECRET = os.getenv("JWT_SECRET", "thienlong_vpp_secret_key_nhom16_haui_2026")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 12
LOW_STOCK_THRESHOLD = 10
