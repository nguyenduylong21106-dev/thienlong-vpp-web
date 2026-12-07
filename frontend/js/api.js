const API_TOKEN_KEY = "thienlong_jwt_token";
const API_USER_KEY = "thienlong_user_info";

function getToken() {
    return localStorage.getItem(API_TOKEN_KEY) || "";
}

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem(API_USER_KEY) || "null");
    } catch {
        return null;
    }
}

function setSession(token, user) {
    localStorage.setItem(API_TOKEN_KEY, token);
    localStorage.setItem(API_USER_KEY, JSON.stringify(user));
}

function clearSession() {
    localStorage.removeItem(API_TOKEN_KEY);
    localStorage.removeItem(API_USER_KEY);
}

async function apiRequest(url, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    const token = getToken();
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    const resp = await fetch(url, { ...options, headers });
    let data = null;
    try {
        data = await resp.json();
    } catch {
        data = null;
    }
    if (resp.status === 401 && url !== "/api/auth/login") {
        clearSession();
        if (typeof showLoginScreen === "function") showLoginScreen();
        throw new Error(data?.detail || "Phiên đăng nhập đã hết hạn.");
    }
    if (!resp.ok) {
        let msg = "Đã xảy ra lỗi khi xử lý yêu cầu.";
        if (typeof data?.detail === "string") {
            msg = data.detail;
        } else if (Array.isArray(data?.detail) && data.detail.length) {
            msg = "Dữ liệu nhập không hợp lệ: vui lòng kiểm tra lại định dạng số và các trường bắt buộc.";
        }
        throw new Error(msg);
    }
    return data;
}

function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatVND(val) {
    const num = Number(val || 0);
    return Math.round(num).toLocaleString("vi-VN") + " đ";
}

function formatNumber(val) {
    return Number(val || 0).toLocaleString("vi-VN");
}

function formatDateTime(dtStr) {
    if (!dtStr) return "";
    const clean = String(dtStr).replace("T", " ").slice(0, 19);
    const [datePart, timePart] = clean.split(" ");
    if (!datePart) return dtStr;
    const [y, m, d] = datePart.split("-");
    if (!y || !m || !d) return dtStr;
    return timePart ? `${d}/${m}/${y} ${timePart.slice(0, 5)}` : `${d}/${m}/${y}`;
}

function docSoThanhChu(so) {
    so = Math.round(Number(so || 0));
    if (so === 0) return "Không đồng.";
    const chuSo = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
    const donVi = ["", "nghìn", "triệu", "tỷ"];

    function docBaSo(n, dayDu) {
        let tram = Math.floor(n / 100);
        let chuc = Math.floor((n % 100) / 10);
        let dv = n % 10;
        let kq = "";
        if (tram > 0 || dayDu) {
            kq += chuSo[tram] + " trăm";
            if (chuc === 0 && dv > 0) kq += " linh";
        }
        if (chuc > 1) {
            kq += (kq ? " " : "") + chuSo[chuc] + " mươi";
            if (dv === 1) kq += " mốt";
            else if (dv === 5) kq += " lăm";
            else if (dv > 0) kq += " " + chuSo[dv];
        } else if (chuc === 1) {
            kq += (kq ? " " : "") + "mười";
            if (dv === 5) kq += " lăm";
            else if (dv > 0) kq += " " + chuSo[dv];
        } else if (dv > 0) {
            kq += (kq ? " " : "") + chuSo[dv];
        }
        return kq.trim();
    }

    const nhom = [];
    let temp = so;
    while (temp > 0) {
        nhom.push(temp % 1000);
        temp = Math.floor(temp / 1000);
    }
    let parts = [];
    for (let i = nhom.length - 1; i >= 0; i--) {
        if (nhom[i] > 0) {
            const txt = docBaSo(nhom[i], i < nhom.length - 1);
            parts.push(txt + (donVi[i] ? " " + donVi[i] : ""));
        }
    }
    let res = parts.join(" ").trim();
    res = res.charAt(0).toUpperCase() + res.slice(1) + " đồng chẵn.";
    return res;
}

function exportToExcelCSV(filename, headers, rows) {
    const csvEscape = (v) => {
        const s = String(v ?? "").replace(/"/g, '""');
        return `"${s}"`;
    };
    const lines = [headers.map(csvEscape).join(",")];
    rows.forEach((r) => lines.push(r.map(csvEscape).join(",")));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
