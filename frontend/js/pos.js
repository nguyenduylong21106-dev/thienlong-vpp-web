let posProducts = [];
let posCategories = [];
let posSelectedCat = "";
let posCart = []; // Virtual cart: [{masp, tensp, donvitinh, dongia, tonkho, sl}]
let posPaymentMethod = "Tiền mặt";
let lastSavedInvoice = null;

async function initPOSView() {
    try {
        const [prods, cats, nextId] = await Promise.all([
            apiRequest("/api/sanpham"),
            apiRequest("/api/danhmuc"),
            apiRequest("/api/banhang/hoadon/next-id"),
        ]);
        posProducts = prods;
        posCategories = cats;
        document.getElementById("pos-mahd").textContent = nextId.ma_hd;
        const ngayEl = document.getElementById("pos-ngaylap");
        if (ngayEl) ngayEl.textContent = new Date().toLocaleDateString("vi-VN");
        renderPOSCategories();
        renderPOSProducts();
        renderPOSCart();
    } catch (err) {
        showToast(err.message, "error");
    }
}

function renderPOSCategories() {
    const container = document.getElementById("pos-cat-pills");
    let html = `<button class="cat-pill ${posSelectedCat === "" ? "active" : ""}" onclick="selectPOSCategory('')">Tất cả</button>`;
    posCategories.forEach((c) => {
        html += `<button class="cat-pill ${posSelectedCat === c.madm ? "active" : ""}" onclick="selectPOSCategory('${escapeHtml(c.madm)}')">${escapeHtml(c.tendm)}</button>`;
    });
    container.innerHTML = html;
}

function selectPOSCategory(maDm) {
    posSelectedCat = maDm;
    renderPOSCategories();
    renderPOSProducts();
}

function renderPOSProducts() {
    const kw = (document.getElementById("pos-search").value || "").trim().toLowerCase();
    const filtered = posProducts.filter((p) => {
        const matchCat = !posSelectedCat || p.madm === posSelectedCat;
        const matchKw = !kw || p.masp.toLowerCase().includes(kw) || p.tensp.toLowerCase().includes(kw);
        return matchCat && matchKw;
    });

    const tbody = document.getElementById("pos-product-list");
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Không tìm thấy sản phẩm phù hợp.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map((p) => {
        const ton = Number(p.soluongton);
        let stockBadge = `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">${ton}</span>`;
        if (ton === 0) {
            stockBadge = `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">0 - Hết</span>`;
        } else if (ton <= 10) {
            stockBadge = `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">${ton} <i class="fa-solid fa-triangle-exclamation text-[10px]"></i></span>`;
        }
        return `
        <tr class="hover:bg-blue-50/40 transition ${ton === 0 ? "opacity-55 bg-slate-50" : ""}">
            <td class="px-3.5 py-2.5 font-mono text-xs font-bold text-[#005BAC]">${escapeHtml(p.masp)}</td>
            <td class="px-3.5 py-2.5 font-medium text-slate-800">${escapeHtml(p.tensp)}</td>
            <td class="px-3 py-2.5 text-slate-500 text-xs">${escapeHtml(p.donvitinh)}</td>
            <td class="px-3.5 py-2.5 text-right font-bold text-slate-800">${formatNumber(p.dongia)}</td>
            <td class="px-3 py-2.5 text-center">${stockBadge}</td>
            <td class="px-3 py-2.5 text-center">
                <button ${ton === 0 ? "disabled" : ""} onclick="addToCart('${escapeHtml(p.masp)}')"
                    class="w-8 h-8 rounded-lg ${ton === 0 ? "bg-slate-200 text-slate-400 cursor-not-allowed" : "bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white cursor-pointer"} font-bold transition">
                    <i class="fa-solid fa-plus"></i>
                </button>
            </td>
        </tr>`;
    }).join("");
}

