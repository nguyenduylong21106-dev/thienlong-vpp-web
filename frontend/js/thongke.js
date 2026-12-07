let revenueChartInstance = null;
let categoryChartInstance = null;
let latestReportData = null;

function formatDateISO(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function initThongKeView() {
    if (!document.getElementById("tk-from").value) {
        setQuickRange(30);
    } else {
        loadThongKe();
    }
}

function setQuickRange(daysBack) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - daysBack);
    document.getElementById("tk-from").value = formatDateISO(start);
    document.getElementById("tk-to").value = formatDateISO(end);
    loadThongKe();
}

async function loadThongKe() {
    const fromDate = document.getElementById("tk-from").value;
    const toDate = document.getElementById("tk-to").value;
    if (fromDate && toDate && fromDate > toDate) {
        showToast("Khoảng thời gian không hợp lệ: Từ ngày phải <= Đến ngày!", "error");
        return;
    }
    try {
        const params = new URLSearchParams({ from_date: fromDate, to_date: toDate });
        const data = await apiRequest(`/api/thongke/overview?${params.toString()}`);
        latestReportData = data;
        const s = data.summary;

        document.getElementById("kpi-doanhthu").textContent = formatVND(s.doanh_thu);
        document.getElementById("kpi-hoadon").textContent = `${s.so_hoa_don} hóa đơn · ${s.tong_sp_ban} SP đã bán`;
        document.getElementById("kpi-loinhuan").textContent = formatVND(s.loi_nhuan);
        const margin = s.doanh_thu > 0 ? ((s.loi_nhuan / s.doanh_thu) * 100).toFixed(1) : "0.0";
        document.getElementById("kpi-bienln").textContent = `Biên lợi nhuận gộp: ${margin}%`;
        document.getElementById("kpi-tiennhap").textContent = formatVND(s.tong_tien_nhap);
        document.getElementById("kpi-phieunhap").textContent = `${s.so_phieu_nhap} phiếu nhập trong kỳ`;
        document.getElementById("kpi-saphet").textContent = s.sap_het_hang;
        document.getElementById("kpi-hethang").textContent = s.het_hang;
        document.getElementById("kpi-giatriton").textContent = `Giá trị tồn: ${formatVND(s.gia_tri_ton_kho)}`;

        renderRevenueChart(data.daily_revenue || []);
        renderCategoryChart(data.category_revenue || []);
        renderTopProductsTable(data.top_products || []);
        renderNXTTable(data.inventory_movement || []);
        if (s.so_hoa_don === 0 && s.so_phieu_nhap === 0) {
            showToast("Không có dữ liệu giao dịch phát sinh trong khoảng thời gian đã chọn.", "info");
        }
    } catch (err) {
        showToast(err.message, "error");
    }
}

function renderRevenueChart(daily) {
    const ctx = document.getElementById("chart-revenue");
    if (revenueChartInstance) revenueChartInstance.destroy();

    const labels = daily.map((d) => {
        const parts = String(d.ngay).split("-");
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d.ngay;
    });
    revenueChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
            labels: labels.length ? labels : ["Chưa có dữ liệu"],
            datasets: [
                {
                    label: "Doanh thu (VNĐ)",
                    data: daily.length ? daily.map((d) => Number(d.doanh_thu)) : [0],
                    backgroundColor: "rgba(0, 91, 172, 0.85)",
                    borderRadius: 8,
                    maxBarThickness: 38,
                },
                {
                    label: "Lợi nhuận (VNĐ)",
                    data: daily.length ? daily.map((d) => Number(d.loi_nhuan)) : [0],
                    type: "line",
                    borderColor: "#10B981",
                    backgroundColor: "rgba(16, 185, 129, 0.15)",
                    borderWidth: 3,
                    pointRadius: 4,
                    tension: 0.35,
                    fill: true,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "top" },
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: (v) => Number(v).toLocaleString("vi-VN") + " đ",
                    },
                },
            },
        },
    });
}

