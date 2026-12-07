let cachedStaff = [];

async function loadNhanVienTable() {
    const tbody = document.getElementById('nv-table-body');
    if (!tbody) return;
    const me = getCurrentUser();

    try {
        cachedStaff = await apiRequest('/api/nhanvien');
        if (!cachedStaff.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Chưa có nhân viên nào.</td></tr>`;
            return;
        }

        tbody.innerHTML = cachedStaff.map((nv) => {
            const active = Boolean(nv.trangthai);
            const isSelf = me && me.manv === nv.manv;
            const roleBadge = nv.chucvu === 'Quản lý'
                ? 'bg-blue-50 text-[#005BAC] border-blue-200'
                : nv.chucvu === 'Nhân viên bán hàng'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200';
            const statusBadge = active
                ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Đang làm việc</span>`
                : `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">Đã vô hiệu hóa</span>`;

            const toggleBtn = isSelf
                ? `<button disabled title="Không thể tự khóa tài khoản đang đăng nhập" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 text-xs font-semibold cursor-not-allowed">Đang dùng</button>`
                : active
                    ? `<button onclick="toggleStaffStatus('${escapeHtml(nv.manv)}', false)" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 text-xs font-bold transition">Vô hiệu hóa</button>`
                    : `<button onclick="toggleStaffStatus('${escapeHtml(nv.manv)}', true)" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-xs font-bold transition">Kích hoạt</button>`;

            return `
                <tr class="hover:bg-slate-50">
                    <td class="px-4 py-3 font-bold text-[#005BAC]">${escapeHtml(nv.manv)}</td>
                    <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(nv.tennv)}</td>
                    <td class="px-4 py-3 font-mono text-xs text-slate-600">${escapeHtml(nv.tendangnhap)}</td>
                    <td class="px-4 py-3"><span class="px-2.5 py-1 rounded-full text-xs font-bold border ${roleBadge}">${escapeHtml(nv.chucvu)}</span></td>
                    <td class="px-4 py-3 text-center">${statusBadge}</td>
                    <td class="px-4 py-3 text-center whitespace-nowrap space-x-1">
                        <button onclick="openStaffModal('${escapeHtml(nv.manv)}')" title="Sửa thông tin" class="p-1.5 text-[#005BAC] hover:bg-blue-50 rounded-lg"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="openResetPasswordModal('${escapeHtml(nv.manv)}')" title="Đặt lại mật khẩu" class="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"><i class="fa-solid fa-key"></i></button>
                        ${toggleBtn}
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openStaffModal(maNv = '') {
    const editing = maNv ? cachedStaff.find((n) => n.manv === maNv) : null;
    const roles = ['Quản lý', 'Nhân viên bán hàng', 'Nhân viên kho'];
    const roleOpts = roles.map((r) =>
        `<option value="${r}" ${editing && editing.chucvu === r ? 'selected' : ''}>${r}</option>`
    ).join('');

    const html = `
        <form id="staff-form" class="space-y-3.5 text-sm">
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Mã nhân viên *</label>
                    <input id="f-nv-ma" type="text" required value="${escapeHtml(editing ? editing.manv : '')}" ${editing ? 'readonly' : ''} placeholder="VD: NV05"
                        class="w-full px-3 py-2 rounded-xl border border-slate-300 ${editing ? 'bg-slate-100' : ''}">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Chức vụ / Quyền *</label>
                    <select id="f-nv-role" required class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${roleOpts}</select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Họ tên nhân viên *</label>
                <input id="f-nv-ten" type="text" required value="${escapeHtml(editing ? editing.tennv : '')}" placeholder="Nhập họ và tên..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            ${!editing ? `
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Tên đăng nhập *</label>
                        <input id="f-nv-user" type="text" required placeholder="VD: thungan2"
                            class="w-full px-3 py-2 rounded-xl border border-slate-300">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">Mật khẩu (>= 6 ký tự) *</label>
                        <input id="f-nv-pass" type="password" required minlength="6" placeholder="Tối thiểu 6 ký tự"
                            class="w-full px-3 py-2 rounded-xl border border-slate-300">
                    </div>
                </div>
            ` : ''}
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] hover:bg-[#004482] text-white text-xs font-bold">${editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}</button>
            </div>
        </form>
    `;
    openModal(editing ? `Cập nhật nhân viên ${editing.manv}` : 'Thêm nhân viên mới', html);

    document.getElementById('staff-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            if (editing) {
                await apiRequest(`/api/nhanvien/${encodeURIComponent(editing.manv)}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        ten_nv: document.getElementById('f-nv-ten').value.trim(),
                        chuc_vu: document.getElementById('f-nv-role').value,
                    }),
                });
                showToast(`Đã cập nhật nhân viên ${editing.manv}.`, 'success');
            } else {
                const payload = {
                    ma_nv: document.getElementById('f-nv-ma').value.trim(),
                    ten_nv: document.getElementById('f-nv-ten').value.trim(),
                    chuc_vu: document.getElementById('f-nv-role').value,
                    ten_dang_nhap: document.getElementById('f-nv-user').value.trim(),
                    mat_khau: document.getElementById('f-nv-pass').value,
                };
                await apiRequest('/api/nhanvien', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast(`Đã tạo tài khoản '${payload.ten_dang_nhap}' thành công!`, 'success');
            }
            closeModal();
            await loadNhanVienTable();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function openResetPasswordModal(maNv) {
    const html = `
        <form id="reset-pw-form" class="space-y-3.5 text-sm">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mật khẩu mới cho ${escapeHtml(maNv)} (>= 6 ký tự)</label>
                <input id="f-nv-newpw" type="password" required minlength="6" placeholder="Nhập mật khẩu mới..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">Đặt lại mật khẩu</button>
            </div>
        </form>
    `;
    openModal(`Đặt lại mật khẩu — ${maNv}`, html);

    document.getElementById('reset-pw-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await apiRequest(`/api/nhanvien/${encodeURIComponent(maNv)}/password`, {
                method: 'PUT',
                body: JSON.stringify({ mat_khau_moi: document.getElementById('f-nv-newpw').value }),
            });
            showToast(`Đã đặt lại mật khẩu cho ${maNv}.`, 'success');
            closeModal();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

async function toggleStaffStatus(maNv, trangThai) {
    const label = trangThai ? 'kích hoạt lại' : 'vô hiệu hóa';
    if (!confirm(`Bạn có chắc muốn ${label} tài khoản nhân viên '${maNv}'?`)) return;
    try {
        await apiRequest(`/api/nhanvien/${encodeURIComponent(maNv)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ trang_thai: trangThai }),
        });
        showToast(`Đã ${label} tài khoản ${maNv}.`, 'success');
        await loadNhanVienTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
