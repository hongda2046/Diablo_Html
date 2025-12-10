/**
 * 左侧菜单管理模块
 */

class MenuManager {
    constructor() {
        this.isCollapsed = false;
        this.currentPage = 'home';
        this.init();
    }

    /**
     * 初始化菜单
     */
    init() {
        this.bindEvents();
        this.updateMenuCharacterInfo();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 菜单收缩按钮
        document.getElementById('menu-toggle').addEventListener('click', () => {
            this.toggleMenu();
        });

        // 菜单项点击事件
        document.querySelectorAll('.menu-item[data-page]').forEach(item => {
            item.addEventListener('click', () => {
                const page = item.dataset.page;
                this.switchPage(page);
            });
        });

        // 设置按钮
        document.getElementById('settings-menu-btn').addEventListener('click', () => {
            this.showSettings();
        });

        // 退出按钮
        document.getElementById('logout-menu-btn').addEventListener('click', () => {
            this.logout();
        });

        // 监听角色数据更新
        if (window.gameManager) {
            window.gameManager.addEventListener('characterUpdated', () => {
                this.updateMenuCharacterInfo();
            });
        }
    }

    /**
     * 切换菜单收缩状态
     */
    toggleMenu() {
        const menu = document.getElementById('left-menu');
        this.isCollapsed = !this.isCollapsed;

        if (this.isCollapsed) {
            menu.classList.add('collapsed');
        } else {
            menu.classList.remove('collapsed');
        }
    }

    /**
     * 切换页面
     * @param {string} pageName 页面名称
     */
    switchPage(pageName) {
        // 更新菜单项激活状态
        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.page === pageName) {
                item.classList.add('active');
            }
        });

        // 切换页面显示
        document.querySelectorAll('.game-page').forEach(page => {
            page.classList.remove('active');
        });

        const targetPage = document.getElementById(`${pageName}-page`);
        if (targetPage) {
            targetPage.classList.add('active');
            this.currentPage = pageName;

            // 页面切换时的特殊处理
            this.handlePageSwitch(pageName);
        }
    }

    /**
     * 处理页面切换
     * @param {string} pageName 页面名称
     */
    handlePageSwitch(pageName) {
        switch(pageName) {
            case 'inventory':
                // 更新背包显示
                if (window.battleSystem) {
                    window.battleSystem.updateInventoryDisplay();
                }
                break;
            case 'skills':
                // 更新技能显示
                if (window.battleSystem) {
                    window.battleSystem.loadInitialSkills();
                }
                break;
        }
    }

    /**
     * 更新菜单中的角色信息
     */
    updateMenuCharacterInfo() {
        if (!window.gameManager || !window.gameManager.currentCharacter) return;

        const character = window.gameManager.currentCharacter;

        // 更新角色名称和等级
        const nameEl = document.getElementById('menu-char-name');
        const levelEl = document.getElementById('menu-char-level');
        const iconEl = document.getElementById('menu-char-icon');

        if (nameEl) nameEl.textContent = character.name;
        if (levelEl) levelEl.textContent = `Lv.${character.level}`;

        // 根据职业设置图标
        if (iconEl) {
            const classIcons = {
                amazon: '🏹',
                assassin: '🗡',
                barbarian: '⚔',
                necromancer: '💀',
                paladin: '🛡',
                sorceress: '🔮',
                druid: '🐻'
            };
            iconEl.textContent = classIcons[character.class] || '⚔';
        }
    }

    /**
     * 显示设置菜单
     */
    showSettings() {
        // 暂时使用简单的提示
        if (window.gameManager) {
            window.gameManager.showNotification('设置功能开发中...');
        }
    }

    /**
     * 退出登录
     */
    logout() {
        if (window.gameManager) {
            window.gameManager.logout();
        }
    }

    /**
     * 获取当前页面
     */
    getCurrentPage() {
        return this.currentPage;
    }

    /**
     * 展开菜单
     */
    expandMenu() {
        if (this.isCollapsed) {
            this.toggleMenu();
        }
    }

    /**
     * 收起菜单
     */
    collapseMenu() {
        if (!this.isCollapsed) {
            this.toggleMenu();
        }
    }
}

// 创建全局菜单管理器实例
window.menuManager = new MenuManager();