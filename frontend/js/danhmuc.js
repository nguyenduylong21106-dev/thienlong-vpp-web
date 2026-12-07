let cachedCategories = [];
let cachedProducts = [];
let cachedSuppliers = [];

async function initSanPhamView() {
    try {
        cachedCategories = await apiRequest("/api/danhmuc");
        const sel = document.getElementById("sp-cat-filter");
        const prev = sel.value;
        sel.innerHTML = `<option value="">Tất cả danh mục</option>` +
            cachedCategories.map((c) => `<option value="${escapeHtml(c.madm)}">${escapeHtml(c.tendm)}</option>`).join("");
        sel.value = prev;
        await loadSanPhamTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function loadSanPhamTable() {
    const search = document.getElementById("sp-search").value.trim();
    const maDm = document.getElementById("sp-cat-filter").value;
    const isAdmin = getCurrentUser()?.chucvu === "Quản lý";
    try {
        const params = new URLSearchParams({ search, ma_dm: maDm });
        cachedProducts = await apiRequest(`/api/sanpham?${params.toString()}`);
        const tbody = document.getElementById("sp-table-body");
        if (!cachedProducts.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-slate-400">Không tìm thấy sản phẩm nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = cachedProducts.map((p) => `
            <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-mono font-bold text-[#005BAC]">${escapeHtml(p.masp)}</td>
                <td class="px-4 py-3">
                    <div class="font-semibold text-slate-800">${escapeHtml(p.tensp)}</div>
                    ${p.ghichu ? `<div class="text-xs text-slate-400">${escapeHtml(p.ghichu)}</div>` : ""}
                </td>
                <td class="px-4 py-3 text-slate-600">${escapeHtml(p.tendm || p.madm)}</td>
                <td class="px-4 py-3 text-slate-500">${escapeHtml(p.donvitinh)}</td>
                <td class="px-4 py-3 text-right text-slate-600">${formatNumber(p.gianhap)} đ</td>
                <td class="px-4 py-3 text-right font-bold text-slate-900">${formatNumber(p.dongia)} đ</td>
                <td class="px-4 py-3 text-right font-bold ${p.soluongton === 0 ? "text-red-600" : (p.soluongton <= 10 ? "text-amber-600" : "text-emerald-700")}">${p.soluongton}</td>
                <td class="px-4 py-3 text-center">
                    ${isAdmin ? `
                        <button onclick="openProductModal('${escapeHtml(p.masp)}')" class="p-1.5 rounded-lg text-[#005BAC] hover:bg-blue-50" title="Sửa"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button onclick="deleteProduct('${escapeHtml(p.masp)}')" class="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Xóa"><i class="fa-solid fa-trash"></i></button>
                    ` : `<span class="text-xs text-slate-400">Chỉ xem</span>`}
                </td>
            </tr>`).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function openProductModal(maSp = null) {
    const prod = maSp ? cachedProducts.find((p) => p.masp === maSp) : null;
    const isEdit = Boolean(prod);
    const catOptions = cachedCategories.map((c) =>
        `<option value="${escapeHtml(c.madm)}" ${prod?.madm === c.madm ? "selected" : ""}>${escapeHtml(c.tendm)}</option>`
    ).join("");

    const html = `
        <form id="product-form" class="space-y-3.5 text-sm">
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Mã sản phẩm *</label>
                    <input id="f-sp-ma" type="text" required value="${escapeHtml(prod?.masp || "")}" ${isEdit ? "readonly class='w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-mono font-bold'" : "placeholder='VD: SP016' class='w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase'"}>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Danh mục *</label>
                    <select id="f-sp-dm" required class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${catOptions}</select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên sản phẩm *</label>
                <input id="f-sp-ten" type="text" required value="${escapeHtml(prod?.tensp || "")}" placeholder="VD: Bút bi Thiên Long TL-027 đỏ" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Đơn vị tính *</label>
                    <input id="f-sp-dvt" type="text" required value="${escapeHtml(prod?.donvitinh || "Chiếc")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Số lượng tồn *</label>
                    <input id="f-sp-ton" type="number" min="0" required value="${prod?.soluongton ?? 0}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Giá nhập (VNĐ) *</label>
                    <input id="f-sp-gn" type="number" min="0" step="500" required value="${prod?.gianhap ?? 0}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Giá bán (VNĐ) *</label>
                    <input id="f-sp-gb" type="number" min="1" step="500" required value="${prod?.dongia ?? 0}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Ghi chú</label>
                <input id="f-sp-gc" type="text" value="${escapeHtml(prod?.ghichu || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 font-semibold">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white font-bold">${isEdit ? "Cập nhật" : "Thêm mới"}</button>
            </div>
        </form>
    `;
    openModal(isEdit ? `Cập nhật sản phẩm ${prod.masp}` : "Thêm mới sản phẩm", html);

    document.getElementById("product-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const soLuongTon = parseInt(document.getElementById("f-sp-ton").value, 10);
        const giaNhap = parseFloat(document.getElementById("f-sp-gn").value);
        const donGia = parseFloat(document.getElementById("f-sp-gb").value);
        if (isNaN(soLuongTon) || soLuongTon < 0 || isNaN(giaNhap) || giaNhap < 0 || isNaN(donGia) || donGia <= 0) {
            showToast("Vui lòng nhập số hợp lệ: Tồn kho >= 0, Giá nhập >= 0 và Giá bán > 0.", "warning");
            return;
        }
        const payload = {
            ma_sp: document.getElementById("f-sp-ma").value.trim(),
            ten_sp: document.getElementById("f-sp-ten").value.trim(),
            don_vi_tinh: document.getElementById("f-sp-dvt").value.trim(),
            so_luong_ton: soLuongTon,
            gia_nhap: giaNhap,
            don_gia: donGia,
            ma_dm: document.getElementById("f-sp-dm").value,
            ghi_chu: document.getElementById("f-sp-gc").value.trim(),
        };
        try {
            if (isEdit) {
                await apiRequest(`/api/sanpham/${encodeURIComponent(prod.masp)}`, { method: "PUT", body: JSON.stringify(payload) });
                showToast("Cập nhật sản phẩm thành công!", "success");
            } else {
                await apiRequest("/api/sanpham", { method: "POST", body: JSON.stringify(payload) });
                showToast("Thêm mới sản phẩm thành công!", "success");
            }
            closeModal();
            loadSanPhamTable();
        } catch (err) {
            showToast(err.message, "error");
        }
    });
}

async function deleteProduct(maSp) {
    if (!confirm(`Bạn có chắc chắn muốn xóa sản phẩm '${maSp}'?`)) return;
    try {
        await apiRequest(`/api/sanpham/${encodeURIComponent(maSp)}`, { method: "DELETE" });
        showToast("Đã xóa sản phẩm thành công.", "success");
        loadSanPhamTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}

// Danh mục & Nhà cung cấp
async function initDanhMucNccView() {
    await Promise.all([loadCategoriesTable(), loadSuppliersTable()]);
}

async function loadCategoriesTable() {
    const isAdmin = getCurrentUser()?.chucvu === "Quản lý";
    try {
        cachedCategories = await apiRequest("/api/danhmuc");
        const tbody = document.getElementById("dm-table-body");
        tbody.innerHTML = cachedCategories.map((c) => `
            <tr class="hover:bg-slate-50">
                <td class="px-3 py-2.5 font-mono font-bold text-[#005BAC]">${escapeHtml(c.madm)}</td>
                <td class="px-3 py-2.5 font-medium text-slate-800">
                    ${escapeHtml(c.tendm)}
                    ${c.tendanhmuccha ? `<div class="text-[11px] text-slate-400">Thuộc: ${escapeHtml(c.tendanhmuccha)}</div>` : ""}
                </td>
                <td class="px-3 py-2.5 text-center"><span class="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-bold">${c.sosanpham}</span></td>
                <td class="px-3 py-2.5 text-center">
                    ${isAdmin ? `
                        <button onclick="openCategoryModal('${escapeHtml(c.madm)}')" class="p-1 text-[#005BAC] hover:bg-blue-50 rounded"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="deleteCategory('${escapeHtml(c.madm)}')" class="p-1 text-red-600 hover:bg-red-50 rounded"><i class="fa-solid fa-trash"></i></button>
                    ` : `<span class="text-xs text-slate-400">—</span>`}
                </td>
            </tr>`).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function openCategoryModal(maDm = null) {
    const cat = maDm ? cachedCategories.find((c) => c.madm === maDm) : null;
    const isEdit = Boolean(cat);
    const parentOpts = `<option value="">-- Không có danh mục cha --</option>` +
        cachedCategories.filter((c) => c.madm !== maDm).map((c) =>
            `<option value="${escapeHtml(c.madm)}" ${cat?.danhmuccha === c.madm ? "selected" : ""}>${escapeHtml(c.tendm)}</option>`
        ).join("");

    const html = `
        <form id="cat-form" class="space-y-3.5 text-sm">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mã danh mục *</label>
                <input id="f-dm-ma" type="text" required value="${escapeHtml(cat?.madm || "")}" ${isEdit ? "readonly class='w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-mono font-bold'" : "placeholder='VD: DM06' class='w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase'"}>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên danh mục *</label>
                <input id="f-dm-ten" type="text" required value="${escapeHtml(cat?.tendm || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Danh mục cha (tùy chọn)</label>
                <select id="f-dm-cha" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${parentOpts}</select>
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 font-semibold">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] text-white font-bold">${isEdit ? "Cập nhật" : "Thêm mới"}</button>
            </div>
        </form>
    `;
    openModal(isEdit ? `Sửa danh mục ${cat.madm}` : "Thêm danh mục mới", html);

    document.getElementById("cat-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            ma_dm: document.getElementById("f-dm-ma").value.trim(),
            ten_dm: document.getElementById("f-dm-ten").value.trim(),
            danh_muc_cha: document.getElementById("f-dm-cha").value || null,
        };
        try {
            if (isEdit) {
                await apiRequest(`/api/danhmuc/${encodeURIComponent(cat.madm)}`, { method: "PUT", body: JSON.stringify(payload) });
            } else {
                await apiRequest("/api/danhmuc", { method: "POST", body: JSON.stringify(payload) });
            }
            showToast("Lưu danh mục thành công!", "success");
            closeModal();
            loadCategoriesTable();
        } catch (err) {
            showToast(err.message, "error");
        }
    });
}

async function deleteCategory(maDm) {
    if (!confirm(`Xóa danh mục '${maDm}'?`)) return;
    try {
        await apiRequest(`/api/danhmuc/${encodeURIComponent(maDm)}`, { method: "DELETE" });
        showToast("Đã xóa danh mục.", "success");
        loadCategoriesTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function loadSuppliersTable() {
    const isAdmin = getCurrentUser()?.chucvu === "Quản lý";
    try {
        cachedSuppliers = await apiRequest("/api/nhacungcap");
        const tbody = document.getElementById("ncc-table-body");
        tbody.innerHTML = cachedSuppliers.map((n) => `
            <tr class="hover:bg-slate-50">
                <td class="px-3 py-2.5 font-mono font-bold text-[#005BAC]">${escapeHtml(n.mancc)}</td>
                <td class="px-3 py-2.5 font-semibold text-slate-800">${escapeHtml(n.tenncc)}</td>
                <td class="px-3 py-2.5 text-slate-600 whitespace-nowrap">${escapeHtml(n.sodienthoai)}</td>
                <td class="px-3 py-2.5 text-slate-500 text-xs">${escapeHtml(n.diachi)}</td>
                <td class="px-3 py-2.5 text-center whitespace-nowrap">
                    <button onclick="openSupplierModal('${escapeHtml(n.mancc)}')" class="p-1 text-[#005BAC] hover:bg-blue-50 rounded"><i class="fa-solid fa-pen"></i></button>
                    ${isAdmin ? `<button onclick="deleteSupplier('${escapeHtml(n.mancc)}')" class="p-1 text-red-600 hover:bg-red-50 rounded"><i class="fa-solid fa-trash"></i></button>` : ""}
                </td>
            </tr>`).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function openSupplierModal(maNcc = null) {
    const ncc = maNcc ? cachedSuppliers.find((n) => n.mancc === maNcc) : null;
    const isEdit = Boolean(ncc);
    const html = `
        <form id="ncc-form" class="space-y-3.5 text-sm">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mã nhà cung cấp *</label>
                <input id="f-ncc-ma" type="text" required value="${escapeHtml(ncc?.mancc || "")}" ${isEdit ? "readonly class='w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-mono font-bold'" : "placeholder='VD: NCC05' class='w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase'"}>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên nhà cung cấp *</label>
                <input id="f-ncc-ten" type="text" required value="${escapeHtml(ncc?.tenncc || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Số điện thoại *</label>
                <input id="f-ncc-sdt" type="text" required value="${escapeHtml(ncc?.sodienthoai || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Địa chỉ *</label>
                <input id="f-ncc-dc" type="text" required value="${escapeHtml(ncc?.diachi || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 font-semibold">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] text-white font-bold">${isEdit ? "Cập nhật" : "Thêm mới"}</button>
            </div>
        </form>
    `;
    openModal(isEdit ? `Cập nhật NCC ${ncc.mancc}` : "Thêm nhà cung cấp mới", html);

    document.getElementById("ncc-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            ma_ncc: document.getElementById("f-ncc-ma").value.trim(),
            ten_ncc: document.getElementById("f-ncc-ten").value.trim(),
            so_dien_thoai: document.getElementById("f-ncc-sdt").value.trim(),
            dia_chi: document.getElementById("f-ncc-dc").value.trim(),
        };
        try {
            if (isEdit) {
                await apiRequest(`/api/nhacungcap/${encodeURIComponent(ncc.mancc)}`, { method: "PUT", body: JSON.stringify(payload) });
            } else {
                await apiRequest("/api/nhacungcap", { method: "POST", body: JSON.stringify(payload) });
            }
            showToast("Lưu nhà cung cấp thành công!", "success");
            closeModal();
            loadSuppliersTable();
        } catch (err) {
            showToast(err.message, "error");
        }
    });
}

async function deleteSupplier(maNcc) {
    if (!confirm(`Xóa nhà cung cấp '${maNcc}'?`)) return;
    try {
        await apiRequest(`/api/nhacungcap/${encodeURIComponent(maNcc)}`, { method: "DELETE" });
        showToast("Đã xóa nhà cung cấp.", "success");
        loadSuppliersTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}
