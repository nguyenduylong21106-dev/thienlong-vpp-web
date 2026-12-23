let chartRevenueInstance = null;
let chartCategoryInstance = null;
let lastThongKeData = null;

function formatISODate(d) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function initThongKeView() {
    const fromEl = document.getElementById('tk-from');
    const toEl = document.getElementById('tk-to');
    if (fromEl && toEl && (!fromEl.value || !toEl.value)) {
        setQuickRange(30);
    } else {
        loadThongKe();
    }
}

function setQuickRange(days) {
    const today = new Date();
    const from = new Date();
    from.setDate(today.getDate() - days);
    document.getElementById('tk-from').value = formatISODate(from);
    document.getElementById('tk-to').value = formatISODate(today);
    loadThongKe();
}

async function loadThongKe() {
    const fromDate = document.getElementById('tk-from')?.value || '';
    const toDate = document.getElementById('tk-to')?.value || '';

    if (fromDate && toDate && fromDate > toDate) {
        showToast('Khoảng thời gian không hợp lệ: Từ ngày phải <= Đến ngày!', 'error');
        return;
    }

    try {
        const data = await apiRequest(`/api/thongke/overview?from_date=${encodeURIComponent(fromDate)}&to_date=${encodeURIComponent(toDate)}`);
        lastThongKeData = data;
        const ov = data.overview || {};

        document.getElementById('kpi-doanhthu').textContent = formatVND(ov.tong_doanh_thu);
        document.getElementById('kpi-hoadon').textContent = `${ov.so_hoa_don || 0} hóa đơn · ${ov.tong_sp_ban || 0} SP đã bán`;
        document.getElementById('kpi-loinhuan').textContent = formatVND(ov.loi_nhuan_gop);
        document.getElementById('kpi-bienln').textContent = `Biên lợi nhuận gộp: ${ov.bien_loi_nhuan || 0}%`;
        document.getElementById('kpi-tiennhap').textContent = formatVND(ov.tong_tien_nhap);
        document.getElementById('kpi-phieunhap').textContent = `${ov.so_phieu_nhap || 0} phiếu nhập trong kỳ`;
        document.getElementById('kpi-saphet').textContent = ov.sap_het || 0;
        document.getElementById('kpi-hethang').textContent = ov.het_hang || 0;
        document.getElementById('kpi-giatriton').textContent = `Giá trị tồn: ${formatVND(ov.gia_tri_ton)}`;

        renderRevenueProfitChart(data.daily || []);
        renderCategoryChart(data.by_category || []);
        renderTopProductsTable(data.top_products || []);
        renderNXTTable(data.inventory_movement || []);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderRevenueProfitChart(daily) {
    const canvas = document.getElementById('chart-revenue');
    if (!canvas) return;
    if (chartRevenueInstance) chartRevenueInstance.destroy();

    const labels = daily.map((d) => {
        const p = String(d.ngay || '').split('-');
        return p.length === 3 ? `${p[2]}/${p[1]}` : d.ngay;
    });
    const revData = daily.map((d) => Math.round(Number(d.doanh_thu) || 0));
    const profData = daily.map((d) => Math.round(Number(d.loi_nhuan) || 0));

    chartRevenueInstance = new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    type: 'bar',
                    label: 'Doanh thu (VNĐ)',
                    data: revData,
                    backgroundColor: '#005BAC',
                    borderRadius: 6,
                    maxBarThickness: 38,
                    order: 2,
                },
                {
                    type: 'line',
                    label: 'Lợi nhuận (VNĐ)',
                    data: profData,
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.14)',
                    borderWidth: 2.5,
                    tension: 0.35,
                    fill: true,
                    pointRadius: 4,
                    pointBackgroundColor: '#10B981',
                    order: 1,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'top' },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${formatVND(ctx.raw)}`,
                    },
                },
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: (v) => formatVND(v),
                    },
                },
            },
        },
    });
}

function renderCategoryChart(byCat) {
    const canvas = document.getElementById('chart-category');
    if (!canvas) return;
    if (chartCategoryInstance) chartCategoryInstance.destroy();

    const colors = ['#005BAC', '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];
    const labels = byCat.map((c) => c.tendm);
    const values = byCat.map((c) => Math.round(Number(c.doanh_thu) || 0));

    chartCategoryInstance = new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['Chưa có doanh thu'],
            datasets: [{
                data: values.length ? values : [1],
                backgroundColor: values.length ? colors.slice(0, values.length) : ['#E2E8F0'],
                borderWidth: 2,
                borderColor: '#FFFFFF',
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => values.length ? `${ctx.label}: ${formatVND(ctx.raw)}` : 'Chưa có dữ liệu',
                    },
                },
            },
        },
    });
}

function renderTopProductsTable(list) {
    const tbody = document.getElementById('tk-top-products');
    if (!tbody) return;
    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="px-3 py-6 text-center text-slate-400">Chưa có giao dịch trong kỳ báo cáo.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((it, idx) => `
        <tr class="hover:bg-slate-50">
            <td class="px-3 py-2.5">
                <div class="flex items-center gap-2">
                    <span class="w-5 h-5 rounded-full bg-blue-50 text-[#005BAC] text-[11px] font-extrabold flex items-center justify-center shrink-0">${idx + 1}</span>
                    <div>
                        <div class="font-semibold text-slate-800 leading-tight">${escapeHtml(it.tensp)}</div>
                        <div class="text-[11px] text-slate-400">${escapeHtml(it.masp)}</div>
                    </div>
                </div>
            </td>
            <td class="px-3 py-2.5 text-right font-semibold text-slate-700 whitespace-nowrap">${it.da_ban} ${escapeHtml(it.donvitinh)}</td>
            <td class="px-3 py-2.5 text-right font-bold text-[#005BAC] whitespace-nowrap">${formatVND(it.doanh_thu)}</td>
        </tr>
    `).join('');
}

function renderNXTTable(list) {
    const tbody = document.getElementById('tk-nxt-table');
    if (!tbody) return;
    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="px-3 py-6 text-center text-slate-400">Không có dữ liệu sản phẩm.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((it) => `
        <tr class="hover:bg-slate-50">
            <td class="px-3 py-2 font-bold text-[#005BAC]">${escapeHtml(it.masp)}</td>
            <td class="px-3 py-2 text-slate-800">${escapeHtml(it.tensp)}</td>
            <td class="px-2.5 py-2 text-right text-slate-600">${it.ton_dau}</td>
            <td class="px-2.5 py-2 text-right font-semibold text-emerald-600">+${it.nhap_ky}</td>
            <td class="px-2.5 py-2 text-right font-semibold text-red-600">-${it.xuat_ky}</td>
            <td class="px-3 py-2 text-right font-extrabold ${Number(it.ton_cuoi) === 0 ? 'text-red-600' : Number(it.ton_cuoi) <= 10 ? 'text-amber-600' : 'text-slate-900'}">${it.ton_cuoi}</td>
        </tr>
    `).join('');
}

function exportThongKeCSV() {
    if (!lastThongKeData || !lastThongKeData.inventory_movement) {
        showToast('Chưa có dữ liệu báo cáo để xuất.', 'warning');
        return;
    }
    const headers = ['Mã SP', 'Tên sản phẩm', 'ĐVT', 'Tồn đầu kỳ', 'Nhập trong kỳ', 'Xuất trong kỳ', 'Tồn cuối kỳ'];
    const rows = lastThongKeData.inventory_movement.map((r) => [
        r.masp, r.tensp, r.donvitinh, r.ton_dau, r.nhap_ky, r.xuat_ky, r.ton_cuoi,
    ]);
    const fname = `Bao_cao_NXT_${lastThongKeData.from_date}_den_${lastThongKeData.to_date}.csv`;
    exportToExcelCSV(fname, headers, rows);
    showToast('Đã xuất tệp báo cáo Nhập – Xuất – Tồn Excel (.csv)!', 'success');
}

async function resetStandardDemoData() {
    if (!confirm('Khôi phục toàn bộ dữ liệu về bộ dữ liệu mẫu chuẩn báo cáo (15 sản phẩm, 3 phiếu nhập, 8 hóa đơn)?')) {
        return;
    }
    try {
        const res = await apiRequest('/api/thongke/reset-demo', { method: 'POST' });
        showToast(res.message || 'Đã khôi phục dữ liệu mẫu chuẩn báo cáo!', 'success');
        await loadThongKe();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
