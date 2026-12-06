from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.dal.database import USE_POSTGRES, seed_initial_data
from backend.routers import (
    auth_router,
    banhang_router,
    danhmuc_router,
    kho_router,
    nhacungcap_router,
    nhanvien_router,
    sanpham_router,
    thongke_router,
)

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_initial_data()
    yield


app = FastAPI(
    title="Hệ thống Quản lý Kho và Bán hàng - VPP Thiên Long",
    description="Ứng dụng Web kiến trúc 3 lớp (Presentation - BLL - DAL) cho cửa hàng văn phòng phẩm Thiên Long (Nhóm 16 - HaUI).",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(danhmuc_router.router)
app.include_router(sanpham_router.router)
app.include_router(nhacungcap_router.router)
app.include_router(nhanvien_router.router)
app.include_router(kho_router.router)
app.include_router(banhang_router.router)
app.include_router(thongke_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "database": "PostgreSQL" if USE_POSTGRES else "SQLite"}


app.mount("/css", StaticFiles(directory=FRONTEND_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=FRONTEND_DIR / "js"), name="js")


@app.get("/")
def serve_index():
    return FileResponse(FRONTEND_DIR / "index.html")
