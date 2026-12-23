let cachedCategories = [];
let cachedSuppliers = [];
let cachedProducts = [];
let spEventsBound = false;

function isAdminUser() {
    const user = getCurrentUser();
    return Boolean(user && user.chucvu === 'Quản lý');
}

// ==================== SẢN PHẨM ====================

async function initSanPhamView() {
    if (!spEventsBound) {
        spEventsBound = true;
        document.getElementById('sp-search')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadSanPhamTable();
        });
    }

    const isAdmin = isAdminUser();
    document.getElementById('btn-add-sp')?.classList.toggle('hidden', !isAdmin);

    try {
        cachedCategories = await apiRequest('/api/danhmuc');
        const sel = document.getElementById('sp-cat-filter');
        if (sel) {
            const prev = sel.value;
            sel.innerHTML = `<option value="">Tất cả danh mục</option>` +
                cachedCategories.map((c) => `<option value="${escapeHtml(c.madm)}">${escapeHtml(c.tendm)}</option>`).join('');
            sel.value = prev;
        }
    } catch {}

    await loadSanPhamTable();
}

async function loadSanPhamTable() {
    const search = encodeURIComponent(document.getElementById('sp-search')?.value || '');
    const maDm = encodeURIComponent(document.getElementById('sp-cat-filter')?.value || '');
    const tbody = document.getElementById('sp-table-body');
    if (!tbody) return;

    const isAdmin = isAdminUser();
    try {
        cachedProducts = await apiRequest(`/api/sanpham?search=${search}&ma_dm=${maDm}`);
        if (!cachedProducts.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Không tìm thấy sản phẩm nào.</td></tr>`;
            return;
        }

        tbody.innerHTML = cachedProducts.map((sp) => {
            const actionCell = isAdmin
                ? `
                    <button onclick="openProductModal('${escapeHtml(sp.masp)}')" title="Sửa" class="p-1.5 text-[#005BAC] hover:bg-blue-50 rounded-lg transition"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteProduct('${escapeHtml(sp.masp)}')" title="Xóa" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition ml-1"><i class="fa-solid fa-trash-can"></i></button>
                  `
                : `<span class="text-slate-400">-</span>`;

            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-4 py-3 font-bold text-[#005BAC]">${escapeHtml(sp.masp)}</td>
                    <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(sp.tensp)}</td>
                    <td class="px-4 py-3 text-slate-600">${escapeHtml(sp.tendm || sp.madm)}</td>
                    <td class="px-4 py-3 text-slate-500">${escapeHtml(sp.donvitinh)}</td>
                    <td class="px-4 py-3 text-right text-slate-600">${formatVND(sp.gianhap)}</td>
                    <td class="px-4 py-3 text-right font-bold text-slate-900">${formatVND(sp.dongia)}</td>
                    <td class="px-4 py-3 text-right font-bold ${Number(sp.soluongton) === 0 ? 'text-red-600' : Number(sp.soluongton) <= 10 ? 'text-amber-600' : 'text-emerald-700'}">${sp.soluongton}</td>
                    <td class="px-4 py-3 text-center whitespace-nowrap">${actionCell}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openProductModal(maSp = '') {
    if (!isAdminUser()) {
        showToast('Chỉ Quản lý mới có quyền thêm hoặc chỉnh sửa sản phẩm.', 'error');
        return;
    }
    const editing = maSp ? cachedProducts.find((p) => p.masp === maSp) : null;
    const catOpts = cachedCategories.map((c) =>
        `<option value="${escapeHtml(c.madm)}" ${editing && editing.madm === c.madm ? 'selected' : ''}>${escapeHtml(c.tendm)} (${escapeHtml(c.madm)})</option>`
    ).join('');

    const html = `
        <form id="product-form" class="space-y-3.5 text-sm">
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Mã sản phẩm *</label>
                    <input id="f-sp-ma" type="text" required value="${escapeHtml(editing ? editing.masp : '')}" ${editing ? 'readonly' : ''} placeholder="VD: SP016"
                        class="w-full px-3 py-2 rounded-xl border border-slate-300 ${editing ? 'bg-slate-100' : ''}">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Danh mục *</label>
                    <select id="f-sp-dm" required class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${catOpts}</select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên sản phẩm *</label>
                <input id="f-sp-ten" type="text" required value="${escapeHtml(editing ? editing.tensp : '')}" placeholder="Nhập tên sản phẩm..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Đơn vị tính *</label>
                    <input id="f-sp-dvt" type="text" required value="${escapeHtml(editing ? editing.donvitinh : 'Chiếc')}" placeholder="Chiếc, Quyển, Hộp..."
                        class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">${editing ? 'Số lượng tồn (qua Kho/POS)' : 'Số lượng tồn đầu kỳ *'}</label>
                    <input id="f-sp-ton" type="number" min="0" required value="${editing ? editing.soluongton : 0}" ${editing ? 'readonly title="Tồn kho được cập nhật tự động qua Phiếu nhập kho và Hóa đơn bán hàng"' : ''}
                        class="w-full px-3 py-2 rounded-xl border border-slate-300 ${editing ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}">
                </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Giá nhập (VNĐ) *</label>
                    <input id="f-sp-gn" type="number" min="0" step="500" required value="${editing ? Math.round(editing.gianhap) : 0}"
                        class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Giá bán (VNĐ) *</label>
                    <input id="f-sp-gb" type="number" min="500" step="500" required value="${editing ? Math.round(editing.dongia) : 5000}"
                        class="w-full px-3 py-2 rounded-xl border border-slate-300">
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Ghi chú</label>
                <input id="f-sp-gc" type="text" value="${escapeHtml(editing ? (editing.ghichu || '') : '')}" placeholder="Ghi chú thêm (nếu có)..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">Lưu sản phẩm</button>
            </div>
        </form>
    `;
    openModal(editing ? `Cập nhật sản phẩm ${editing.masp}` : 'Thêm sản phẩm mới', html);

    document.getElementById('product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            ma_sp: document.getElementById('f-sp-ma').value.trim(),
            ten_sp: document.getElementById('f-sp-ten').value.trim(),
            don_vi_tinh: document.getElementById('f-sp-dvt').value.trim(),
            so_luong_ton: parseInt(document.getElementById('f-sp-ton').value || '0', 10),
            gia_nhap: parseFloat(document.getElementById('f-sp-gn').value || '0'),
            don_gia: parseFloat(document.getElementById('f-sp-gb').value || '0'),
            ma_dm: document.getElementById('f-sp-dm').value,
            ghi_chu: document.getElementById('f-sp-gc').value.trim(),
        };
        if (payload.don_gia <= 0) {
            showToast('Giá bán lẻ niêm yết phải lớn hơn 0.', 'warning');
            return;
        }
        if (payload.don_gia < payload.gia_nhap) {
            showToast('Giá bán niêm yết không được nhỏ hơn giá nhập.', 'warning');
            return;
        }
        try {
            if (editing) {
                await apiRequest(`/api/sanpham/${encodeURIComponent(editing.masp)}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã cập nhật sản phẩm ${editing.masp}.`, 'success');
            } else {
                await apiRequest('/api/sanpham', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã thêm sản phẩm ${payload.ma_sp}.`, 'success');
            }
            closeModal();
            await loadSanPhamTable();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

async function deleteProduct(maSp) {
    if (!isAdminUser()) return;
    if (!confirm(`Bạn có chắc muốn xóa sản phẩm '${maSp}'?`)) return;
    try {
        await apiRequest(`/api/sanpham/${encodeURIComponent(maSp)}`, { method: 'DELETE' });
        showToast(`Đã xóa sản phẩm ${maSp}.`, 'success');
        await loadSanPhamTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== DANH MỤC & NHÀ CUNG CẤP ====================

async function initDanhMucView() {
    const isAdmin = isAdminUser();
    // Khóa chặt cả nút + Thêm Danh mục lẫn nút + Thêm NCC đối với Nhân viên kho (theo mục 2.2 báo cáo)
    document.getElementById('btn-add-dm')?.classList.toggle('hidden', !isAdmin);
    document.getElementById('btn-add-ncc')?.classList.toggle('hidden', !isAdmin);

    await Promise.all([loadDanhMucTable(), loadNhaCungCapTable()]);
}

async function loadDanhMucTable() {
    const tbody = document.getElementById('dm-table-body');
    if (!tbody) return;
    const isAdmin = isAdminUser();

    try {
        cachedCategories = await apiRequest('/api/danhmuc');
        if (!cachedCategories.length) {
            tbody.innerHTML = `<tr><td colspan="4" class="px-3 py-6 text-center text-slate-400">Chưa có danh mục nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = cachedCategories.map((dm) => {
            const actions = isAdmin
                ? `
                    <button onclick="openCategoryModal('${escapeHtml(dm.madm)}')" title="Sửa" class="p-1.5 text-[#005BAC] hover:bg-blue-50 rounded-lg"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteCategory('${escapeHtml(dm.madm)}')" title="Xóa" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg ml-1"><i class="fa-solid fa-trash-can"></i></button>
                  `
                : `<span class="text-slate-400">-</span>`;

            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-3 py-2.5 font-bold text-[#005BAC]">${escapeHtml(dm.madm)}</td>
                    <td class="px-3 py-2.5 font-medium text-slate-800">${escapeHtml(dm.tendm)}</td>
                    <td class="px-3 py-2.5 text-center"><span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">${dm.so_sp || 0}</span></td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openCategoryModal(maDm = '') {
    if (!isAdminUser()) {
        showToast('Chỉ Quản lý mới có quyền thêm hoặc sửa danh mục.', 'error');
        return;
    }
    const editing = maDm ? cachedCategories.find((c) => c.madm === maDm) : null;
    const parentOpts = `<option value="">(Không có danh mục cha)</option>` +
        cachedCategories
            .filter((c) => !editing || c.madm !== editing.madm)
            .map((c) => `<option value="${escapeHtml(c.madm)}" ${editing && editing.danhmuccha === c.madm ? 'selected' : ''}>${escapeHtml(c.tendm)} (${escapeHtml(c.madm)})</option>`)
            .join('');

    const html = `
        <form id="category-form" class="space-y-3.5 text-sm">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mã danh mục *</label>
                <input id="f-dm-ma" type="text" required value="${escapeHtml(editing ? editing.madm : '')}" ${editing ? 'readonly' : ''} placeholder="VD: DM06"
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 ${editing ? 'bg-slate-100' : ''}">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên danh mục *</label>
                <input id="f-dm-ten" type="text" required value="${escapeHtml(editing ? editing.tendm : '')}" placeholder="Nhập tên danh mục..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Danh mục cha (tùy chọn)</label>
                <select id="f-dm-cha" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${parentOpts}</select>
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">Lưu danh mục</button>
            </div>
        </form>
    `;
    openModal(editing ? `Cập nhật danh mục ${editing.madm}` : 'Thêm danh mục mới', html);

    document.getElementById('category-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            ma_dm: document.getElementById('f-dm-ma').value.trim(),
            ten_dm: document.getElementById('f-dm-ten').value.trim(),
            danh_muc_cha: document.getElementById('f-dm-cha').value || null,
        };
        try {
            if (editing) {
                await apiRequest(`/api/danhmuc/${encodeURIComponent(editing.madm)}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã cập nhật danh mục ${editing.madm}.`, 'success');
            } else {
                await apiRequest('/api/danhmuc', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã thêm danh mục ${payload.ma_dm}.`, 'success');
            }
            closeModal();
            await loadDanhMucTable();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

async function deleteCategory(maDm) {
    if (!isAdminUser()) return;
    if (!confirm(`Bạn có chắc muốn xóa danh mục '${maDm}'?`)) return;
    try {
        await apiRequest(`/api/danhmuc/${encodeURIComponent(maDm)}`, { method: 'DELETE' });
        showToast(`Đã xóa danh mục ${maDm}.`, 'success');
        await loadDanhMucTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function loadNhaCungCapTable() {
    const tbody = document.getElementById('ncc-table-body');
    if (!tbody) return;
    const isAdmin = isAdminUser();

    try {
        cachedSuppliers = await apiRequest('/api/nhacungcap');
        if (!cachedSuppliers.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="px-3 py-6 text-center text-slate-400">Chưa có nhà cung cấp nào.</td></tr>`;
            return;
        }
        tbody.innerHTML = cachedSuppliers.map((ncc) => {
            // Chỉ Quản lý mới có nút Sửa & Xóa Nhà cung cấp; Nhân viên kho chỉ xem (hiện dấu '-')
            const actions = isAdmin
                ? `
                    <button onclick="openSupplierModal('${escapeHtml(ncc.mancc)}')" title="Sửa" class="p-1.5 text-[#005BAC] hover:bg-blue-50 rounded-lg"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteSupplier('${escapeHtml(ncc.mancc)}')" title="Xóa" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg ml-1"><i class="fa-solid fa-trash-can"></i></button>
                  `
                : `<span class="text-slate-400">-</span>`;

            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-3 py-2.5 font-bold text-[#005BAC] whitespace-nowrap">${escapeHtml(ncc.mancc)}</td>
                    <td class="px-3 py-2.5 font-medium text-slate-800">${escapeHtml(ncc.tenncc)}</td>
                    <td class="px-3 py-2.5 text-slate-600 whitespace-nowrap">${escapeHtml(ncc.sodienthoai)}</td>
                    <td class="px-3 py-2.5 text-slate-500 text-xs">${escapeHtml(ncc.diachi)}</td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openSupplierModal(maNcc = '') {
    if (!isAdminUser()) {
        showToast('Chỉ Quản lý cửa hàng mới có quyền thêm, sửa hoặc xóa Nhà cung cấp.', 'error');
        return;
    }
    const editing = maNcc ? cachedSuppliers.find((n) => n.mancc === maNcc) : null;
    const html = `
        <form id="supplier-form" class="space-y-3.5 text-sm">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mã nhà cung cấp *</label>
                <input id="f-ncc-ma" type="text" required value="${escapeHtml(editing ? editing.mancc : '')}" ${editing ? 'readonly' : ''} placeholder="VD: NCC05"
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 ${editing ? 'bg-slate-100' : ''}">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên nhà cung cấp *</label>
                <input id="f-ncc-ten" type="text" required value="${escapeHtml(editing ? editing.tenncc : '')}" placeholder="Nhập tên đơn vị cung cấp..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Số điện thoại *</label>
                <input id="f-ncc-sdt" type="text" required value="${escapeHtml(editing ? editing.sodienthoai : '')}" placeholder="VD: 024 3852 1030"
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Địa chỉ *</label>
                <input id="f-ncc-dc" type="text" required value="${escapeHtml(editing ? editing.diachi : '')}" placeholder="Nhập địa chỉ trụ sở / kho..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">Lưu nhà cung cấp</button>
            </div>
        </form>
    `;
    openModal(editing ? `Cập nhật NCC ${editing.mancc}` : 'Thêm Nhà cung cấp mới', html);

    document.getElementById('supplier-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            ma_ncc: document.getElementById('f-ncc-ma').value.trim(),
            ten_ncc: document.getElementById('f-ncc-ten').value.trim(),
            so_dien_thoai: document.getElementById('f-ncc-sdt').value.trim(),
            dia_chi: document.getElementById('f-ncc-dc').value.trim(),
        };
        try {
            if (editing) {
                await apiRequest(`/api/nhacungcap/${encodeURIComponent(editing.mancc)}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã cập nhật nhà cung cấp ${editing.mancc}.`, 'success');
            } else {
                await apiRequest('/api/nhacungcap', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã thêm nhà cung cấp ${payload.ma_ncc}.`, 'success');
            }
            closeModal();
            await loadNhaCungCapTable();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

async function deleteSupplier(maNcc) {
    if (!isAdminUser()) return;
    if (!confirm(`Bạn có chắc muốn xóa nhà cung cấp '${maNcc}'?`)) return;
    try {
        await apiRequest(`/api/nhacungcap/${encodeURIComponent(maNcc)}`, { method: 'DELETE' });
        showToast(`Đã xóa nhà cung cấp ${maNcc}.`, 'success');
        await loadNhaCungCapTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
