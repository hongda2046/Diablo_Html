/**
 * 游戏主模块
 * 处理游戏的核心逻辑
 */

class GameManager {
    constructor() {
        this.currentCharacter = null;
        this.isGameRunning = false;
        this.isPaused = false;
        this.autoSaveInterval = null;
        this.init();
    }

    /**
     * 初始化游戏
     */
    init() {
        // 从localStorage加载当前角色
        const savedCharacter = localStorage.getItem('d2_current_character');
        if (savedCharacter) {
            this.currentCharacter = JSON.parse(savedCharacter);
        }

        // 绑定菜单事件
        this.bindMenuEvents();
    }

    /**
     * 绑定菜单事件
     */
    bindMenuEvents() {
        // 返回角色选择
        document.getElementById('back-to-char-btn').addEventListener('click', () => {
            if (confirm('确定要返回角色选择吗？当前进度将会保存。')) {
                this.exitToCharacterSelect();
            }
        });

        // 退出登录
        document.getElementById('logout-game-btn').addEventListener('click', () => {
            if (confirm('确定要退出登录吗？当前进度将会保存。')) {
                this.logout();
            }
        });
    }

    /**
     * 开始游戏
     * @param {Object} character 角色
     */
    async startGame(character) {
        // 切换到游戏界面
        document.getElementById('character-select').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');

        // 加载角色数据
        try {
            // 从数据库获取最新的角色数据
            const characters = await window.gameDB.getAccountCharacters(character.account);
            const currentChar = characters.find(c => c.id === character.id);

            if (currentChar) {
                this.currentCharacter = currentChar;
            } else {
                this.currentCharacter = character;
            }
        } catch (error) {
            console.error('加载角色数据失败:', error);
            this.currentCharacter = character;
        }

        this.isGameRunning = true;

        // 保存角色到localStorage
        localStorage.setItem('d2_current_character', JSON.stringify(this.currentCharacter));

        // 初始化战斗系统
        window.battleSystem.startGame(this.currentCharacter);

        // 开始自动保存
        this.startAutoSave();

        console.log('游戏开始:', this.currentCharacter.name);
    }

    /**
     * 退出到角色选择
     */
    async exitToCharacterSelect() {
        // 保存当前游戏状态
        await this.saveGame();

        // 停止游戏
        this.stopGame();

        // 切换界面
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('character-select').classList.add('active');

        // 重新加载角色列表
        const account = window.authManager.getCurrentAccount();
        if (account) {
            window.characterManager.loadCharacters(account.username);
        }
    }

    /**
     * 退出登录
     */
    async logout() {
        // 保存当前游戏状态
        await this.saveGame();

        // 停止游戏
        this.stopGame();

        // 清除登录状态
        window.authManager.handleLogout();
    }

    /**
     * 暂停游戏
     */
    pauseGame() {
        if (window.battleSystem && window.battleSystem.isAutoBattle) {
            window.battleSystem.stopBattle();
            this.isPaused = true;
        }
    }

    /**
     * 恢复游戏
     */
    resumeGame() {
        if (this.isPaused && window.battleSystem) {
            window.battleSystem.isAutoBattle = true;
            window.battleSystem.startBattle();
            this.isPaused = false;
        }
    }

    /**
     * 停止游戏
     */
    stopGame() {
        this.isGameRunning = false;
        this.isPaused = false;

        // 停止战斗系统
        window.battleSystem.stopBattle();

        // 停止自动保存
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
            this.autoSaveInterval = null;
        }
    }

    /**
     * 开始自动保存
     */
    startAutoSave() {
        // 每30秒自动保存一次
        this.autoSaveInterval = setInterval(() => {
            this.saveGame(false); // false表示不显示保存提示
        }, 30000);
    }

    /**
     * 保存游戏
     */
    async saveGame(showMessage = true) {
        if (!this.currentCharacter) return;

        try {
            // 获取最新的角色数据
            const character = { ...this.currentCharacter };

            // 更新最后登录时间
            character.lastLogin = new Date().toISOString();

            // 保存到数据库
            await window.gameDB.updateCharacter(character);

            // 更新localStorage
            localStorage.setItem('d2_current_character', JSON.stringify(character));

            if (showMessage) {
                console.log('游戏保存成功');
            }
        } catch (error) {
            console.error('游戏保存失败:', error);
            if (showMessage) {
                this.showNotification('保存失败！', 'error');
            }
        }
    }

    /**
     * 显示通知
     * @param {string} message 通知内容
     * @param {string} type 通知类型
     */
    showNotification(message, type = 'success') {
        // 创建通知元素
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.style.cssText = `
            position: fixed;
            top: 80px;
            right: 20px;
            padding: 15px 20px;
            background: ${type === 'success' ? 'rgba(68, 255, 68, 0.9)' : 'rgba(255, 68, 68, 0.9)'};
            color: #000;
            border-radius: 5px;
            font-weight: bold;
            z-index: 10000;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;

        // 添加动画样式
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);

        document.body.appendChild(notification);

        // 3秒后自动消失
        setTimeout(() => {
            notification.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    /**
     * 获取当前角色
     */
    getCurrentCharacter() {
        return this.currentCharacter;
    }

    /**
     * 更新角色数据
     * @param {Object} updates 更新的数据
     */
    updateCharacter(updates) {
        if (!this.currentCharacter) return;

        // 合并更新数据
        this.currentCharacter = { ...this.currentCharacter, ...updates };

        // 保存到localStorage
        localStorage.setItem('d2_current_character', JSON.stringify(this.currentCharacter));

        // 更新战斗系统
        window.battleSystem.currentCharacter = this.currentCharacter;
        window.battleSystem.updateUI();
    }
}

// 创建全局游戏管理器实例
window.gameManager = new GameManager();