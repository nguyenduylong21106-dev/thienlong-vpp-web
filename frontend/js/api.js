const TOKEN_KEY = 'vpp_thienlong_token';
const USER_KEY = 'vpp_thienlong_user';

function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
}

function getCurrentUser() {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

function formatApiError(data, fallback) {
    if (!data) return fallback;
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) {
        return data.detail.map(e => {
            const loc = Array.isArray(e.loc) ? e.loc[e.loc.length - 1] : '';
            if (e.type && e.type.includes('int')) return `Trường '${loc}' phải là số nguyên hợp lệ.`;
            if (e.type && e.type.includes('float')) return `Trường '${loc}' phải là số hợp lệ.`;
            if (e.type && e.type.includes('missing')) return `Thiếu thông tin bắt buộc '${loc}'.`;
            return e.msg || 'Dữ liệu đầu vào không hợp lệ.';
        }).join(' ');
    }
    if (typeof data.message === 'string') return data.message;
    return fallback;
}

async function apiRequest(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(url, Object.assign({}, options, { headers }));
    let data = null;
    try {
        data = await res.json();
    } catch {
        data = null;
    }

    if (res.status === 401) {
        clearSession();
        if (typeof showLoginScreen === 'function') showLoginScreen();
        throw new Error(formatApiError(data, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'));
    }

    if (!res.ok) {
        throw new Error(formatApiError(data, `Yêu cầu thất bại (HTTP ${res.status}).`));
    }
    return data;
}

function formatVND(value) {
    const num = Math.round(Number(value) || 0);
    return num.toLocaleString('vi-VN') + ' đ';
}

function formatNumber(value) {
    const num = Math.round(Number(value) || 0);
    return num.toLocaleString('vi-VN');
}

function formatDateTimeVN(ts) {
    if (!ts) return '--';
    const clean = String(ts).replace('T', ' ').slice(0, 19);
    const parts = clean.split(' ');
    const d = (parts[0] || '').split('-');
    if (d.length === 3) {
        return `${d[2]}/${d[1]}/${d[0]}${parts[1] ? ' ' + parts[1].slice(0, 5) : ''}`;
    }
    return clean;
}

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const palette = {
        success: 'bg-emerald-600 text-white border-emerald-700',
        error: 'bg-red-600 text-white border-red-700',
        warning: 'bg-amber-500 text-white border-amber-600',
        info: 'bg-[#005BAC] text-white border-[#004482]',
    };
    const icons = {
        success: 'fa-circle-check',
        error: 'fa-circle-exclamation',
        warning: 'fa-triangle-exclamation',
        info: 'fa-circle-info',
    };

    const el = document.createElement('div');
    el.className = `pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold fade-in ${palette[type] || palette.info}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info} mt-0.5 shrink-0"></i><span class="leading-snug">${escapeHtml(message)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 260);
    }, 3200);
}

function openModal(title, htmlContent, maxWidthClass = 'max-w-lg') {
    const overlay = document.getElementById('modal-overlay');
    const box = document.getElementById('modal-box');
    const titleEl = document.getElementById('modal-title');
    const contentEl = document.getElementById('modal-content');
    if (!overlay || !box || !titleEl || !contentEl) return;

    box.className = `bg-white rounded-2xl shadow-2xl w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto fade-in`;
    titleEl.textContent = title;
    contentEl.innerHTML = htmlContent;
    overlay.classList.remove('hidden');
}

function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.classList.add('hidden');
}

function exportToExcelCSV(filename, headers, rows) {
    const esc = (cell) => {
        const s = String(cell == null ? '' : cell).replace(/"/g, '""');
        return `"${s}"`;
    };
    const lines = [headers.map(esc).join(',')];
    for (const row of rows) {
        lines.push(row.map(esc).join(','));
    }
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function numberToVietnameseWords(amount) {
    const num = Math.round(Number(amount) || 0);
    if (num === 0) return 'Không đồng';

    const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
    const units = ['', 'nghìn', 'triệu', 'tỷ'];

    function readTriple(n, full) {
        const tr = Math.floor(n / 100);
        const ch = Math.floor((n % 100) / 10);
        const dv = n % 10;
        let out = '';

        if (tr > 0 || full) {
            out += digits[tr] + ' trăm ';
            if (ch === 0 && dv > 0) out += 'linh ';
        }
        if (ch > 1) {
            out += digits[ch] + ' mươi ';
            if (dv === 1) out += 'mốt';
            else if (dv === 5) out += 'lăm';
            else if (dv > 0) out += digits[dv];
        } else if (ch === 1) {
            out += 'mười ';
            if (dv === 5) out += 'lăm';
            else if (dv > 0) out += digits[dv];
        } else if (dv > 0) {
            out += digits[dv];
        }
        return out.trim();
    }

    const groups = [];
    let temp = num;
    while (temp > 0) {
        groups.push(temp % 1000);
        temp = Math.floor(temp / 1000);
    }

    const parts = [];
    for (let i = groups.length - 1; i >= 0; i--) {
        if (groups[i] > 0) {
            const full = i < groups.length - 1;
            const text = readTriple(groups[i], full);
            parts.push(units[i] ? `${text} ${units[i]}` : text);
        }
    }

    const sentence = parts.join(' ').replace(/\s+/g, ' ').trim();
    return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ' đồng chẵn.';
}
