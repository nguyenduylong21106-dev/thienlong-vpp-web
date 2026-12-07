let khoTonKhoCache = [];
let khoProductsList = [];
let importDraftItems = [];
let lastSavedImportSlip = null;

async function initKhoView() {
    switchKhoTab("tonkho");
}

async function switchKhoTab(tab) {
    document.querySelectorAll("[data-kho-tab]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.khoTab === tab);
    });
    ["tonkho", "lapphieu", "lichsu"].forEach((t) => {
        document.getElementById(`kho-tab-${t}`).classList.toggle("hidden", t !== tab);
    });

    if (tab === "tonkho") {
        await loadKhoFilterCategories();
        await loadKhoTonKho();
    } else if (tab === "lapphieu") {
        await initImportForm();
    } else if (tab === "lichsu") {
        await loadPhieuNhapHistory();
    }
}

async function loadKhoFilterCategories() {
    const sel = document.getElementById("kho-cat-filter");
    const prev = sel.value;
    try {
        const cats = await apiRequest("/api/danhmuc");
        sel.innerHTML = `<option value="">Tất cả danh mục</option>` +
            cats.map((c) => `<option value="${escapeHtml(c.madm)}">${escapeHtml(c.tendm)}</option>`).join("");
        sel.value = prev;
    } catch {}
}

