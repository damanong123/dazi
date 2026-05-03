const API_BASE = '';

let user = null;
let token = null;

function getStoredUser() {
    const storedToken = localStorage.getItem('typingToken');
    const storedUser = localStorage.getItem('typingUser');
    if (storedToken && storedUser) {
        token = storedToken;
        user = JSON.parse(storedUser);
        return true;
    }
    return false;
}

function setStoredUser(newUser, newToken) {
    user = newUser;
    token = newToken;
    localStorage.setItem('typingToken', token);
    localStorage.setItem('typingUser', JSON.stringify(user));
}

function clearStoredUser() {
    user = null;
    token = null;
    localStorage.removeItem('typingToken');
    localStorage.removeItem('typingUser');
}

async function apiRequest(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };
    
    if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    const result = await response.json();
    
    if (!response.ok) {
        throw new Error(result.error || '请求失败');
    }
    
    return result;
}

function showAuthSection() {
    document.getElementById('auth-section').style.display = 'block';
    document.getElementById('dashboard-section').style.display = 'none';
    document.getElementById('logout-btn').style.display = 'none';
    document.getElementById('welcome-msg').textContent = '欢迎，游客';
}

function showDashboardSection() {
    document.getElementById('auth-section').style.display = 'none';
    document.getElementById('dashboard-section').style.display = 'block';
    document.getElementById('logout-btn').style.display = 'inline-block';
    document.getElementById('welcome-msg').textContent = `欢迎，${user.username}`;
    loadUserData();
}

async function loadUserData() {
    try {
        const stats = await apiRequest('/api/user/stats');
        document.getElementById('stat-total').textContent = stats.totalGames;
        document.getElementById('stat-speed').textContent = stats.bestSpeed;
        document.getElementById('stat-accuracy').textContent = `${stats.avgAccuracy}%`;
        document.getElementById('stat-errors').textContent = stats.totalErrors;
        
        const history = await apiRequest('/api/user/history');
        renderHistory(history);
    } catch (error) {
        console.error('加载用户数据失败:', error);
    }
}

function renderHistory(history) {
    const tbody = document.getElementById('history-body');
    
    if (history.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;">暂无训练记录</td></tr>';
        return;
    }
    
    const modeNames = {
        'timed': '限时模式',
        'level': '闯关模式',
        'free': '自由练习'
    };
    
    tbody.innerHTML = history.map(item => `
        <tr>
            <td>${modeNames[item.mode] || item.mode}</td>
            <td>${item.speed} 字/分</td>
            <td>${item.accuracy}%</td>
            <td>${item.errors}</td>
            <td class="grade-${item.grade}">${item.grade}</td>
            <td>${formatDate(item.createdAt)}</td>
        </tr>
    `).join('');
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errorMsg = document.getElementById('login-error');
    
    if (!username || !password) {
        errorMsg.textContent = '请输入用户名和密码';
        return;
    }
    
    try {
        const result = await apiRequest('/api/login', 'POST', { username, password });
        setStoredUser({ id: result.userId, username: result.username }, result.token);
        errorMsg.textContent = '';
        showDashboardSection();
    } catch (error) {
        errorMsg.textContent = error.message;
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value;
    const confirm = document.getElementById('register-confirm').value;
    const errorMsg = document.getElementById('register-error');
    
    if (!username || !password || !confirm) {
        errorMsg.textContent = '请填写所有字段';
        return;
    }
    
    if (password !== confirm) {
        errorMsg.textContent = '两次密码输入不一致';
        return;
    }
    
    if (password.length < 4) {
        errorMsg.textContent = '密码长度至少4位';
        return;
    }
    
    try {
        await apiRequest('/api/register', 'POST', { username, password });
        errorMsg.textContent = '';
        
        document.getElementById('login-error').textContent = '注册成功！请使用新账号登录。';
        document.getElementById('login-username').value = username;
        document.getElementById('login-password').value = '';
        switchAuthTab('login');
    } catch (error) {
        errorMsg.textContent = error.message;
    }
}

function handleLogout() {
    clearStoredUser();
    showAuthSection();
}

function switchAuthTab(tabName) {
    const tabs = document.querySelectorAll('.tab-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    tabs.forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.tab === tabName) {
            tab.classList.add('active');
        }
    });
    
    if (tabName === 'login') {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
    } else {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    }
}

function startMode(mode) {
    if (mode === 'free') {
        document.getElementById('free-settings').style.display = 'block';
        document.getElementById('free-settings').scrollIntoView({ behavior: 'smooth' });
    } else {
        const params = new URLSearchParams({ mode });
        window.location.href = `game.html?${params}`;
    }
}

function startFreeMode() {
    const time = document.getElementById('free-time').value;
    const length = document.getElementById('free-length').value;
    const params = new URLSearchParams({
        mode: 'free',
        time,
        length
    });
    window.location.href = `game.html?${params}`;
}

function init() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('start-free').addEventListener('click', startFreeMode);
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchAuthTab(btn.dataset.tab));
    });
    
    document.querySelectorAll('.start-mode').forEach(btn => {
        btn.addEventListener('click', () => startMode(btn.dataset.mode));
    });
    
    if (getStoredUser()) {
        showDashboardSection();
    } else {
        showAuthSection();
    }
}

document.addEventListener('DOMContentLoaded', init);
