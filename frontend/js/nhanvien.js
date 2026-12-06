let cachedStaff = [];

async function loadNhanVienTable() {
    try {
        cachedStaff = await apiRequest("/api/nhanvien");
        const me = getCurrentUser();
        const tbody = document.getElementById("nv-table-body");
        tbody.innerHTML = cachedStaff.map((nv) => {
            const active = Boolean(nv.trangthai);
            const roleColors = {
                "Quản lý": "bg-blue-100 text-[#005BAC]",
                "Nhân viên bán hàng": "bg-emerald-100 text-emerald-700",
                "Nhân viên kho": "bg-amber-100 text-amber-800",
            };
            return `
            <tr class="${active ? "" : "opacity-60 bg-slate-50"} hover:bg-slate-50">
                <td class="px-4 py-3 font-mono font-bold text-[#005BAC]">${escapeHtml(nv.manv)}</td>
                <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(nv.tennv)} ${nv.manv === me?.manv ? '<span class="text-[10px] bg-slate-200 px-1.5 py-0.5 rounded ml-1">Bạn</span>' : ""}</td>
                <td class="px-4 py-3 font-mono text-slate-600">${escapeHtml(nv.tendangnhap)}</td>
                <td class="px-4 py-3"><span class="px-2.5 py-1 rounded-full text-xs font-bold ${roleColors[nv.chucvu] || "bg-slate-100"}">${escapeHtml(nv.chucvu)}</span></td>
                <td class="px-4 py-3 text-center">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold ${active ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-600 border border-red-200"}">
                        ${active ? "Đang hoạt động" : "Đã khóa"}
                    </span>
                </td>
                <td class="px-4 py-3 text-center space-x-1">
                    <button onclick="openStaffModal('${escapeHtml(nv.manv)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold text-[#005BAC] bg-blue-50 hover:bg-[#005BAC] hover:text-white transition">Sửa</button>
                    ${nv.manv !== me?.manv ? `
                        <button onclick="toggleStaffStatus('${escapeHtml(nv.manv)}', ${!active})" class="px-2.5 py-1 rounded-lg text-xs font-bold ${active ? "text-red-600 bg-red-50 hover:bg-red-600 hover:text-white" : "text-emerald-700 bg-emerald-50 hover:bg-emerald-600 hover:text-white"} transition">
                            ${active ? "Vô hiệu hóa" : "Kích hoạt"}
                        </button>` : ""}
                </td>
            </tr>`;
        }).join("");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function openStaffModal(maNv = null) {
    const nv = maNv ? cachedStaff.find((x) => x.manv === maNv) : null;
    const isEdit = Boolean(nv);
    const roles = ["Quản lý", "Nhân viên bán hàng", "Nhân viên kho"];
    const roleOpts = roles.map((r) => `<option value="${r}" ${nv?.chucvu === r ? "selected" : ""}>${r}</option>`).join("");

    const html = `
        <form id="staff-form" class="space-y-3.5 text-sm">
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Mã nhân viên *</label>
                    <input id="f-nv-ma" type="text" required value="${escapeHtml(nv?.manv || "")}" ${isEdit ? "readonly class='w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-mono font-bold'" : "placeholder='VD: NV05' class='w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase'"}>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Chức vụ / Vai trò *</label>
                    <select id="f-nv-role" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">${roleOpts}</select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Họ tên nhân viên *</label>
                <input id="f-nv-ten" type="text" required value="${escapeHtml(nv?.tennv || "")}" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Tên đăng nhập *</label>
                <input id="f-nv-user" type="text" required value="${escapeHtml(nv?.tendangnhap || "")}" ${isEdit ? "readonly class='w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 font-mono'" : "placeholder='VD: nvbanhang2' class='w-full px-3 py-2 rounded-xl border border-slate-300 font-mono'"}>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">${isEdit ? "Đặt lại mật khẩu mới (bỏ trống nếu giữ nguyên)" : "Mật khẩu * (tối thiểu 6 ký tự)"}</label>
                <input id="f-nv-pass" type="password" ${isEdit ? "" : "required minlength='6'"} placeholder="••••••" class="w-full px-3 py-2 rounded-xl border border-slate-300">
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 font-semibold">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-[#005BAC] text-white font-bold">${isEdit ? "Cập nhật" : "Tạo tài khoản"}</button>
            </div>
        </form>
    `;
    openModal(isEdit ? `Cập nhật nhân viên ${nv.manv}` : "Thêm nhân viên mới", html);

    document.getElementById("staff-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            if (isEdit) {
                await apiRequest(`/api/nhanvien/${encodeURIComponent(nv.manv)}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        ten_nv: document.getElementById("f-nv-ten").value.trim(),
                        chuc_vu: document.getElementById("f-nv-role").value,
                        trang_thai: Boolean(nv.trangthai),
                        mat_khau: document.getElementById("f-nv-pass").value || null,
                    }),
                });
                showToast("Cập nhật tài khoản nhân viên thành công!", "success");
            } else {
                await apiRequest("/api/nhanvien", {
                    method: "POST",
                    body: JSON.stringify({
                        ma_nv: document.getElementById("f-nv-ma").value.trim(),
                        ten_nv: document.getElementById("f-nv-ten").value.trim(),
                        chuc_vu: document.getElementById("f-nv-role").value,
                        ten_dang_nhap: document.getElementById("f-nv-user").value.trim(),
                        mat_khau: document.getElementById("f-nv-pass").value,
                    }),
                });
                showToast("Tạo tài khoản nhân viên mới thành công!", "success");
            }
            closeModal();
            loadNhanVienTable();
        } catch (err) {
            showToast(err.message, "error");
        }
    });
}

async function toggleStaffStatus(maNv, newStatus) {
    const label = newStatus ? "kích hoạt lại" : "vô hiệu hóa";
    if (!confirm(`Bạn có chắc chắn muốn ${label} tài khoản '${maNv}'?`)) return;
    try {
        await apiRequest(`/api/nhanvien/${encodeURIComponent(maNv)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ trang_thai: newStatus }),
        });
        showToast(`Đã ${label} tài khoản ${maNv}.`, "success");
        loadNhanVienTable();
    } catch (err) {
        showToast(err.message, "error");
    }
}