async function loadKhoTonKho() {
    const search = document.getElementById("kho-search").value.trim();
    const maDm = document.getElementById("kho-cat-filter").value;
    const status = document.getElementById("kho-status-filter").value;
    try {
        const params = new URLSearchParams({ search, ma_dm: maDm, stock_status: status });
        const data = await apiRequest(`/api/kho/tonkho?${params.toString()}`);
        khoTonKhoCache = data.items || [];

        document.getElementById("kho-sum-total").textContent = data.summary.tong_mat_hang;
        document.getElementById("kho-sum-low").textContent = data.summary.sap_het_hang;
        document.getElementById("kho-sum-out").textContent = data.summary.het_hang;
        document.getElementById("kho-sum-value").textContent = formatVND(data.summary.tong_gia_tri_ton);

        const tbody = document.getElementById("kho-tonkho-body");
        if (!khoTonKhoCache.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-slate-400">Không có sản phẩm phù hợp bộ lọc.</td></tr>`;
            return;
        }
        tbody.innerHTML = khoTonKhoCache.map((p) => {
            const ton = Number(p.soluongton);
            let rowBg = "";
            let badge = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Còn hàng</span>`;
            if (ton === 0) {
                rowBg = "bg-red-50/60";
                badge = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">Hết hàng</span>`;
            } else if (ton <= 10) {
                rowBg = "bg-amber-50/60";
                badge = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">Sắp hết</span>`;
            }
            return `
            <tr class="${rowBg} hover:bg-blue-50/30 transition">
                <td class="px-4 py-3 font-mono font-bold text-[#005BAC]">${escapeHtml(p.masp)}</td>
                <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(p.tensp)}</td>
                <td class="px-4 py-3 text-slate-600">${escapeHtml(p.tendm || p.madm)}</td>
                <td class="px-4 py-3 text-slate-500">${escapeHtml(p.donvitinh)}</td>
                <td class="px-4 py-3 text-right text-slate-700">${formatNumber(p.gianhap)} đ</td>
                <td class="px-4 py-3 text-right font-extrabold text-slate-900">${ton}</td>
                <td class="px-4 py-3 text-center">${badge}</td>
                <td class="px-4 py-3 text-center">
                    <button onclick="quickImportProduct('${escapeHtml(p.masp)}')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-xs font-bold transition">
                        <i class="fa-solid fa-plus mr-1"></i>Nhập
                    </button>
                </td>
            </tr>`;
        }).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function quickImportProduct(maSp) {
    await switchKhoTab("lapphieu");
    const sel = document.getElementById("pn-sp-select");
    sel.value = maSp;
    onImportProductSelect();
    document.getElementById("pn-sl").focus();
}

function exportTonKhoCSV() {
    if (!khoTonKhoCache.length) {
        showToast("Không có dữ liệu để xuất Excel.", "warning");
        return;
    }
    const headers = ["Mã SP", "Tên sản phẩm", "Danh mục", "ĐVT", "Giá nhập (VNĐ)", "Giá bán (VNĐ)", "Tồn kho", "Trạng thái"];
    const rows = khoTonKhoCache.map((p) => [
        p.masp, p.tensp, p.tendm || p.madm, p.donvitinh, p.gianhap, p.dongia, p.soluongton,
        p.soluongton === 0 ? "Hết hàng" : (p.soluongton <= 10 ? "Sắp hết" : "Còn hàng"),
    ]);
    exportToExcelCSV("BaoCao_TonKho_ThienLong.csv", headers, rows);
    showToast("Đã tải xuống tệp báo cáo tồn kho (.csv mở bằng Excel).", "success");
}

async function initImportForm() {
    try {
        const [nextId, nccs, prods] = await Promise.all([
            apiRequest("/api/kho/phieunhap/next-id"),
            apiRequest("/api/nhacungcap"),
            apiRequest("/api/sanpham"),
        ]);
        khoProductsList = prods;
        const user = getCurrentUser();
        document.getElementById("pn-mapn").value = `${nextId.ma_pn} (tự sinh)`;
        document.getElementById("pn-ngaylap").value = new Date().toLocaleDateString("vi-VN");
        document.getElementById("pn-nhanvien").value = user ? user.tennv : "";

        const nccSel = document.getElementById("pn-ncc");
        const prevNcc = nccSel.value;
        nccSel.innerHTML = `<option value="">-- Chọn nhà cung cấp --</option>` +
            nccs.map((n) => `<option value="${escapeHtml(n.mancc)}">${escapeHtml(n.tenncc)} (${escapeHtml(n.mancc)})</option>`).join("");
        if (prevNcc) nccSel.value = prevNcc;

        const searchEl = document.getElementById("pn-sp-search");
        if (searchEl) searchEl.value = "";
        filterImportProductOptions();
        renderImportDraftTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}

function filterImportProductOptions() {
    const kw = (document.getElementById("pn-sp-search")?.value || "").trim().toLowerCase();
    const spSel = document.getElementById("pn-sp-select");
    const prevVal = spSel.value;
    const filtered = khoProductsList.filter(
        (p) => !kw || p.masp.toLowerCase().includes(kw) || p.tensp.toLowerCase().includes(kw)
    );
    if (!filtered.length) {
        spSel.innerHTML = `<option value="">-- Không có trong danh mục (Đề nghị Quản lý thêm trước) --</option>`;
        return;
    }
    spSel.innerHTML = `<option value="">-- Chọn sản phẩm cần nhập --</option>` +
        filtered.map((p) => `<option value="${escapeHtml(p.masp)}">${escapeHtml(p.masp)} — ${escapeHtml(p.tensp)} (Tồn: ${p.soluongton})</option>`).join("");
    if (filtered.some((p) => p.masp === prevVal)) {
        spSel.value = prevVal;
    } else if (kw && filtered.length === 1) {
        spSel.value = filtered[0].masp;
        onImportProductSelect();
    }
}

function onImportProductSelect() {
    const maSp = document.getElementById("pn-sp-select").value;
    const prod = khoProductsList.find((p) => p.masp === maSp);
    if (prod) {
        document.getElementById("pn-dongia").value = prod.gianhap;
    }
}

function addImportItem() {
    const maSp = document.getElementById("pn-sp-select").value;
    const sl = parseInt(document.getElementById("pn-sl").value, 10);
    const dg = parseFloat(document.getElementById("pn-dongia").value);

    if (!maSp) {
        showToast("Vui lòng chọn sản phẩm cần nhập.", "warning");
        return;
    }
    if (isNaN(sl) || sl <= 0) {
        showToast("Số lượng nhập phải là số nguyên lớn hơn 0.", "warning");
        return;
    }
    if (isNaN(dg) || dg <= 0) {
        showToast("Đơn giá nhập phải lớn hơn 0.", "warning");
        return;
    }
    const prod = khoProductsList.find((p) => p.masp === maSp);
    const existing = importDraftItems.find((i) => i.masp === maSp);
    if (existing) {
        existing.so_luong_nhap += sl;
        existing.don_gia_nhap = dg;
    } else {
        importDraftItems.push({
            masp: prod.masp,
            tensp: prod.tensp,
            donvitinh: prod.donvitinh,
            so_luong_nhap: sl,
            don_gia_nhap: dg,
        });
    }
    renderImportDraftTable();
}

function removeImportDraftItem(maSp) {
    importDraftItems = importDraftItems.filter((i) => i.masp !== maSp);
    renderImportDraftTable();
}

function renderImportDraftTable() {
    const tbody = document.getElementById("pn-items-body");
    if (!importDraftItems.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">Chưa có sản phẩm nào trong phiếu nhập.</td></tr>`;
    } else {
        tbody.innerHTML = importDraftItems.map((i, idx) => `
            <tr>
                <td class="px-4 py-2.5 text-slate-500">${idx + 1}</td>
                <td class="px-4 py-2.5 font-mono font-bold text-[#005BAC]">${escapeHtml(i.masp)}</td>
                <td class="px-4 py-2.5 font-medium text-slate-800">${escapeHtml(i.tensp)}</td>
                <td class="px-4 py-2.5 text-slate-500">${escapeHtml(i.donvitinh)}</td>
                <td class="px-4 py-2.5 text-right font-bold">${i.so_luong_nhap}</td>
                <td class="px-4 py-2.5 text-right">${formatNumber(i.don_gia_nhap)} đ</td>
                <td class="px-4 py-2.5 text-right font-bold text-slate-900">${formatNumber(i.so_luong_nhap * i.don_gia_nhap)} đ</td>
                <td class="px-4 py-2.5 text-center">
                    <button onclick="removeImportDraftItem('${escapeHtml(i.masp)}')" class="text-slate-400 hover:text-red-600"><i class="fa-solid fa-trash-can"></i></button>
                </td>
            </tr>`).join("");
    }
    const totalQty = importDraftItems.reduce((a, b) => a + b.so_luong_nhap, 0);
    const totalMoney = importDraftItems.reduce((a, b) => a + b.so_luong_nhap * b.don_gia_nhap, 0);
    document.getElementById("pn-count").textContent = importDraftItems.length;
    document.getElementById("pn-total-qty").textContent = totalQty;
    document.getElementById("pn-total-money").textContent = formatVND(totalMoney);
}

function resetImportForm() {
    importDraftItems = [];
    document.getElementById("pn-ghichu").value = "";
    document.getElementById("pn-ncc").value = "";
    const searchEl = document.getElementById("pn-sp-search");
    if (searchEl) searchEl.value = "";
    filterImportProductOptions();
    renderImportDraftTable();
}

async function cancelImportForm() {
    if (importDraftItems.length > 0) {
        if (!confirm("Bạn có chắc chắn muốn hủy phiếu nhập đang thao tác và quay về màn hình Tồn kho?")) {
            return;
        }
    }
    resetImportForm();
    showToast("Đã hủy thao tác lập phiếu nhập.", "info");
    await switchKhoTab("tonkho");
}

function reprintLastImportSlip() {
    if (!lastSavedImportSlip) {
        showToast("Chưa có phiếu nhập nào vừa lưu trong phiên. Bạn có thể xem/in tại tab Lịch sử phiếu nhập.", "info");
        return;
    }
    showImportSlipModal(lastSavedImportSlip);
}

async function submitImportSlip() {
    const maNcc = document.getElementById("pn-ncc").value;
    if (!maNcc) {
        showToast("Vui lòng chọn Nhà cung cấp trước khi lưu phiếu nhập!", "error");
        return;
    }
    if (!importDraftItems.length) {
        showToast("Phiếu nhập phải có ít nhất 1 sản phẩm!", "error");
        return;
    }
    try {
        const slip = await apiRequest("/api/kho/phieunhap", {
            method: "POST",
            body: JSON.stringify({
                ma_ncc: maNcc,
                ghi_chu: document.getElementById("pn-ghichu").value.trim(),
                items: importDraftItems.map((i) => ({
                    ma_sp: i.masp,
                    so_luong_nhap: i.so_luong_nhap,
                    don_gia_nhap: i.don_gia_nhap,
                })),
            }),
        });
        lastSavedImportSlip = slip;
        importDraftItems = [];
        document.getElementById("pn-ghichu").value = "";
        showToast(`Lưu phiếu nhập ${slip.mapn} thành công! Tồn kho đã được cộng dồn.`, "success");
        await switchKhoTab("tonkho");
        showImportSlipModal(slip);
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function loadPhieuNhapHistory() {
    const search = document.getElementById("pn-history-search").value.trim();
    try {
        const list = await apiRequest(`/api/kho/phieunhap?search=${encodeURIComponent(search)}`);
        const tbody = document.getElementById("pn-history-body");
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-slate-400">Chưa có phiếu nhập nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map((pn) => `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-mono font-bold text-[#005BAC]">${escapeHtml(pn.mapn)}</td>
                <td class="px-4 py-3 text-slate-600">${formatDateTime(pn.ngaylap)}</td>
                <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(pn.tenncc)}</td>
                <td class="px-4 py-3 text-slate-600">${escapeHtml(pn.tennv)}</td>
                <td class="px-4 py-3 text-right font-semibold">${pn.tongsoluong}</td>
                <td class="px-4 py-3 text-right font-extrabold text-slate-900">${formatVND(pn.tongtiennhap)}</td>
                <td class="px-4 py-3 text-center">
                    <button onclick="viewImportSlipDetail('${escapeHtml(pn.mapn)}')" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white text-xs font-bold transition">
                        <i class="fa-solid fa-eye mr-1"></i>Xem / In
                    </button>
                </td>
            </tr>`).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function viewImportSlipDetail(maPn) {
    try {
        const slip = await apiRequest(`/api/kho/phieunhap/${encodeURIComponent(maPn)}`);
        showImportSlipModal(slip);
    } catch (err) {
        showToast(err.message, "error");
    }
}

function showImportSlipModal(pn) {
    const rowsHtml = (pn.chi_tiet || []).map((ct, idx) => `
        <tr class="border-b border-slate-200">
            <td class="py-2 text-center">${idx + 1}</td>
            <td class="py-2 font-mono">${escapeHtml(ct.masp)}</td>
            <td class="py-2 font-medium">${escapeHtml(ct.tensp)}</td>
            <td class="py-2 text-center">${escapeHtml(ct.donvitinh)}</td>
            <td class="py-2 text-right">${ct.soluongnhap}</td>
            <td class="py-2 text-right">${formatNumber(ct.dongianhap)}</td>
            <td class="py-2 text-right font-semibold">${formatNumber(ct.thanhtien)}</td>
        </tr>`).join("");

    const html = `
        <div id="print-area" class="text-slate-900 text-sm">
            <div class="text-center border-b-2 border-slate-800 pb-3 mb-4">
                <div class="text-lg font-extrabold uppercase">PHIẾU NHẬP KHO</div>
                <div class="font-bold text-[#005BAC]">Cửa hàng Văn phòng phẩm Thiên Long</div>
                <div class="text-xs text-slate-500">Cầu Giấy, Hà Nội</div>
            </div>
            <div class="grid grid-cols-2 gap-y-1 text-xs mb-4">
                <div><strong>Mã phiếu:</strong> ${escapeHtml(pn.mapn)}</div>
                <div class="text-right"><strong>Ngày lập:</strong> ${formatDateTime(pn.ngaylap)}</div>
                <div><strong>Nhà cung cấp:</strong> ${escapeHtml(pn.tenncc)}</div>
                <div class="text-right"><strong>NV lập phiếu:</strong> ${escapeHtml(pn.tennv)}</div>
                <div class="col-span-2"><strong>Ghi chú:</strong> ${escapeHtml(pn.ghichu || "Không có")}</div>
            </div>
            <table class="w-full text-xs border-collapse mb-3">
                <thead>
                    <tr class="border-y border-slate-400 bg-slate-50">
                        <th class="py-2 text-center">STT</th>
                        <th class="py-2 text-left">Mã SP</th>
                        <th class="py-2 text-left">Tên sản phẩm</th>
                        <th class="py-2 text-center">ĐVT</th>
                        <th class="py-2 text-right">SL nhập</th>
                        <th class="py-2 text-right">Đơn giá nhập</th>
                        <th class="py-2 text-right">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div class="flex justify-between text-base font-extrabold border-t border-slate-300 pt-2">
                <span>TỔNG TIỀN NHẬP:</span>
                <span class="text-[#005BAC]">${formatVND(pn.tongtiennhap)}</span>
            </div>
            <div class="italic text-xs text-slate-600 mt-1">
                <strong>Bằng chữ:</strong> ${escapeHtml(docSoThanhChu(pn.tongtiennhap))}
            </div>
            <div class="grid grid-cols-2 gap-4 text-center text-xs mt-6 pt-4 border-t border-dashed border-slate-300">
                <div>
                    <div class="font-bold uppercase">Đại diện nhà cung cấp</div>
                    <div class="italic text-slate-400 mb-8">(Ký, họ tên)</div>
                </div>
                <div>
                    <div class="font-bold uppercase">Thủ kho / Người lập phiếu</div>
                    <div class="italic text-slate-400 mb-8">(Ký, họ tên)</div>
                    <div class="font-semibold">${escapeHtml(pn.tennv)}</div>
                </div>
            </div>
        </div>
        <div class="flex justify-end gap-2 mt-5 pt-4 border-t border-slate-100 no-print">
            <button onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold">Đóng</button>
            <button onclick="window.print()" class="px-5 py-2 rounded-xl bg-[#005BAC] text-white text-sm font-bold">
                <i class="fa-solid fa-print mr-1.5"></i>In phiếu nhập
            </button>
        </div>
    `;
    openModal(`Chi tiết Phiếu nhập ${pn.mapn}`, html, "max-w-2xl");
}