function renderCategoryChart(cats) {
    const ctx = document.getElementById("chart-category");
    if (categoryChartInstance) categoryChartInstance.destroy();

    categoryChartInstance = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels: cats.length ? cats.map((c) => c.tendm) : ["Chưa có dữ liệu"],
            datasets: [
                {
                    data: cats.length ? cats.map((c) => Number(c.doanh_thu)) : [1],
                    backgroundColor: ["#005BAC", "#0EA5E9", "#10B981", "#F59E0B", "#6366F1", "#EC4899"],
                    borderWidth: 2,
                    borderColor: "#FFFFFF",
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "62%",
            plugins: {
                legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } },
            },
        },
    });
}

function renderTopProductsTable(list) {
    const tbody = document.getElementById("tk-top-products");
    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="py-8 text-center text-slate-400">Không có dữ liệu bán hàng trong kỳ.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((p, idx) => `
        <tr class="hover:bg-slate-50">
            <td class="px-3 py-2.5">
                <div class="flex items-center gap-2">
                    <span class="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${idx < 3 ? "bg-[#005BAC] text-white" : "bg-slate-100 text-slate-600"}">${idx + 1}</span>
                    <div>
                        <div class="font-semibold text-slate-800 text-xs">${escapeHtml(p.tensp)}</div>
                        <div class="text-[11px] text-slate-400 font-mono">${escapeHtml(p.masp)}</div>
                    </div>
                </div>
            </td>
            <td class="px-3 py-2.5 text-right font-bold text-slate-700">${p.so_luong_ban} ${escapeHtml(p.donvitinh)}</td>
            <td class="px-3 py-2.5 text-right font-extrabold text-[#005BAC]">${formatVND(p.doanh_thu)}</td>
        </tr>`).join("");
}

function renderNXTTable(list) {
    const tbody = document.getElementById("tk-nxt-table");
    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400">Không có dữ liệu.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((p) => {
        const tonCuoi = p.ton_cuoi_ky ?? p.soluongton;
        const tonDau = p.ton_dau_ky ?? (Number(tonCuoi) - Number(p.tong_nhap || 0) + Number(p.tong_xuat || 0));
        return `
        <tr class="hover:bg-slate-50">
            <td class="px-3 py-2 font-mono text-xs font-bold text-[#005BAC]">${escapeHtml(p.masp)}</td>
            <td class="px-3 py-2 text-xs font-medium text-slate-800">${escapeHtml(p.tensp)}</td>
            <td class="px-2.5 py-2 text-right text-xs font-semibold text-slate-600">${tonDau}</td>
            <td class="px-2.5 py-2 text-right text-xs font-semibold text-emerald-700">+${p.tong_nhap}</td>
            <td class="px-2.5 py-2 text-right text-xs font-semibold text-amber-700">-${p.tong_xuat}</td>
            <td class="px-3 py-2 text-right text-xs font-extrabold ${tonCuoi === 0 ? "text-red-600" : (tonCuoi <= 10 ? "text-amber-600" : "text-slate-900")}">${tonCuoi}</td>
        </tr>`;
    }).join("");
}

function exportThongKeCSV() {
    if (!latestReportData) {
        showToast("Chưa có dữ liệu báo cáo để xuất.", "warning");
        return;
    }
    const nxt = latestReportData.inventory_movement || [];
    const headers = ["Mã SP", "Tên sản phẩm", "Danh mục", "ĐVT", "Giá nhập", "Giá bán", "Tồn đầu kỳ", "Nhập trong kỳ", "Xuất trong kỳ", "Tồn cuối kỳ"];
    const rows = nxt.map((p) => {
        const tonCuoi = p.ton_cuoi_ky ?? p.soluongton;
        const tonDau = p.ton_dau_ky ?? (Number(tonCuoi) - Number(p.tong_nhap || 0) + Number(p.tong_xuat || 0));
        return [p.masp, p.tensp, p.tendm || "", p.donvitinh, p.gianhap, p.dongia, tonDau, p.tong_nhap, p.tong_xuat, tonCuoi];
    });
    exportToExcelCSV(`BaoCao_NXT_${latestReportData.range.from_date}_den_${latestReportData.range.to_date}.csv`, headers, rows);
    showToast("Đã xuất tệp báo cáo Nhập - Xuất - Tồn (.csv) thành công!", "success");
}
