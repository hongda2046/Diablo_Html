/**
 * 用户认证模块
 * 处理登录、注册等功能
 */

class AuthManager {
    constructor() {
        this.currentAccount = null;
        this.init();
    }

    /**
     * 初始化认证系统
     */
    init() {
        this.bindEvents();
        this.checkAutoLogin();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 登录按钮
        document.getElementById('login-btn').addEventListener('click', () => {
            this.handleLogin();
        });

        // 注册按钮
        document.getElementById('register-btn').addEventListener('click', () => {
            this.showRegisterForm();
        });

        // 确认注册按钮
        document.getElementById('reg-confirm-btn').addEventListener('click', () => {
            this.handleRegister();
        });

        // 取消注册按钮
        document.getElementById('reg-cancel-btn').addEventListener('click', () => {
            this.showLoginForm();
        });

        // 退出登录按钮
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.handleLogout();
        });

        // 回车键登录
        document.getElementById('password').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleLogin();
            }
        });

        document.getElementById('reg-confirm').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleRegister();
            }
        });
    }

    /**
     * 检查自动登录
     */
    checkAutoLogin() {
        const savedUsername = localStorage.getItem('d2_last_username');
        if (savedUsername) {
            document.getElementById('username').value = savedUsername;
        }
    }

    /**
     * 处理登录
     */
    async handleLogin() {
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const errorEl = document.getElementById('login-error');

        // 验证输入
        if (!username || !password) {
            errorEl.textContent = '请输入用户名和密码';
            return;
        }

        this.showLoading(true);

        try {
            // 验证账号
            const account = await window.gameDB.validateAccount(username, password);
            this.currentAccount = account;

            // 保存登录信息
            localStorage.setItem('d2_last_username', username);
            localStorage.setItem('d2_current_account', JSON.stringify(account));

            // 跳转到角色选择界面
            this.switchScreen('character-select');

            // 加载角色列表
            window.characterManager.loadCharacters(username);

        } catch (error) {
            console.error('登录失败:', error);
            errorEl.textContent = error.message || '登录失败，请重试';
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * 处理注册
     */
    async handleRegister() {
        const username = document.getElementById('reg-username').value.trim();
        const password = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm').value;
        const errorEl = document.getElementById('register-error');

        // 验证输入
        if (!username || !password) {
            errorEl.textContent = '请输入用户名和密码';
            return;
        }

        if (username.length < 3 || username.length > 20) {
            errorEl.textContent = '用户名长度必须在3-20个字符之间';
            return;
        }

        if (password.length < 6 || password.length > 20) {
            errorEl.textContent = '密码长度必须在6-20个字符之间';
            return;
        }

        if (password !== confirm) {
            errorEl.textContent = '两次输入的密码不一致';
            return;
        }

        this.showLoading(true);

        try {
            // 创建账号
            await window.gameDB.createAccount(username, password);

            // 注册成功，自动登录
            errorEl.textContent = '';
            document.getElementById('username').value = username;
            this.showLoginForm();
            document.getElementById('login-error').textContent = '注册成功，请登录';

        } catch (error) {
            console.error('注册失败:', error);
            errorEl.textContent = error.message || '注册失败，请重试';
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * 处理退出登录
     */
    handleLogout() {
        this.currentAccount = null;
        localStorage.removeItem('d2_current_account');

        // 清空表单
        document.getElementById('username').value = '';
        document.getElementById('password').value = '';
        document.getElementById('login-error').textContent = '';

        // 返回登录界面
        this.switchScreen('login-screen');
    }

    /**
     * 显示登录表单
     */
    showLoginForm() {
        document.querySelector('.login-form').style.display = 'block';
        document.querySelector('.register-form').style.display = 'none';
        document.getElementById('login-error').textContent = '';
        document.getElementById('register-error').textContent = '';
    }

    /**
     * 显示注册表单
     */
    showRegisterForm() {
        document.querySelector('.login-form').style.display = 'none';
        document.querySelector('.register-form').style.display = 'block';
        document.getElementById('login-error').textContent = '';
        document.getElementById('register-error').textContent = '';

        // 清空注册表单
        document.getElementById('reg-username').value = '';
        document.getElementById('reg-password').value = '';
        document.getElementById('reg-confirm').value = '';
    }

    /**
     * 切换屏幕
     * @param {string} screenId 屏幕ID
     */
    switchScreen(screenId) {
        // 隐藏所有屏幕
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });

        // 显示目标屏幕
        document.getElementById(screenId).classList.add('active');
    }

    /**
     * 显示/隐藏加载动画
     * @param {boolean} show 是否显示
     */
    showLoading(show) {
        const loading = document.getElementById('loading');
        loading.style.display = show ? 'flex' : 'none';
    }

    /**
     * 获取当前登录的账号
     * @returns {Object|null}
     */
    getCurrentAccount() {
        return this.currentAccount;
    }

    /**
     * 检查是否已登录
     * @returns {boolean}
     */
    isLoggedIn() {
        return this.currentAccount !== null;
    }
}

// 创建全局认证管理器实例
window.authManager = new AuthManager();