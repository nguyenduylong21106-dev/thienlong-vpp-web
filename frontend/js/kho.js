let khoCurrentTab = 'tonkho';
let khoTonKhoItems = [];
let khoAllProducts = [];
let khoImportItems = [];
let khoLastImportSlip = null;
let khoEventsBound = false;

async function initKhoView() {
    if (!khoEventsBound) {
        khoEventsBound = true;
        document.getElementById('kho-search')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadKhoTonKho();
        });
        document.getElementById('pn-history-search')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadPhieuNhapHistory();
        });
    }

    try {
        const categories = await apiRequest('/api/danhmuc');
        const catSel = document.getElementById('kho-cat-filter');
        if (catSel) {
            const prev = catSel.value;
            catSel.innerHTML = `<option value="">Tất cả danh mục</option>` +
                categories.map((c) => `<option value="${escapeHtml(c.madm)}">${escapeHtml(c.tendm)}</option>`).join('');
            catSel.value = prev;
        }
    } catch {}

    switchKhoTab(khoCurrentTab || 'tonkho');
}

function switchKhoTab(tabName) {
    khoCurrentTab = tabName;
    document.querySelectorAll('[data-kho-tab]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-kho-tab') === tabName);
    });
    ['tonkho', 'lapphieu', 'lichsu'].forEach((t) => {
        document.getElementById(`kho-tab-${t}`)?.classList.toggle('hidden', t !== tabName);
    });

    if (tabName === 'tonkho') loadKhoTonKho();
    if (tabName === 'lapphieu') initImportForm();
    if (tabName === 'lichsu') loadPhieuNhapHistory();
}

