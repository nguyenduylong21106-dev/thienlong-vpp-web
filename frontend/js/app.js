let activeView = '';

const VIEW_META = {
    thongke: 'Thống kê & Báo cáo kinh doanh',
    pos: 'Bán hàng tại quầy (POS)',
    hoadon: 'Lịch sử Hóa đơn bán lẻ',
    kho: 'Quản lý Kho & Nhập hàng',
    sanpham: 'Quản lý Sản phẩm',
    danhmuc: 'Danh mục & Nhà cung cấp',
    nhanvien: 'Quản lý Nhân viên & Phân quyền',
};

function quickFillLogin(username, password) {
    const u = document.getElementById('login-username');
    const p = document.getElementById('login-password');
    if (u) u.value = username;
    if (p) p.value = password;
    const err = document.getElementById('login-error');
    if (err) err.classList.add('hidden');
}

function setPasswordVisibility(show) {
    const pw = document.getElementById('login-password');
    const cb = document.getElementById('show-password-cb');
    const eye = document.getElementById('toggle-password-eye');
    if (pw) pw.type = show ? 'text' : 'password';
    if (cb) cb.checked = show;
    if (eye) eye.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
}

function showLoginScreen() {
    document.getElementById('app-shell')?.classList.add('hidden');
    document.getElementById('login-screen')?.classList.remove('hidden');
}

function getInitials(name) {
    const parts = String(name || 'NV').trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return String(name || 'NV').slice(0, 2).toUpperCase();
}

function getDefaultViewForRole(role) {
    if (role === 'Quản lý') return 'thongke';
    if (role === 'Nhân viên bán hàng') return 'pos';
    if (role === 'Nhân viên kho') return 'kho';
    return 'sanpham';
}

function showAppShell(user) {
    document.getElementById('login-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');

    document.getElementById('user-name').textContent = user.tennv || user.tendangnhap;
    document.getElementById('user-role').textContent = user.chucvu;
    document.getElementById('user-avatar').textContent = getInitials(user.tennv);

    const role = user.chucvu;
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((item) => {
        const roles = (item.getAttribute('data-roles') || '').split(',').map((s) => s.trim());
        if (roles.includes(role)) {
            item.classList.remove('hidden');
        } else {
            item.classList.add('hidden');
        }
    });

    const defaultView = getDefaultViewForRole(role);
    navigateTo(defaultView);
}

function navigateTo(viewName) {
    const user = getCurrentUser();
    if (!user) return showLoginScreen();

    const navItem = document.querySelector(`#sidebar-nav .nav-item[data-view="${viewName}"]`);
    if (navItem) {
        const allowed = (navItem.getAttribute('data-roles') || '').split(',').map((s) => s.trim());
        if (!allowed.includes(user.chucvu)) {
            showToast('Bạn không có quyền truy cập phân hệ này.', 'error');
            return;
        }
    }

    activeView = viewName;
    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.add('hidden'));
    document.getElementById(`view-${viewName}`)?.classList.remove('hidden');

    document.querySelectorAll('#sidebar-nav .nav-item').forEach((item) => {
        item.classList.toggle('active', item.getAttribute('data-view') === viewName);
    });

    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = VIEW_META[viewName] || 'Hệ thống Quản lý';

    if (viewName === 'thongke' && typeof initThongKeView === 'function') initThongKeView();
    if (viewName === 'pos' && typeof initPOSView === 'function') initPOSView();
    if (viewName === 'hoadon' && typeof loadHoaDonList === 'function') loadHoaDonList();
    if (viewName === 'kho' && typeof initKhoView === 'function') initKhoView();
    if (viewName === 'sanpham' && typeof initSanPhamView === 'function') initSanPhamView();
    if (viewName === 'danhmuc' && typeof initDanhMucView === 'function') initDanhMucView();
    if (viewName === 'nhanvien' && typeof loadNhanVienTable === 'function') loadNhanVienTable();
}

function logout() {
    clearSession();
    if (typeof resetPOSState === 'function') resetPOSState();
    const pw = document.getElementById('login-password');
    if (pw) pw.value = '';
    setPasswordVisibility(false);
    showLoginScreen();
    showToast('Đã đăng xuất khỏi hệ thống.', 'info');
}

function updateLiveClock() {
    const el = document.getElementById('live-clock');
    if (!el) return;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    el.textContent = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

document.addEventListener('DOMContentLoaded', async () => {
    updateLiveClock();
    setInterval(updateLiveClock, 1000);

    // Sync show password checkbox & eye button
    const cb = document.getElementById('show-password-cb');
    const eye = document.getElementById('toggle-password-eye');
    if (cb) cb.addEventListener('change', (e) => setPasswordVisibility(e.target.checked));
    if (eye) eye.addEventListener('click', () => setPasswordVisibility(!cb.checked));

    // Enter on username moves focus to password
    const userInput = document.getElementById('login-username');
    if (userInput) {
        userInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('login-password')?.focus();
            }
        });
    }

    // Login form submission
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const errBox = document.getElementById('login-error');
            const errText = document.getElementById('login-error-text');
            const btn = document.getElementById('login-submit-btn');

            const username = (document.getElementById('login-username')?.value || '').trim();
            const password = document.getElementById('login-password')?.value || '';

            if (!username || !password) {
                errText.textContent = 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.';
                errBox.classList.remove('hidden');
                return;
            }

            errBox.classList.add('hidden');
            btn.disabled = true;
            try {
                const res = await apiRequest('/api/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({ ten_dang_nhap: username, mat_khau: password }),
                });
                saveSession(res.access_token, res.user);
                showToast(`Chào mừng ${res.user.tennv} (${res.user.chucvu})!`, 'success');
                showAppShell(res.user);
            } catch (err) {
                errText.textContent = err.message || 'Tên đăng nhập hoặc mật khẩu không đúng.';
                errBox.classList.remove('hidden');
            } finally {
                btn.disabled = false;
            }
        });
    }

    // Sidebar clicks
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((item) => {
        item.addEventListener('click', () => navigateTo(item.getAttribute('data-view')));
    });

    // Global keyboard shortcuts for POS (F2 search, F9 checkout, Escape close modal)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
        }
        if (activeView === 'pos') {
            if (e.key === 'F2') {
                e.preventDefault();
                const search = document.getElementById('pos-search');
                if (search) {
                    search.focus();
                    search.select();
                }
            } else if (e.key === 'F9') {
                e.preventDefault();
                if (typeof submitPOSCheckout === 'function') submitPOSCheckout();
            }
        }
    });

    // Close modal when clicking backdrop
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal();
        });
    }

    // Auto-restore session if token exists
    const token = getToken();
    if (token) {
        try {
            const me = await apiRequest('/api/auth/me');
            saveSession(token, me);
            showAppShell(me);
        } catch {
            clearSession();
            showLoginScreen();
        }
    } else {
        showLoginScreen();
    }
});
