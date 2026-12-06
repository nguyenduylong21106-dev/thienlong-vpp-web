let activeView = "";

const VIEW_TITLES = {
    thongke: "Thống kê & Báo cáo kinh doanh",
    pos: "Bán hàng tại quầy (POS)",
    hoadon: "Lịch sử Hóa đơn bán hàng",
    kho: "Quản lý Kho & Nhập hàng",
    sanpham: "Quản lý Sản phẩm",
    danhmuc: "Danh mục & Nhà cung cấp",
    nhanvien: "Quản lý Nhân viên & Phân quyền",
};

function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const styles = {
        success: "bg-emerald-600 text-white border-emerald-700",
        error: "bg-red-600 text-white border-red-700",
        warning: "bg-amber-500 text-white border-amber-600",
        info: "bg-[#005BAC] text-white border-blue-800",
    };
    const icons = {
        success: "fa-circle-check",
        error: "fa-circle-exclamation",
        warning: "fa-triangle-exclamation",
        info: "fa-circle-info",
    };
    const div = document.createElement("div");
    div.className = `toast-item pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold ${styles[type] || styles.info}`;
    div.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span class="flex-1">${escapeHtml(message)}</span>`;
    container.appendChild(div);
    setTimeout(() => {
        div.style.opacity = "0";
        div.style.transition = "opacity 0.25s ease";
        setTimeout(() => div.remove(), 250);
    }, 3200);
}

function openModal(title, htmlContent, maxWidthClass = "max-w-lg") {
    const box = document.getElementById("modal-box");
    box.className = `bg-white rounded-2xl shadow-2xl w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto fade-in`;
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-content").innerHTML = htmlContent;
    document.getElementById("modal-overlay").classList.remove("hidden");
}

function closeModal() {
    document.getElementById("modal-overlay").classList.add("hidden");
    document.getElementById("modal-content").innerHTML = "";
}

function quickFillLogin(u, p) {
    document.getElementById("login-username").value = u;
    document.getElementById("login-password").value = p;
    document.getElementById("login-error").classList.add("hidden");
    document.getElementById("login-username").focus();
}

function showLoginScreen() {
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("login-screen").classList.remove("hidden");
    document.getElementById("login-error").classList.add("hidden");
}

function showAppShell(user) {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");

    document.getElementById("user-name").textContent = user.tennv;
    document.getElementById("user-role").textContent = user.chucvu;
    const initials = user.tennv.trim().split(" ").slice(-2).map((w) => w[0]).join("").toUpperCase();
    document.getElementById("user-avatar").textContent = initials || "NV";

    // Role-based sidebar visibility
    const navItems = document.querySelectorAll("#sidebar-nav .nav-item");
    navItems.forEach((item) => {
        const roles = (item.dataset.roles || "").split(",");
        if (roles.includes(user.chucvu)) {
            item.classList.remove("hidden");
        } else {
            item.classList.add("hidden");
        }
    });

    // Role-based button visibility
    const isAdmin = user.chucvu === "Quản lý";
    const addSpBtn = document.getElementById("btn-add-sp");
    const addDmBtn = document.getElementById("btn-add-dm");
    if (addSpBtn) addSpBtn.classList.toggle("hidden", !isAdmin);
    if (addDmBtn) addDmBtn.classList.toggle("hidden", !isAdmin);

    // Default route per role (Chuẩn mục 2.9.4 trong báo cáo)
    if (user.chucvu === "Nhân viên bán hàng") {
        navigateTo("pos");
    } else if (user.chucvu === "Nhân viên kho") {
        navigateTo("kho");
    } else {
        navigateTo("thongke");
    }
}

function navigateTo(view) {
    activeView = view;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll("#sidebar-nav .nav-item").forEach((item) => {
        item.classList.toggle("active", item.dataset.view === view);
    });
    document.getElementById("page-title").textContent = VIEW_TITLES[view] || "Hệ thống Quản lý";

    if (view === "thongke") initThongKeView();
    else if (view === "pos") initPOSView();
    else if (view === "hoadon") loadHoaDonList();
    else if (view === "kho") initKhoView();
    else if (view === "sanpham") initSanPhamView();
    else if (view === "danhmuc") initDanhMucNccView();
    else if (view === "nhanvien") loadNhanVienTable();
}

function logout() {
    clearSession();
    showToast("Đã đăng xuất khỏi hệ thống.", "info");
    showLoginScreen();
}

function updateLiveClock() {
    const el = document.getElementById("live-clock");
    if (!el) return;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    el.textContent = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

// Init listeners
document.addEventListener("DOMContentLoaded", async () => {
    setInterval(updateLiveClock, 1000);
    updateLiveClock();

    // Password toggle
    const pwdInput = document.getElementById("login-password");
    const showCb = document.getElementById("show-password-cb");
    const eyeBtn = document.getElementById("toggle-password-eye");
    const syncPwdVisibility = (visible) => {
        pwdInput.type = visible ? "text" : "password";
        showCb.checked = visible;
        eyeBtn.innerHTML = visible ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
    };
    showCb.addEventListener("change", () => syncPwdVisibility(showCb.checked));
    eyeBtn.addEventListener("click", () => syncPwdVisibility(pwdInput.type === "password"));

    // Login form submit
    document.getElementById("login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const username = document.getElementById("login-username").value.trim();
        const password = document.getElementById("login-password").value;
        const errBox = document.getElementById("login-error");
        const errText = document.getElementById("login-error-text");

        if (!username || !password) {
            errText.textContent = "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.";
            errBox.classList.remove("hidden");
            return;
        }
        errBox.classList.add("hidden");
        const btn = document.getElementById("login-submit-btn");
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang xác thực...';
        try {
            const res = await apiRequest("/api/auth/login", {
                method: "POST",
                body: JSON.stringify({ ten_dang_nhap: username, mat_khau: password }),
            });
            setSession(res.access_token, res.user);
            showToast(`Xin chào ${res.user.tennv} (${res.user.chucvu})!`, "success");
            showAppShell(res.user);
        } catch (err) {
            errText.textContent = err.message;
            errBox.classList.remove("hidden");
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> <span>ĐĂNG NHẬP</span>';
        }
    });

    // Sidebar clicks
    document.querySelectorAll("#sidebar-nav .nav-item").forEach((item) => {
        item.addEventListener("click", () => navigateTo(item.dataset.view));
    });

    // Modal backdrop click close
    document.getElementById("modal-overlay").addEventListener("click", (e) => {
        if (e.target.id === "modal-overlay") closeModal();
    });

    // Global POS shortcuts (F2 Search, F9 Checkout)
    document.addEventListener("keydown", (e) => {
        if (activeView !== "pos") return;
        if (e.key === "F2") {
            e.preventDefault();
            document.getElementById("pos-search")?.focus();
        } else if (e.key === "F9") {
            e.preventDefault();
            submitPOSCheckout();
        }
    });

    // Auto-restore session if token exists
    const token = getToken();
    if (token) {
        try {
            const res = await apiRequest("/api/auth/me");
            setSession(token, res.user);
            showAppShell(res.user);
            return;
        } catch {
            clearSession();
        }
    }
    showLoginScreen();
});