function addToCart(maSp) {
    const prod = posProducts.find((p) => p.masp === maSp);
    if (!prod) {
        showToast("Không tìm thấy sản phẩm.", "error");
        return;
    }
    const ton = Number(prod.soluongton);
    if (ton <= 0) {
        showToast(`Sản phẩm '${prod.tensp}' đã hết hàng!`, "warning");
        return;
    }
    const existing = posCart.find((i) => i.masp === maSp);
    if (existing) {
        if (existing.sl + 1 > ton) {
            showToast(`Vượt quá tồn kho! '${prod.tensp}' chỉ còn ${ton} ${prod.donvitinh}.`, "warning");
            return;
        }
        existing.sl += 1;
    } else {
        posCart.push({
            masp: prod.masp,
            tensp: prod.tensp,
            donvitinh: prod.donvitinh,
            dongia: Number(prod.dongia),
            tonkho: ton,
            sl: 1,
        });
    }
    renderPOSCart();
}

function changeCartQty(maSp, delta) {
    const item = posCart.find((i) => i.masp === maSp);
    if (!item) return;
    const newQty = item.sl + delta;
    if (newQty <= 0) {
        removeCartItem(maSp);
        return;
    }
    if (newQty > item.tonkho) {
        showToast(`Vượt quá tồn kho! Chỉ còn ${item.tonkho} sản phẩm.`, "warning");
        return;
    }
    item.sl = newQty;
    renderPOSCart();
}

function setCartQtyDirect(maSp, value) {
    const item = posCart.find((i) => i.masp === maSp);
    if (!item) return;
    const parsed = parseInt(value, 10);
    if (isNaN(parsed) || parsed <= 0) {
        showToast("Số lượng mua phải là số nguyên lớn hơn 0.", "warning");
        renderPOSCart();
        return;
    }
    if (parsed > item.tonkho) {
        showToast(`Vượt quá tồn kho! Chỉ còn ${item.tonkho} ${item.donvitinh}.`, "warning");
        item.sl = item.tonkho;
    } else {
        item.sl = parsed;
    }
    renderPOSCart();
}

function removeCartItem(maSp) {
    posCart = posCart.filter((i) => i.masp !== maSp);
    renderPOSCart();
}

function getCartTotal() {
    return posCart.reduce((acc, i) => acc + i.sl * i.dongia, 0);
}