async function loadKhoTonKho() {
    const search = encodeURIComponent(document.getElementById('kho-search')?.value || '');
    const maDm = encodeURIComponent(document.getElementById('kho-cat-filter')?.value || '');
    const status = encodeURIComponent(document.getElementById('kho-status-filter')?.value || '');

    try {
        const data = await apiRequest(`/api/kho/tonkho?search=${search}&ma_dm=${maDm}&stock_status=${status}`);
        const sum = data.summary || {};
        khoTonKhoItems = data.items || [];

        document.getElementById('kho-sum-total').textContent = sum.tong_mat_hang || 0;
        document.getElementById('kho-sum-low').textContent = sum.sap_het || 0;
        document.getElementById('kho-sum-out').textContent = sum.het_hang || 0;
        document.getElementById('kho-sum-value').textContent = formatVND(sum.tong_gia_tri || 0);

        const tbody = document.getElementById('kho-tonkho-body');
        if (!khoTonKhoItems.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Không có sản phẩm nào phù hợp điều kiện lọc.</td></tr>`;
            return;
        }

        tbody.innerHTML = khoTonKhoItems.map((sp) => {
            const ton = Number(sp.soluongton) || 0;
            let rowBg = '';
            let badge = '';
            if (ton === 0) {
                rowBg = 'bg-red-50/40';
                badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">Hết hàng</span>`;
            } else if (ton <= 10) {
                rowBg = 'bg-amber-50/50';
                badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">Sắp hết</span>`;
            } else {
                badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Còn hàng</span>`;
            }

            return `
                <tr class="${rowBg} hover:bg-slate-50 transition">
                    <td class="px-4 py-3 font-bold text-[#005BAC]">${escapeHtml(sp.masp)}</td>
                    <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(sp.tensp)}</td>
                    <td class="px-4 py-3 text-slate-600">${escapeHtml(sp.tendm || sp.madm)}</td>
                    <td class="px-4 py-3 text-slate-500">${escapeHtml(sp.donvitinh)}</td>
                    <td class="px-4 py-3 text-right font-semibold">${formatVND(sp.gianhap)}</td>
                    <td class="px-4 py-3 text-right font-extrabold ${ton === 0 ? 'text-red-600' : ton <= 10 ? 'text-amber-700' : 'text-slate-900'}">${ton}</td>
                    <td class="px-4 py-3 text-center">${badge}</td>
                    <td class="px-4 py-3 text-center">
                        <button onclick="quickImportProduct('${escapeHtml(sp.masp)}')" class="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-xs font-bold transition">
                            <i class="fa-solid fa-plus mr-1"></i>Nhập
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function exportTonKhoCSV() {
    if (!khoTonKhoItems.length) {
        showToast('Không có dữ liệu tồn kho để xuất.', 'warning');
        return;
    }
    const headers = ['Mã SP', 'Tên sản phẩm', 'Danh mục', 'ĐVT', 'Giá nhập (VNĐ)', 'Giá bán (VNĐ)', 'Số lượng tồn', 'Trạng thái'];
    const rows = khoTonKhoItems.map((sp) => {
        const ton = Number(sp.soluongton) || 0;
        const st = ton === 0 ? 'Hết hàng' : ton <= 10 ? 'Sắp hết' : 'Còn hàng';
        return [sp.masp, sp.tensp, sp.tendm || sp.madm, sp.donvitinh, sp.gianhap, sp.dongia, ton, st];
    });
    const today = new Date().toISOString().slice(0, 10);
    exportToExcelCSV(`Bao_cao_ton_kho_${today}.csv`, headers, rows);
    showToast('Đã xuất tệp báo cáo tồn kho Excel (.csv)!', 'success');
}

async function quickImportProduct(maSp) {
    switchKhoTab('lapphieu');
    await initImportForm(maSp);
}

async function initImportForm(preselectMaSp = '') {
    const user = getCurrentUser();
    const now = new Date();
    document.getElementById('pn-ngaylap').value = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;
    document.getElementById('pn-nhanvien').value = user ? user.tennv : '';

    try {
        const [nextRes, suppliers, products] = await Promise.all([
            apiRequest('/api/kho/phieunhap/next-id'),
            apiRequest('/api/nhacungcap'),
            apiRequest('/api/sanpham'),
        ]);

        document.getElementById('pn-mapn').value = `${nextRes.mapn} (tự sinh)`;

        const nccSel = document.getElementById('pn-ncc');
        const prevNcc = nccSel.value;
        nccSel.innerHTML = `<option value="">-- Chọn nhà cung cấp --</option>` +
            suppliers.map((n) => `<option value="${escapeHtml(n.mancc)}">${escapeHtml(n.tenncc)} (${escapeHtml(n.mancc)})</option>`).join('');
        if (prevNcc) nccSel.value = prevNcc;

        khoAllProducts = products || [];
        document.getElementById('pn-sp-search').value = '';
        filterImportProductOptions(preselectMaSp);
        renderImportItems();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function filterImportProductOptions(preselectMaSp = '') {
    const kw = (document.getElementById('pn-sp-search')?.value || '').trim().toLowerCase();
    const sel = document.getElementById('pn-sp-select');
    if (!sel) return;

    const filtered = khoAllProducts.filter((sp) => {
        if (!kw) return true;
        return (sp.masp || '').toLowerCase().includes(kw) || (sp.tensp || '').toLowerCase().includes(kw);
    });

    if (!filtered.length) {
        sel.innerHTML = `<option value="">Không tìm thấy sản phẩm...</option>`;
        return;
    }

    sel.innerHTML = filtered.map((sp) =>
        `<option value="${escapeHtml(sp.masp)}">${escapeHtml(sp.masp)} — ${escapeHtml(sp.tensp)} (Tồn: ${sp.soluongton})</option>`
    ).join('');

    if (preselectMaSp && filtered.some((p) => p.masp === preselectMaSp)) {
        sel.value = preselectMaSp;
    }
    onImportProductSelect();
}

function onImportProductSelect() {
    const maSp = document.getElementById('pn-sp-select')?.value;
    const sp = khoAllProducts.find((p) => p.masp === maSp);
    if (sp) {
        document.getElementById('pn-dongia').value = Math.round(Number(sp.gianhap) || 0);
    }
}

function addImportItem() {
    const maSp = document.getElementById('pn-sp-select')?.value;
    const sl = parseInt(document.getElementById('pn-sl')?.value || '0', 10);
    const dg = parseFloat(document.getElementById('pn-dongia')?.value || '0');

    const sp = khoAllProducts.find((p) => p.masp === maSp);
    if (!sp) {
        showToast('Vui lòng chọn một sản phẩm hợp lệ trong danh mục.', 'warning');
        return;
    }
    if (!Number.isInteger(sl) || sl <= 0) {
        showToast('Số lượng nhập phải là số nguyên lớn hơn 0.', 'warning');
        return;
    }
    if (isNaN(dg) || dg <= 0) {
        showToast('Đơn giá nhập phải lớn hơn 0.', 'warning');
        return;
    }

    const existing = khoImportItems.find((i) => i.masp === maSp);
    if (existing) {
        existing.so_luong_nhap += sl;
        existing.don_gia_nhap = dg;
    } else {
        khoImportItems.push({
            masp: sp.masp,
            tensp: sp.tensp,
            donvitinh: sp.donvitinh,
            so_luong_nhap: sl,
            don_gia_nhap: dg,
        });
    }
    renderImportItems();
}

function removeImportItem(maSp) {
    khoImportItems = khoImportItems.filter((i) => i.masp !== maSp);
    renderImportItems();
}

function renderImportItems() {
    const tbody = document.getElementById('pn-items-body');
    if (!tbody) return;

    if (!khoImportItems.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Chưa có dòng sản phẩm nào trong phiếu nhập.</td></tr>`;
    } else {
        tbody.innerHTML = khoImportItems.map((it, idx) => `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-2.5 text-slate-500">${idx + 1}</td>
                <td class="px-4 py-2.5 font-bold text-[#005BAC]">${escapeHtml(it.masp)}</td>
                <td class="px-4 py-2.5 font-medium text-slate-800">${escapeHtml(it.tensp)}</td>
                <td class="px-4 py-2.5 text-slate-500">${escapeHtml(it.donvitinh)}</td>
                <td class="px-4 py-2.5 text-right font-bold">${it.so_luong_nhap}</td>
                <td class="px-4 py-2.5 text-right">${formatVND(it.don_gia_nhap)}</td>
                <td class="px-4 py-2.5 text-right font-bold text-slate-900">${formatVND(it.so_luong_nhap * it.don_gia_nhap)}</td>
                <td class="px-4 py-2.5 text-center">
                    <button type="button" onclick="removeImportItem('${escapeHtml(it.masp)}')" class="text-slate-400 hover:text-red-600">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    const totalQty = khoImportItems.reduce((a, b) => a + b.so_luong_nhap, 0);
    const totalMoney = khoImportItems.reduce((a, b) => a + b.so_luong_nhap * b.don_gia_nhap, 0);
    document.getElementById('pn-count').textContent = khoImportItems.length;
    document.getElementById('pn-total-qty').textContent = totalQty;
    document.getElementById('pn-total-money').textContent = formatVND(totalMoney);
}

function cancelImportForm() {
    if (khoImportItems.length && !confirm('Bạn có chắc muốn hủy phiếu nhập đang soạn thảo và quay về Tồn kho?')) {
        return;
    }
    khoImportItems = [];
    document.getElementById('pn-ghichu').value = '';
    document.getElementById('pn-ncc').value = '';
    renderImportItems();
    switchKhoTab('tonkho');
    showToast('Đã hủy phiếu nhập nháp.', 'info');
}

async function submitImportSlip() {
    const maNcc = document.getElementById('pn-ncc')?.value || '';
    const ghiChu = (document.getElementById('pn-ghichu')?.value || '').trim();

    if (!maNcc) {
        showToast('Vui lòng chọn Nhà cung cấp trước khi lưu phiếu nhập.', 'warning');
        return;
    }
    if (!khoImportItems.length) {
        showToast('Phiếu nhập phải có ít nhất một dòng sản phẩm.', 'warning');
        return;
    }

    try {
        const slip = await apiRequest('/api/kho/phieunhap', {
            method: 'POST',
            body: JSON.stringify({
                ma_ncc: maNcc,
                ghi_chu: ghiChu,
                items: khoImportItems.map((i) => ({
                    ma_sp: i.masp,
                    so_luong_nhap: i.so_luong_nhap,
                    don_gia_nhap: i.don_gia_nhap,
                })),
            }),
        });

        khoLastImportSlip = slip;
        khoImportItems = [];
        document.getElementById('pn-ghichu').value = '';
        document.getElementById('pn-ncc').value = '';
        showToast(`Đã lưu phiếu nhập ${slip.mapn} và cập nhật tồn kho thành công!`, 'success');
        switchKhoTab('tonkho');
        showImportSlipModal(slip);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function reprintLastImportSlip() {
    if (!khoLastImportSlip) {
        showToast('Chưa có phiếu nhập vừa lưu. Vui lòng xem trong tab Lịch sử phiếu nhập.', 'info');
        return;
    }
    showImportSlipModal(khoLastImportSlip);
}

function showImportSlipModal(pn) {
    const items = pn.items || [];
    const rowsHtml = items.map((it, idx) => `
        <tr class="border-b border-slate-200">
            <td class="py-2 px-2 text-center">${idx + 1}</td>
            <td class="py-2 px-2 font-bold text-[#005BAC]">${escapeHtml(it.masp)}</td>
            <td class="py-2 px-2 font-medium">${escapeHtml(it.tensp)}</td>
            <td class="py-2 px-2 text-center">${escapeHtml(it.donvitinh)}</td>
            <td class="py-2 px-2 text-right font-semibold">${it.soluongnhap}</td>
            <td class="py-2 px-2 text-right">${formatNumber(it.dongianhap)}</td>
            <td class="py-2 px-2 text-right font-bold">${formatNumber(it.thanhtien)}</td>
        </tr>
    `).join('');

    const html = `
        <div class="space-y-4 text-sm text-slate-800">
            <div class="text-center border-b border-slate-200 pb-3">
                <div class="font-extrabold text-lg text-[#005BAC] uppercase">PHIẾU NHẬP KHO</div>
                <div class="font-bold">Cửa hàng Văn phòng phẩm Thiên Long</div>
                <div class="text-xs text-slate-500">Địa chỉ: Cầu Giấy, Hà Nội</div>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div><span class="text-slate-500">Mã phiếu:</span> <strong class="text-[#005BAC]">${escapeHtml(pn.mapn)}</strong></div>
                <div><span class="text-slate-500">Ngày lập:</span> <strong>${formatDateTimeVN(pn.ngaylap)}</strong></div>
                <div><span class="text-slate-500">Nhà cung cấp:</span> <strong>${escapeHtml(pn.tenncc || pn.mancc)}</strong></div>
                <div><span class="text-slate-500">Nhân viên lập:</span> <strong>${escapeHtml(pn.tennv || pn.manv)}</strong></div>
                ${pn.ghichu ? `<div class="col-span-2"><span class="text-slate-500">Ghi chú:</span> ${escapeHtml(pn.ghichu)}</div>` : ''}
            </div>
            <table class="w-full text-xs border-collapse border border-slate-200">
                <thead class="bg-slate-100 text-slate-700">
                    <tr>
                        <th class="py-2 px-2 text-center">STT</th>
                        <th class="py-2 px-2 text-left">Mã SP</th>
                        <th class="py-2 px-2 text-left">Tên sản phẩm</th>
                        <th class="py-2 px-2 text-center">ĐVT</th>
                        <th class="py-2 px-2 text-right">SL</th>
                        <th class="py-2 px-2 text-right">Đơn giá nhập</th>
                        <th class="py-2 px-2 text-right">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div class="text-right text-xs border-t border-slate-200 pt-3">
                <div class="text-base font-extrabold text-[#005BAC]">Tổng tiền nhập: ${formatVND(pn.tongtiennhap)}</div>
                <div class="italic text-slate-600 pt-1">Bằng chữ: ${escapeHtml(numberToVietnameseWords(pn.tongtiennhap))}</div>
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100 no-print">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">Đóng</button>
                <button type="button" onclick="window.print()" class="px-4 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">
                    <i class="fa-solid fa-print mr-1.5"></i>In phiếu nhập
                </button>
            </div>
        </div>
    `;
    openModal(`Chi tiết Phiếu nhập ${pn.mapn}`, html, 'max-w-2xl');
}

async function loadPhieuNhapHistory() {
    const search = encodeURIComponent(document.getElementById('pn-history-search')?.value || '');
    const tbody = document.getElementById('pn-history-body');
    if (!tbody) return;

    try {
        const list = await apiRequest(`/api/kho/phieunhap?search=${search}`);
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-8 text-center text-slate-400">Chưa có phiếu nhập nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map((pn) => `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-bold text-[#005BAC]">${escapeHtml(pn.mapn)}</td>
                <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${formatDateTimeVN(pn.ngaylap)}</td>
                <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(pn.tenncc || pn.mancc)}</td>
                <td class="px-4 py-3 text-slate-600">${escapeHtml(pn.tennv || pn.manv)}</td>
                <td class="px-4 py-3 text-right font-semibold">${pn.tong_sl || 0}</td>
                <td class="px-4 py-3 text-right font-bold text-slate-900">${formatVND(pn.tongtiennhap)}</td>
                <td class="px-4 py-3 text-center">
                    <button onclick="viewImportDetail('${escapeHtml(pn.mapn)}')" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white text-xs font-bold transition">
                        <i class="fa-solid fa-eye mr-1"></i>Xem / In
                    </button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function viewImportDetail(maPn) {
    try {
        const pn = await apiRequest(`/api/kho/phieunhap/${encodeURIComponent(maPn)}`);
        showImportSlipModal(pn);
    } catch (err) {
        showToast(err.message, 'error');
    }
}
