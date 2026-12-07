let posProducts = [];
let posCategories = [];
let posSelectedCat = '';
let posCart = [];
let posPaymentMethod = 'Tiền mặt';
let posLastInvoice = null;
let posNextMaHD = 'HD00128';
let posEventsBound = false;

function resetPOSState() {
    posCart = [];
    posLastInvoice = null;
}

async function initPOSView() {
    if (!posEventsBound) {
        posEventsBound = true;
        const searchEl = document.getElementById('pos-search');
        if (searchEl) {
            searchEl.addEventListener('input', () => renderPOSProducts());
            searchEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handlePOSBarcodeEnter();
                }
            });
        }
        const cashEl = document.getElementById('pos-cash-given');
        if (cashEl) {
            cashEl.addEventListener('input', () => updatePOSChange());
        }
        const hdSearch = document.getElementById('hd-search');
        if (hdSearch) {
            hdSearch.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') loadHoaDonList();
            });
        }
    }

    const now = new Date();
    document.getElementById('pos-ngaylap').textContent = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;

    try {
        const [products, categories, nextRes] = await Promise.all([
            apiRequest('/api/sanpham'),
            apiRequest('/api/danhmuc'),
            apiRequest('/api/banhang/hoadon/next-id'),
        ]);
        posProducts = products || [];
        posCategories = categories || [];
        posNextMaHD = (nextRes && nextRes.mahd) ? nextRes.mahd : 'HD00128';
        document.getElementById('pos-mahd').textContent = posNextMaHD;

        renderPOSCategoryPills();
        renderPOSProducts();
        renderPOSCart();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderPOSCategoryPills() {
    const wrap = document.getElementById('pos-cat-pills');
    if (!wrap) return;
    let html = `<button type="button" class="cat-pill ${posSelectedCat === '' ? 'active' : ''}" onclick="selectPOSCategory('')">Tất cả</button>`;
    for (const dm of posCategories) {
        const active = posSelectedCat === dm.madm ? 'active' : '';
        html += `<button type="button" class="cat-pill ${active}" onclick="selectPOSCategory('${escapeHtml(dm.madm)}')">${escapeHtml(dm.tendm)}</button>`;
    }
    wrap.innerHTML = html;
}

function selectPOSCategory(maDm) {
    posSelectedCat = maDm;
    renderPOSCategoryPills();
    renderPOSProducts();
}

function getFilteredPOSProducts() {
    const kw = (document.getElementById('pos-search')?.value || '').trim().toLowerCase();
    return posProducts.filter((sp) => {
        if (posSelectedCat && sp.madm !== posSelectedCat) return false;
        if (kw) {
            const m = (sp.masp || '').toLowerCase().includes(kw) || (sp.tensp || '').toLowerCase().includes(kw);
            if (!m) return false;
        }
        return true;
    });
}

function handlePOSBarcodeEnter() {
    const searchEl = document.getElementById('pos-search');
    const kw = (searchEl?.value || '').trim().toLowerCase();
    if (!kw) return;

    const exact = posProducts.find((sp) => (sp.masp || '').toLowerCase() === kw);
    const filtered = getFilteredPOSProducts();
    const target = exact || (filtered.length === 1 ? filtered[0] : null);

    if (!target) {
        showToast('Không tìm thấy sản phẩm phù hợp!', 'warning');
        return;
    }
    if (Number(target.soluongton) <= 0) {
        showToast(`Sản phẩm '${target.tensp}' hiện đã hết hàng!`, 'warning');
        return;
    }
    addToCart(target.masp);
    if (searchEl) {
        searchEl.value = '';
        renderPOSProducts();
    }
}

function renderPOSProducts() {
    const tbody = document.getElementById('pos-product-list');
    if (!tbody) return;
    const list = getFilteredPOSProducts();

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Không tìm thấy sản phẩm phù hợp.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map((sp) => {
        const ton = Number(sp.soluongton) || 0;
        let badge = '';
        if (ton === 0) {
            badge = `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-200">0 - Hết</span>`;
        } else if (ton <= 10) {
            badge = `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">${ton} <i class="fa-solid fa-triangle-exclamation text-[10px]"></i></span>`;
        } else {
            badge = `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">${ton}</span>`;
        }

        const btnHtml = ton === 0
            ? `<button type="button" disabled title="Sản phẩm đã hết hàng" class="w-8 h-8 rounded-lg bg-slate-100 text-slate-300 border border-slate-200 cursor-not-allowed"><i class="fa-solid fa-plus text-xs"></i></button>`
            : `<button type="button" onclick="addToCart('${escapeHtml(sp.masp)}')" title="Thêm vào giỏ" class="w-8 h-8 rounded-lg bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white border border-blue-200 transition"><i class="fa-solid fa-plus text-xs"></i></button>`;

        return `
            <tr class="hover:bg-slate-50/80 transition">
                <td class="px-3.5 py-2.5 font-bold text-[#005BAC] whitespace-nowrap">${escapeHtml(sp.masp)}</td>
                <td class="px-3.5 py-2.5 font-medium text-slate-800">${escapeHtml(sp.tensp)}</td>
                <td class="px-3 py-2.5 text-slate-500">${escapeHtml(sp.donvitinh)}</td>
                <td class="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">${formatNumber(sp.dongia)}</td>
                <td class="px-3 py-2.5 text-center whitespace-nowrap">${badge}</td>
                <td class="px-3 py-2.5 text-center">${btnHtml}</td>
            </tr>
        `;
    }).join('');
}

function addToCart(maSp) {
    const sp = posProducts.find((p) => p.masp === maSp);
    if (!sp) return;
    const ton = Number(sp.soluongton) || 0;
    if (ton <= 0) {
        showToast(`Sản phẩm '${sp.tensp}' hiện đã hết hàng!`, 'warning');
        return;
    }

    const existing = posCart.find((i) => i.masp === maSp);
    if (existing) {
        if (existing.so_luong + 1 > ton) {
            showToast(`Vượt quá tồn kho! '${sp.tensp}' chỉ còn tối đa ${ton} ${sp.donvitinh}.`, 'warning');
            return;
        }
        existing.so_luong += 1;
    } else {
        posCart.push({
            masp: sp.masp,
            tensp: sp.tensp,
            donvitinh: sp.donvitinh,
            dongia: Number(sp.dongia) || 0,
            ton: ton,
            so_luong: 1,
        });
    }
    renderPOSCart();
}

function changeCartQty(maSp, delta) {
    const item = posCart.find((i) => i.masp === maSp);
    if (!item) return;
    const nextQty = item.so_luong + delta;
    if (nextQty <= 0) {
        removeCartItem(maSp);
        return;
    }
    if (nextQty > item.ton) {
        showToast(`Vượt quá tồn kho! '${item.tensp}' chỉ còn tối đa ${item.ton} ${item.donvitinh}.`, 'warning');
        return;
    }
    item.so_luong = nextQty;
    renderPOSCart();
}

function setCartQtyDirect(maSp, rawVal) {
    const item = posCart.find((i) => i.masp === maSp);
    if (!item) return;

    const trimmed = String(rawVal || '').trim();
    if (!/^\d+$/.test(trimmed) || parseInt(trimmed, 10) <= 0) {
        showToast('Số lượng mua phải là số nguyên lớn hơn 0.', 'warning');
        renderPOSCart();
        return;
    }

    const qty = parseInt(trimmed, 10);
    if (qty > item.ton) {
        showToast(`Vượt quá tồn kho! '${item.tensp}' chỉ còn tối đa ${item.ton} ${item.donvitinh}.`, 'warning');
        item.so_luong = item.ton;
    } else {
        item.so_luong = qty;
    }
    renderPOSCart();
}

function removeCartItem(maSp) {
    posCart = posCart.filter((i) => i.masp !== maSp);
    renderPOSCart();
}

function clearCartConfirm() {
    if (!posCart.length) {
        showToast('Giỏ hàng hiện đang trống.', 'info');
        return;
    }
    if (!confirm('Bạn có chắc muốn hủy toàn bộ giỏ hàng hiện tại không?')) return;
    posCart = [];
    const cashEl = document.getElementById('pos-cash-given');
    if (cashEl) cashEl.value = '';
    const custEl = document.getElementById('pos-customer');
    if (custEl) custEl.value = '';
    renderPOSCart();
    showToast('Đã hủy đơn hàng nháp.', 'info');
}

function getPOSTotal() {
    return posCart.reduce((acc, item) => acc + item.so_luong * item.dongia, 0);
}

function renderPOSCart() {
    const tbody = document.getElementById('pos-cart-body');
    if (!tbody) return;

    if (!posCart.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="px-3 py-8 text-center text-slate-400">Chưa có sản phẩm trong giỏ hàng.</td></tr>`;
    } else {
        tbody.innerHTML = posCart.map((item, idx) => `
            <tr class="hover:bg-slate-50">
                <td class="px-2 py-2 text-center text-slate-500 font-semibold">${idx + 1}</td>
                <td class="px-2.5 py-2">
                    <div class="font-bold text-slate-800 leading-tight">${escapeHtml(item.tensp)}</div>
                    <div class="text-[10px] text-slate-400">${escapeHtml(item.masp)} · Tồn: ${item.ton}</div>
                </td>
                <td class="px-1.5 py-2 text-center">
                    <div class="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
                        <button type="button" onclick="changeCartQty('${escapeHtml(item.masp)}', -1)" class="px-2 py-1 hover:bg-slate-100 text-slate-600 font-bold">-</button>
                        <input type="text" value="${item.so_luong}" onchange="setCartQtyDirect('${escapeHtml(item.masp)}', this.value)"
                            class="w-10 text-center text-xs font-bold text-slate-900 focus:outline-none">
                        <button type="button" onclick="changeCartQty('${escapeHtml(item.masp)}', 1)" class="px-2 py-1 hover:bg-slate-100 text-slate-600 font-bold">+</button>
                    </div>
                </td>
                <td class="px-2 py-2 text-right text-slate-600 whitespace-nowrap">${formatNumber(item.dongia)}</td>
                <td class="px-2 py-2 text-right font-bold text-slate-900 whitespace-nowrap">${formatNumber(item.so_luong * item.dongia)}</td>
                <td class="px-2 py-2 text-center">
                    <button type="button" onclick="removeCartItem('${escapeHtml(item.masp)}')" class="text-slate-400 hover:text-red-600" title="Xóa dòng">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    const totalQty = posCart.reduce((acc, i) => acc + i.so_luong, 0);
    const totalAmt = getPOSTotal();
    document.getElementById('pos-total-qty').textContent = totalQty;
    document.getElementById('pos-total-amount').textContent = formatVND(totalAmt);

    updatePOSChange();
    updatePOSVietQR();
}

function setPaymentMethod(method) {
    posPaymentMethod = method;
    const btnCash = document.getElementById('pm-cash');
    const btnQR = document.getElementById('pm-qr');
    const cashBox = document.getElementById('pos-cash-box');
    const qrBox = document.getElementById('pos-qr-box');

    if (method === 'Tiền mặt') {
        btnCash.className = 'py-2 px-3 rounded-xl border-2 border-[#005BAC] bg-blue-50 text-[#005BAC] text-xs font-bold flex items-center justify-center gap-1.5 transition';
        btnQR.className = 'py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition';
        cashBox.classList.remove('hidden');
        qrBox.classList.add('hidden');
    } else {
        btnQR.className = 'py-2 px-3 rounded-xl border-2 border-[#005BAC] bg-blue-50 text-[#005BAC] text-xs font-bold flex items-center justify-center gap-1.5 transition';
        btnCash.className = 'py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition';
        cashBox.classList.add('hidden');
        qrBox.classList.remove('hidden');
        updatePOSVietQR();
    }
}

function updatePOSVietQR() {
    const total = Math.round(getPOSTotal());
    const img = document.getElementById('pos-qr-img');
    const note = document.getElementById('pos-qr-note');
    if (!img || !note) return;
    const info = `Thanh toan ${posNextMaHD}`;
    img.src = `https://img.vietqr.io/image/VCB-1028759999-compact2.png?amount=${total}&addInfo=${encodeURIComponent(info)}&accountName=${encodeURIComponent('VPP THIEN LONG')}`;
    note.textContent = `Nội dung: ${info} · Số tiền: ${formatVND(total)}`;
}

function fillExactCash() {
    const cashEl = document.getElementById('pos-cash-given');
    if (cashEl) {
        cashEl.value = Math.round(getPOSTotal());
        updatePOSChange();
    }
}

function setCashAmount(val) {
    const cashEl = document.getElementById('pos-cash-given');
    if (cashEl) {
        cashEl.value = val;
        updatePOSChange();
    }
}

function updatePOSChange() {
    const total = getPOSTotal();
    const given = Number(document.getElementById('pos-cash-given')?.value || 0);
    const el = document.getElementById('pos-change');
    if (!el) return;

    if (total === 0) {
        el.textContent = '0 đ';
        el.className = 'w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-extrabold text-emerald-700';
        return;
    }

    const diff = given - total;
    if (diff < 0) {
        el.textContent = `Thiếu ${formatVND(Math.abs(diff))}`;
        el.className = 'w-full px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-sm font-extrabold text-red-600';
    } else {
        el.textContent = formatVND(diff);
        el.className = 'w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-extrabold text-emerald-700';
    }
}

async function submitPOSCheckout() {
    if (!posCart.length) {
        showToast('Giỏ hàng đang trống. Vui lòng thêm sản phẩm!', 'warning');
        return;
    }

    const total = getPOSTotal();
    let tienKhachDua = total;
    if (posPaymentMethod === 'Tiền mặt') {
        tienKhachDua = Number(document.getElementById('pos-cash-given')?.value || 0);
        if (tienKhachDua < total) {
            showToast(`Chưa đủ tiền thanh toán! Còn thiếu ${formatVND(total - tienKhachDua)}.`, 'error');
            return;
        }
    }

    const tenKhachHang = (document.getElementById('pos-customer')?.value || '').trim() || 'Khách lẻ';
    const btn = document.getElementById('pos-checkout-btn');
    if (btn) btn.disabled = true;

    try {
        const invoice = await apiRequest('/api/banhang/checkout', {
            method: 'POST',
            body: JSON.stringify({
                ten_khach_hang: tenKhachHang,
                phuong_thuc_tt: posPaymentMethod,
                tien_khach_dua: tienKhachDua,
                items: posCart.map((i) => ({ ma_sp: i.masp, so_luong_ban: i.so_luong })),
            }),
        });

        posLastInvoice = invoice;
        posCart = [];
        document.getElementById('pos-cash-given').value = '';
        document.getElementById('pos-customer').value = '';
        showToast(`Thanh toán thành công hóa đơn ${invoice.mahd}!`, 'success');

        await initPOSView();
        showInvoiceModal(invoice);
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function reprintLastInvoice() {
    if (!posLastInvoice) {
        showToast('Chưa có hóa đơn nào vừa thanh toán trong phiên này. Hãy xem trong mục Lịch sử Hóa đơn.', 'info');
        return;
    }
    showInvoiceModal(posLastInvoice);
}

function showInvoiceModal(hd) {
    const items = hd.items || [];
    const rowsHtml = items.map((it, idx) => `
        <tr class="border-b border-slate-200">
            <td class="py-2 px-2 text-center">${idx + 1}</td>
            <td class="py-2 px-2 font-medium text-slate-800">${escapeHtml(it.tensp)}</td>
            <td class="py-2 px-2 text-center">${escapeHtml(it.donvitinh)}</td>
            <td class="py-2 px-2 text-center font-semibold">${it.soluongban}</td>
            <td class="py-2 px-2 text-right">${formatNumber(it.dongiaban)}</td>
            <td class="py-2 px-2 text-right font-bold">${formatNumber(it.thanhtien)}</td>
        </tr>
    `).join('');

    const html = `
        <div class="space-y-4 text-sm text-slate-800">
            <div class="text-center border-b border-slate-200 pb-3">
                <div class="font-extrabold text-lg text-[#005BAC] uppercase">HÓA ĐƠN BÁN LẺ</div>
                <div class="font-bold text-slate-800">Cửa hàng Văn phòng phẩm Thiên Long</div>
                <div class="text-xs text-slate-500">Địa chỉ: Cầu Giấy, Hà Nội · Hotline: 024 3750 5555</div>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div><span class="text-slate-500">Số HĐ:</span> <strong class="text-[#005BAC]">${escapeHtml(hd.mahd)}</strong></div>
                <div><span class="text-slate-500">Ngày lập:</span> <strong>${formatDateTimeVN(hd.ngaylap)}</strong></div>
                <div><span class="text-slate-500">Khách hàng:</span> <strong>${escapeHtml(hd.tenkhachhang || 'Khách lẻ')}</strong></div>
                <div><span class="text-slate-500">Thu ngân:</span> <strong>${escapeHtml(hd.tennv || hd.manv)}</strong></div>
                <div class="col-span-2"><span class="text-slate-500">Hình thức thanh toán:</span> <strong>${escapeHtml(hd.phuongthuctt || 'Tiền mặt')}</strong></div>
            </div>
            <table class="w-full text-xs border-collapse border border-slate-200">
                <thead class="bg-slate-100 text-slate-700">
                    <tr>
                        <th class="py-2 px-2 text-center">STT</th>
                        <th class="py-2 px-2 text-left">Tên hàng hóa</th>
                        <th class="py-2 px-2 text-center">ĐVT</th>
                        <th class="py-2 px-2 text-center">SL</th>
                        <th class="py-2 px-2 text-right">Đơn giá</th>
                        <th class="py-2 px-2 text-right">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div class="space-y-1 text-right text-xs border-t border-slate-200 pt-3">
                <div class="text-base font-extrabold text-[#005BAC]">Tổng cộng: ${formatVND(hd.tongtien)}</div>
                <div>Tiền khách đưa: <strong>${formatVND(hd.tienkhachdua)}</strong> · Tiền thừa: <strong>${formatVND(hd.tienthua)}</strong></div>
                <div class="italic text-slate-600 pt-1">Bằng chữ: ${escapeHtml(numberToVietnameseWords(hd.tongtien))}</div>
            </div>
            <div class="grid grid-cols-2 gap-4 text-center text-xs pt-4">
                <div>
                    <div class="font-bold">NGƯỜI NHẬN HÀNG</div>
                    <div class="italic text-slate-400">(Ký, họ tên)</div>
                    <div class="mt-8 font-semibold">${escapeHtml(hd.tenkhachhang || 'Khách lẻ')}</div>
                </div>
                <div>
                    <div class="font-bold">NGƯỜI LẬP HÓA ĐƠN</div>
                    <div class="italic text-slate-400">(Ký, họ tên)</div>
                    <div class="mt-8 font-semibold">${escapeHtml(hd.tennv || '')}</div>
                </div>
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100 no-print">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">Đóng</button>
                <button type="button" onclick="window.print()" class="px-4 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">
                    <i class="fa-solid fa-print mr-1.5"></i>In hóa đơn
                </button>
            </div>
        </div>
    `;
    openModal(`Chi tiết Hóa đơn ${hd.mahd}`, html, 'max-w-2xl');
}

async function loadHoaDonList() {
    const search = encodeURIComponent(document.getElementById('hd-search')?.value || '');
    const fromDate = encodeURIComponent(document.getElementById('hd-from')?.value || '');
    const toDate = encodeURIComponent(document.getElementById('hd-to')?.value || '');
    const tbody = document.getElementById('hd-list-body');
    if (!tbody) return;

    try {
        const list = await apiRequest(`/api/banhang/hoadon?search=${search}&from_date=${fromDate}&to_date=${toDate}`);
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Không tìm thấy hóa đơn nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map((hd) => {
            const ptttBadge = hd.phuongthuctt === 'Chuyển khoản'
                ? `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">VietQR</span>`
                : `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Tiền mặt</span>`;
            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-4 py-3 font-bold text-[#005BAC]">${escapeHtml(hd.mahd)}</td>
                    <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${formatDateTimeVN(hd.ngaylap)}</td>
                    <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(hd.tenkhachhang || 'Khách lẻ')}</td>
                    <td class="px-4 py-3 text-slate-600">${escapeHtml(hd.tennv || hd.manv)}</td>
                    <td class="px-4 py-3">${ptttBadge}</td>
                    <td class="px-4 py-3 text-right font-semibold">${hd.tong_sl || 0}</td>
                    <td class="px-4 py-3 text-right font-bold text-slate-900">${formatVND(hd.tongtien)}</td>
                    <td class="px-4 py-3 text-center">
                        <button onclick="viewInvoiceDetail('${escapeHtml(hd.mahd)}')" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white text-xs font-bold transition">
                            <i class="fa-solid fa-eye mr-1"></i>Xem / In
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function viewInvoiceDetail(maHd) {
    try {
        const hd = await apiRequest(`/api/banhang/hoadon/${encodeURIComponent(maHd)}`);
        showInvoiceModal(hd);
    } catch (err) {
        showToast(err.message, 'error');
    }
}