function renderPOSCart() {
    const tbody = document.getElementById("pos-cart-body");
    if (!posCart.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">
            <i class="fa-solid fa-cart-shopping text-2xl mb-1 block text-slate-300"></i>
            Giỏ hàng trống — chọn sản phẩm bên trái
        </td></tr>`;
    } else {
        tbody.innerHTML = posCart.map((i, idx) => `
        <tr class="hover:bg-slate-50">
            <td class="px-2 py-2 text-center text-slate-400 font-semibold">${idx + 1}</td>
            <td class="px-2.5 py-2">
                <div class="font-semibold text-slate-800 leading-tight">${escapeHtml(i.tensp)}</div>
                <div class="text-[10px] text-slate-400 font-mono">${escapeHtml(i.masp)} · Tồn: ${i.tonkho}</div>
            </td>
            <td class="px-2 py-2">
                <div class="flex items-center justify-center gap-1">
                    <button onclick="changeCartQty('${escapeHtml(i.masp)}', -1)" class="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 font-bold">-</button>
                    <input type="number" min="1" max="${i.tonkho}" value="${i.sl}" onchange="setCartQtyDirect('${escapeHtml(i.masp)}', this.value)"
                        class="w-10 text-center border border-slate-200 rounded py-0.5 font-bold text-xs">
                    <button onclick="changeCartQty('${escapeHtml(i.masp)}', 1)" class="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 font-bold">+</button>
                </div>
            </td>
            <td class="px-2.5 py-2 text-right text-slate-600">${formatNumber(i.dongia)}</td>
            <td class="px-2.5 py-2 text-right font-bold text-slate-900">${formatNumber(i.sl * i.dongia)}</td>
            <td class="px-2 py-2 text-center">
                <button onclick="removeCartItem('${escapeHtml(i.masp)}')" class="text-slate-400 hover:text-red-600"><i class="fa-solid fa-xmark"></i></button>
            </td>
        </tr>`).join("");
    }

    const totalQty = posCart.reduce((acc, i) => acc + i.sl, 0);
    const totalAmt = getCartTotal();
    document.getElementById("pos-total-qty").textContent = totalQty;
    document.getElementById("pos-total-amount").textContent = formatVND(totalAmt);
    updateCashChange();
    updateQRPreview();
}

function setPaymentMethod(method) {
    posPaymentMethod = method;
    const cashBtn = document.getElementById("pm-cash");
    const qrBtn = document.getElementById("pm-qr");
    const cashBox = document.getElementById("pos-cash-box");
    const qrBox = document.getElementById("pos-qr-box");

    if (method === "Tiền mặt") {
        cashBtn.className = "py-2 px-3 rounded-xl border-2 border-[#005BAC] bg-blue-50 text-[#005BAC] text-xs font-bold flex items-center justify-center gap-1.5 transition";
        qrBtn.className = "py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition";
        cashBox.classList.remove("hidden");
        qrBox.classList.add("hidden");
    } else {
        qrBtn.className = "py-2 px-3 rounded-xl border-2 border-[#005BAC] bg-blue-50 text-[#005BAC] text-xs font-bold flex items-center justify-center gap-1.5 transition";
        cashBtn.className = "py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 transition";
        cashBox.classList.add("hidden");
        qrBox.classList.remove("hidden");
        updateQRPreview();
    }
}

function updateQRPreview() {
    if (posPaymentMethod !== "Chuyển khoản") return;
    const total = Math.round(getCartTotal());
    const mahd = document.getElementById("pos-mahd").textContent || "HD";
    const img = document.getElementById("pos-qr-img");
    const note = document.getElementById("pos-qr-note");
    img.src = `https://img.vietqr.io/image/MB-0123456789-compact.png?amount=${total}&addInfo=VPP%20ThienLong%20${encodeURIComponent(mahd)}&accountName=VPP%20THIEN%20LONG`;
    note.textContent = `Nội dung: VPP ThienLong ${mahd} · Số tiền: ${formatVND(total)}`;
}

function fillExactCash() {
    document.getElementById("pos-cash-given").value = getCartTotal();
    updateCashChange();
}

function setCashAmount(val) {
    document.getElementById("pos-cash-given").value = val;
    updateCashChange();
}

function updateCashChange() {
    const total = getCartTotal();
    const given = Number(document.getElementById("pos-cash-given").value || 0);
    const diff = given - total;
    const el = document.getElementById("pos-change");
    if (total === 0) {
        el.textContent = "0 đ";
        el.className = "w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-extrabold text-slate-600";
    } else if (diff < 0) {
        el.textContent = `Thiếu ${formatVND(Math.abs(diff))}`;
        el.className = "w-full px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-sm font-extrabold text-red-600";
    } else {
        el.textContent = formatVND(diff);
        el.className = "w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-extrabold text-emerald-700";
    }
}

function clearCartConfirm() {
    if (!posCart.length) return;
    if (confirm("Bạn có chắc chắn muốn hủy toàn bộ giỏ hàng hiện tại?")) {
        posCart = [];
        document.getElementById("pos-cash-given").value = "";
        document.getElementById("pos-customer").value = "";
        renderPOSCart();
        showToast("Đã hủy hóa đơn hiện tại.", "info");
    }
}

async function submitPOSCheckout() {
    if (!posCart.length) {
        showToast("Giỏ hàng đang trống. Vui lòng chọn sản phẩm!", "warning");
        return;
    }
    const total = getCartTotal();
    let cashGiven = Number(document.getElementById("pos-cash-given").value || 0);
    if (posPaymentMethod === "Tiền mặt") {
        if (cashGiven < total) {
            showToast(`Số tiền khách đưa chưa đủ! Cần tối thiểu ${formatVND(total)}.`, "error");
            document.getElementById("pos-cash-given").focus();
            return;
        }
    } else {
        cashGiven = total;
    }

    const btn = document.getElementById("pos-checkout-btn");
    btn.disabled = true;
    try {
        const invoice = await apiRequest("/api/banhang/checkout", {
            method: "POST",
            body: JSON.stringify({
                ten_khach_hang: document.getElementById("pos-customer").value.trim() || "Khách lẻ",
                phuong_thuc_tt: posPaymentMethod,
                tien_khach_dua: cashGiven,
                items: posCart.map((i) => ({ ma_sp: i.masp, so_luong_ban: i.sl })),
            }),
        });
        lastSavedInvoice = invoice;
        posCart = [];
        document.getElementById("pos-cash-given").value = "";
        document.getElementById("pos-customer").value = "";
        showToast(`Thanh toán thành công hóa đơn ${invoice.mahd}!`, "success");
        await initPOSView();
        showInvoiceReceiptModal(invoice);
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        btn.disabled = false;
    }
}

function reprintLastInvoice() {
    if (!lastSavedInvoice) {
        showToast("Chưa có hóa đơn nào vừa thanh toán. Vui lòng xem trong Lịch sử Hóa đơn.", "info");
        return;
    }
    showInvoiceReceiptModal(lastSavedInvoice);
}

function showInvoiceReceiptModal(hd) {
    const rowsHtml = (hd.chi_tiet || []).map((ct, idx) => `
        <tr class="border-b border-slate-200">
            <td class="py-2 text-center">${idx + 1}</td>
            <td class="py-2 font-medium">${escapeHtml(ct.tensp)}</td>
            <td class="py-2 text-center">${escapeHtml(ct.donvitinh)}</td>
            <td class="py-2 text-center">${ct.soluongban}</td>
            <td class="py-2 text-right">${formatNumber(ct.dongiaban)}</td>
            <td class="py-2 text-right font-semibold">${formatNumber(ct.thanhtien)}</td>
        </tr>`).join("");

    const html = `
        <div id="print-area" class="text-slate-900 text-sm">
            <div class="text-center border-b-2 border-slate-800 pb-3 mb-4">
                <div class="text-lg font-extrabold tracking-wide uppercase">HÓA ĐƠN BÁN LẺ</div>
                <div class="font-bold text-[#005BAC]">Đơn vị: Văn phòng phẩm Thiên Long</div>
                <div class="text-xs text-slate-500">Địa chỉ: Cầu Giấy, Hà Nội · Hotline: 1900 866 819</div>
            </div>
            <div class="grid grid-cols-2 gap-y-1 text-xs mb-4">
                <div><strong>Số HĐ:</strong> ${escapeHtml(hd.mahd)}</div>
                <div class="text-right"><strong>Ngày lập:</strong> ${formatDateTime(hd.ngaylap)}</div>
                <div><strong>Khách hàng:</strong> ${escapeHtml(hd.tenkhachhang)}</div>
                <div class="text-right"><strong>Thu ngân:</strong> ${escapeHtml(hd.tennv)}</div>
                <div><strong>Thanh toán:</strong> ${escapeHtml(hd.phuongthuctt)}</div>
            </div>
            <table class="w-full text-xs border-collapse mb-3">
                <thead>
                    <tr class="border-y border-slate-400 bg-slate-50">
                        <th class="py-2 text-center w-8">STT</th>
                        <th class="py-2 text-left">Tên hàng hóa</th>
                        <th class="py-2 text-center">ĐVT</th>
                        <th class="py-2 text-center">SL</th>
                        <th class="py-2 text-right">Đơn giá</th>
                        <th class="py-2 text-right">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <div class="space-y-1 text-xs border-t border-slate-300 pt-2">
                <div class="flex justify-between text-base font-extrabold">
                    <span>TỔNG CỘNG:</span>
                    <span class="text-[#005BAC]">${formatVND(hd.tongtien)}</span>
                </div>
                <div class="flex justify-between text-slate-600">
                    <span>Tiền khách đưa:</span><span>${formatVND(hd.tienkhachdua)}</span>
                </div>
                <div class="flex justify-between text-slate-600">
                    <span>Tiền thừa trả khách:</span><span>${formatVND(hd.tienthua)}</span>
                </div>
                <div class="italic text-slate-600 pt-1">
                    <strong>Cộng thành tiền (viết bằng chữ):</strong> ${escapeHtml(docSoThanhChu(hd.tongtien))}
                </div>
            </div>
            <div class="grid grid-cols-2 gap-4 text-center text-xs mt-6 pt-4 border-t border-dashed border-slate-300">
                <div>
                    <div class="font-bold uppercase">Người nhận hàng</div>
                    <div class="italic text-slate-400 mb-8">(Ký, họ tên)</div>
                    <div class="font-semibold">${escapeHtml(hd.tenkhachhang)}</div>
                </div>
                <div>
                    <div class="font-bold uppercase">Người viết hóa đơn</div>
                    <div class="italic text-slate-400 mb-8">(Ký, họ tên)</div>
                    <div class="font-semibold">${escapeHtml(hd.tennv)}</div>
                </div>
            </div>
        </div>
        <div class="flex justify-end gap-2 mt-5 pt-4 border-t border-slate-100 no-print">
            <button onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold">Đóng</button>
            <button onclick="window.print()" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-sm font-bold">
                <i class="fa-solid fa-print mr-1.5"></i>In hóa đơn
            </button>
        </div>
    `;
    openModal(`Chi tiết Hóa đơn ${hd.mahd}`, html, "max-w-2xl");
}

// Lịch sử Hóa đơn
async function loadHoaDonList() {
    const search = document.getElementById("hd-search").value.trim();
    const fromDate = document.getElementById("hd-from").value;
    const toDate = document.getElementById("hd-to").value;
    try {
        const params = new URLSearchParams({ search, from_date: fromDate, to_date: toDate });
        const list = await apiRequest(`/api/banhang/hoadon?${params.toString()}`);
        const tbody = document.getElementById("hd-list-body");
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-slate-400">Không có hóa đơn nào phù hợp.</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map((hd) => `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-mono font-bold text-[#005BAC]">${escapeHtml(hd.mahd)}</td>
                <td class="px-4 py-3 text-slate-600">${formatDateTime(hd.ngaylap)}</td>
                <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(hd.tenkhachhang)}</td>
                <td class="px-4 py-3 text-slate-600">${escapeHtml(hd.tennv)}</td>
                <td class="px-4 py-3">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${hd.phuongthuctt === "Chuyển khoản" ? "bg-indigo-50 text-indigo-700" : "bg-emerald-50 text-emerald-700"}">
                        ${escapeHtml(hd.phuongthuctt)}
                    </span>
                </td>
                <td class="px-4 py-3 text-right font-semibold">${hd.tongsoluong}</td>
                <td class="px-4 py-3 text-right font-extrabold text-slate-900">${formatVND(hd.tongtien)}</td>
                <td class="px-4 py-3 text-center">
                    <button onclick="viewInvoiceDetail('${escapeHtml(hd.mahd)}')" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#005BAC] text-[#005BAC] hover:text-white text-xs font-bold transition">
                        <i class="fa-solid fa-eye mr-1"></i>Xem / In
                    </button>
                </td>
            </tr>`).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function viewInvoiceDetail(maHd) {
    try {
        const hd = await apiRequest(`/api/banhang/hoadon/${encodeURIComponent(maHd)}`);
        showInvoiceReceiptModal(hd);
    } catch (err) {
        showToast(err.message, "error");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("pos-search")?.addEventListener("input", renderPOSProducts);
    document.getElementById("pos-search")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            const kw = e.target.value.trim().toLowerCase();
            if (!kw) return;
            const exact = posProducts.find((p) => p.masp.toLowerCase() === kw);
            if (exact) {
                addToCart(exact.masp);
                e.target.value = "";
                renderPOSProducts();
                return;
            }
            const matches = posProducts.filter(
                (p) => (!posSelectedCat || p.madm === posSelectedCat) &&
                    (p.masp.toLowerCase().includes(kw) || p.tensp.toLowerCase().includes(kw))
            );
            if (!matches.length) {
                showToast("Không tìm thấy sản phẩm phù hợp!", "warning");
            }
        }
    });
    document.getElementById("pos-cash-given")?.addEventListener("input", updateCashChange);
});
