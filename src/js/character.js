/**
 * 角色管理模块
 * 处理角色创建、选择等功能
 */

class CharacterManager {
    constructor() {
        this.characters = [];
        this.selectedClass = null;
        this.init();
    }

    /**
     * 初始化角色管理器
     */
    init() {
        this.bindEvents();
        // 初始化时禁用确认按钮
        const confirmBtn = document.getElementById('create-char-confirm-btn');
        if (confirmBtn) {
            confirmBtn.disabled = true;
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 创建新角色按钮
        document.getElementById('create-character-btn').addEventListener('click', () => {
            window.authManager.switchScreen('character-create');
        });

        // 确认创建角色按钮
        document.getElementById('create-char-confirm-btn').addEventListener('click', () => {
            this.handleCreateCharacter();
        });

        // 取消创建角色按钮
        document.getElementById('create-char-cancel-btn').addEventListener('click', () => {
            this.clearCreateForm();
            window.authManager.switchScreen('character-select');
        });

        // 角色名称输入
        document.getElementById('char-name').addEventListener('input', (e) => {
            this.validateCreateForm();
        });

        // 职业选择
        document.querySelectorAll('.class-card').forEach(card => {
            card.addEventListener('click', () => {
                this.selectClass(card);
            });
        });
    }

    /**
     * 加载角色列表
     * @param {string} username 用户名
     */
    async loadCharacters(username) {
        try {
            this.characters = await window.gameDB.getAccountCharacters(username);
            this.renderCharacterList();
        } catch (error) {
            console.error('加载角色列表失败:', error);
        }
    }

    /**
     * 渲染角色列表
     */
    renderCharacterList() {
        const container = document.getElementById('character-list');
        container.innerHTML = '';

        if (this.characters.length === 0) {
            container.innerHTML = '<p style="color: #888;">暂无角色，请创建新角色</p>';
            return;
        }

        // 限制最多5个角色
        const displayChars = this.characters.slice(0, 5);

        displayChars.forEach(character => {
            const card = document.createElement('div');
            card.className = 'character-card';
            card.innerHTML = `
                <div class="character-name">${character.name}</div>
                <div class="character-level">等级: ${character.level}</div>
                <div class="character-class">${this.getClassName(character.class)}</div>
            `;

            card.addEventListener('click', () => {
                this.selectCharacter(character);
            });

            container.appendChild(card);
        });

        // 如果已有5个角色，禁用创建按钮
        if (this.characters.length >= 5) {
            document.getElementById('create-character-btn').disabled = true;
            document.getElementById('create-character-btn').textContent = '角色已满';
        }
    }

    /**
     * 选择角色
     * @param {Object} character 角色数据
     */
    async selectCharacter(character) {
        // 更新最后登录时间
        character.lastLogin = new Date().toISOString();
        await window.gameDB.updateCharacter(character);

        // 保存当前角色
        localStorage.setItem('d2_current_character', JSON.stringify(character));

        // 跳转到游戏主界面
        window.gameManager.startGame(character);
    }

    /**
     * 选择职业
     * @param {HTMLElement} card 职业卡片元素
     */
    selectClass(card) {
        // 移除其他选中状态
        document.querySelectorAll('.class-card').forEach(c => {
            c.classList.remove('selected');
        });

        // 添加选中状态
        card.classList.add('selected');
        this.selectedClass = card.dataset.class;

        // 验证表单
        this.validateCreateForm();
    }

    /**
     * 验证创建表单
     */
    validateCreateForm() {
        const nameInput = document.getElementById('char-name');
        const confirmBtn = document.getElementById('create-char-confirm-btn');
        const errorEl = document.getElementById('create-error');

        const name = nameInput.value.trim();

        // 重置错误信息
        errorEl.textContent = '';

        // 验证角色名称
        if (!name) {
            errorEl.textContent = '请输入角色名称';
            confirmBtn.disabled = true;
            return false;
        }

        if (name.length < 2 || name.length > 12) {
            errorEl.textContent = '角色名称长度必须在2-12个字符之间';
            confirmBtn.disabled = true;
            return false;
        }

        // 检查名称是否已存在
        if (this.characters.some(char => char.name === name)) {
            errorEl.textContent = '角色名称已存在';
            confirmBtn.disabled = true;
            return false;
        }

        // 检查是否选择了职业
        if (!this.selectedClass) {
            errorEl.textContent = '请选择一个职业';
            confirmBtn.disabled = true;
            return false;
        }

        // 通过验证
        confirmBtn.disabled = false;
        return true;
    }

    /**
     * 处理创建角色
     */
    async handleCreateCharacter() {
        const name = document.getElementById('char-name').value.trim();
        const errorEl = document.getElementById('create-error');

        console.log('开始创建角色...', { name, selectedClass: this.selectedClass });

        // 先进行前端验证
        if (!this.validateCreateForm()) {
            console.log('表单验证失败');
            return;
        }

        // 检查是否已登录
        const account = window.authManager.getCurrentAccount();
        if (!account) {
            console.error('用户未登录');
            errorEl.textContent = '请先登录';
            return;
        }

        window.authManager.showLoading(true);

        try {
            const character = {
                account: account.username,
                name: name,
                class: this.selectedClass
            };

            console.log('创建角色数据:', character);

            const newCharacter = await window.gameDB.createCharacter(character);
            console.log('角色创建成功:', newCharacter);

            // 添加到角色列表
            this.characters.push(newCharacter);

            // 清空表单并返回角色选择
            this.clearCreateForm();
            window.authManager.showLoading(false);
            window.authManager.switchScreen('character-select');
            this.renderCharacterList();

        } catch (error) {
            console.error('创建角色失败:', error);
            errorEl.textContent = error.message || '创建角色失败，请重试';
            window.authManager.showLoading(false);
        }
    }

    /**
     * 清空创建表单
     */
    clearCreateForm() {
        document.getElementById('char-name').value = '';
        document.querySelectorAll('.class-card').forEach(card => {
            card.classList.remove('selected');
        });
        this.selectedClass = null;
        const confirmBtn = document.getElementById('create-char-confirm-btn');
        if (confirmBtn) {
            confirmBtn.disabled = true;
        }
        document.getElementById('create-error').textContent = '';
    }

    /**
     * 获取职业名称
     * @param {string} classKey 职业键值
     * @returns {string}
     */
    getClassName(classKey) {
        const classNames = {
            amazon: '亚马逊',
            assassin: '刺客',
            barbarian: '野蛮人',
            necromancer: '死灵法师',
            paladin: '圣骑士',
            sorceress: '女巫',
            druid: '德鲁伊'
        };
        return classNames[classKey] || '未知职业';
    }

    /**
     * 获取职业图标
     * @param {string} classKey 职业键值
     * @returns {string}
     */
    getClassIcon(classKey) {
        // 返回职业图标路径（后续实现）
        return `/src/images/icons/${classKey}.png`;
    }
}

// 创建全局角色管理器实例
window.characterManager = new CharacterManager();