/**
 * 游戏数据库管理模块
 * 负责本地数据的存储和读取
 */

class GameDatabase {
    constructor() {
        this.dbName = 'diablo2_save';
        this.dbVersion = 1;
        this.db = null;
        this.initPromise = null;
        this.init();
    }

    /**
     * 初始化数据库
     */
    async init() {
        this.initPromise = new Promise((resolve) => {
            try {
                // 先检查是否支持IndexedDB
                if (!window.indexedDB) {
                    console.warn('浏览器不支持IndexedDB，使用localStorage作为备选');
                    this.useLocalStorage = true;
                    resolve();
                    return;
                }

                // 打开或创建数据库
                const request = indexedDB.open(this.dbName, this.dbVersion);

                request.onerror = () => {
                    console.error('数据库打开失败');
                    this.useLocalStorage = true;
                    resolve();
                };

                request.onsuccess = (event) => {
                    this.db = event.target.result;
                    console.log('数据库初始化成功');
                    resolve();
                };

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;

                    // 创建账号存储
                    if (!db.objectStoreNames.contains('accounts')) {
                        const accountStore = db.createObjectStore('accounts', { keyPath: 'username' });
                        accountStore.createIndex('username', 'username', { unique: true });
                        accountStore.createIndex('password', 'password', { unique: false });
                    }

                    // 创建角色存储
                    if (!db.objectStoreNames.contains('characters')) {
                        const characterStore = db.createObjectStore('characters', { keyPath: 'id', autoIncrement: true });
                        characterStore.createIndex('account', 'account', { unique: false });
                        characterStore.createIndex('name', 'name', { unique: false });
                        characterStore.createIndex('class', 'class', { unique: false });
                    }
                };
            } catch (error) {
                console.error('数据库初始化失败:', error);
                this.useLocalStorage = true;
                resolve();
            }
        });
    }

    /**
     * 等待数据库初始化完成
     */
    async waitForInit() {
        if (this.initPromise) {
            await this.initPromise;
        }
    }

    /**
     * 创建账号
     * @param {string} username 用户名
     * @param {string} password 密码
     * @returns {Promise}
     */
    async createAccount(username, password) {
        // 等待数据库初始化完成
        await this.waitForInit();

        if (this.useLocalStorage) {
            return this.createAccountLS(username, password);
        }

        // 检查数据库是否已经初始化
        if (!this.db) {
            console.warn('数据库尚未初始化，使用localStorage');
            this.useLocalStorage = true;
            return this.createAccountLS(username, password);
        }

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction(['accounts'], 'readwrite');
                const store = transaction.objectStore('accounts');
                const request = store.add({
                    username: username,
                    password: this.hashPassword(password),
                    createTime: new Date().toISOString(),
                    characters: []
                });

                request.onsuccess = () => {
                    console.log('账号创建成功:', username);
                    resolve(true);
                };

                request.onerror = (event) => {
                    console.error('账号创建失败:', event.target.error);
                    reject(new Error('账号已存在'));
                };
            } catch (error) {
                console.error('数据库操作失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 验证账号登录
     * @param {string} username 用户名
     * @param {string} password 密码
     * @returns {Promise}
     */
    async validateAccount(username, password) {
        // 等待数据库初始化完成
        await this.waitForInit();

        if (this.useLocalStorage) {
            return this.validateAccountLS(username, password);
        }

        // 检查数据库是否已经初始化
        if (!this.db) {
            console.warn('数据库尚未初始化，使用localStorage');
            this.useLocalStorage = true;
            return this.validateAccountLS(username, password);
        }

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction(['accounts'], 'readonly');
                const store = transaction.objectStore('accounts');
                const request = store.get(username);

                request.onsuccess = () => {
                    const account = request.result;
                    if (account && account.password === this.hashPassword(password)) {
                        console.log('账号验证成功:', username);
                        resolve(account);
                    } else {
                        reject(new Error('用户名或密码错误'));
                    }
                };

                request.onerror = () => {
                    reject(new Error('验证失败'));
                };
            } catch (error) {
                console.error('数据库操作失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 创建角色
     * @param {Object} character 角色数据
     * @returns {Promise}
     */
    async createCharacter(character) {
        // 等待数据库初始化完成
        await this.waitForInit();

        if (this.useLocalStorage) {
            return this.createCharacterLS(character);
        }

        // 检查数据库是否已经初始化
        if (!this.db) {
            console.warn('数据库尚未初始化，使用localStorage');
            this.useLocalStorage = true;
            return this.createCharacterLS(character);
        }

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction(['characters'], 'readwrite');
                const store = transaction.objectStore('characters');
                const characterData = {
                    ...character,
                    createTime: new Date().toISOString(),
                    lastLogin: new Date().toISOString(),
                    level: 1,
                    experience: 0,
                    gold: 100,
                    inventory: [],
                    equipment: this.getEmptyEquipment(),
                    stats: this.getDefaultStats(character.class)
                };

                const request = store.add(characterData);

                request.onsuccess = () => {
                    console.log('角色创建成功:', character.name);
                    resolve(characterData);
                };

                request.onerror = (event) => {
                    console.error('角色创建失败:', event.target.error);
                    reject(new Error('角色创建失败'));
                };
            } catch (error) {
                console.error('数据库操作失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 获取账号下的所有角色
     * @param {string} username 账号名
     * @returns {Promise}
     */
    async getAccountCharacters(username) {
        // 等待数据库初始化完成
        await this.waitForInit();

        if (this.useLocalStorage) {
            return this.getAccountCharactersLS(username);
        }

        // 检查数据库是否已经初始化
        if (!this.db) {
            console.warn('数据库尚未初始化，使用localStorage');
            this.useLocalStorage = true;
            return this.getAccountCharactersLS(username);
        }

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction(['characters'], 'readonly');
                const store = transaction.objectStore('characters');
                const index = store.index('account');
                const request = index.getAll(username);

                request.onsuccess = () => {
                    const characters = request.result;
                    resolve(characters);
                };

                request.onerror = (event) => {
                    console.error('获取角色列表失败:', event.target.error);
                    reject(new Error('获取角色列表失败'));
                };
            } catch (error) {
                console.error('数据库操作失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 更新角色数据
     * @param {Object} character 角色数据
     * @returns {Promise}
     */
    async updateCharacter(character) {
        // 等待数据库初始化完成
        await this.waitForInit();

        if (this.useLocalStorage) {
            return this.updateCharacterLS(character);
        }

        // 检查数据库是否已经初始化
        if (!this.db) {
            console.warn('数据库尚未初始化，使用localStorage');
            this.useLocalStorage = true;
            return this.updateCharacterLS(character);
        }

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction(['characters'], 'readwrite');
                const store = transaction.objectStore('characters');
                const request = store.put(character);

                request.onsuccess = () => {
                    resolve(true);
                };

                request.onerror = () => {
                    reject(new Error('更新角色失败'));
                };
            } catch (error) {
                console.error('数据库操作失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 密码哈希
     * @param {string} password 密码
     * @returns {string}
     */
    hashPassword(password) {
        // 简单的哈希，实际项目中应使用更安全的方法
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString();
    }

    /**
     * 获取空的装备栏
     * @returns {Object}
     */
    getEmptyEquipment() {
        return {
            head: null,
            neck: null,
            body: null,
            weapon: null,
            shield: null,
            hands: null,
            ring1: null,
            ring2: null,
            belt: null,
            boots: null
        };
    }

    /**
     * 获取职业默认属性
     * @param {string} className 职业名
     * @returns {Object}
     */
    getDefaultStats(className) {
        const baseStats = {
            level: 1,
            experience: 0,
            strength: 10,
            dexterity: 10,
            vitality: 10,
            energy: 10,
            hp: 50,
            mp: 20,
            statPoints: 0,
            skillPoints: 0
        };

        // 根据职业调整初始属性
        switch (className) {
            case 'barbarian':
                baseStats.strength = 15;
                baseStats.vitality = 15;
                break;
            case 'sorceress':
                baseStats.energy = 15;
                baseStats.vitality = 15;
                break;
            case 'paladin':
                baseStats.strength = 15;
                baseStats.energy = 15;
                break;
            case 'amazon':
                baseStats.dexterity = 15;
                baseStats.strength = 15;
                break;
            case 'assassin':
                baseStats.dexterity = 15;
                baseStats.vitality = 15;
                break;
            case 'necromancer':
                baseStats.energy = 15;
                baseStats.strength = 15;
                break;
            case 'druid':
                baseStats.energy = 15;
                baseStats.vitality = 15;
                break;
        }

        return baseStats;
    }

    // ========== localStorage 备选方案 ==========

    /**
     * 使用localStorage创建账号
     */
    createAccountLS(username, password) {
        return new Promise((resolve, reject) => {
            const accounts = JSON.parse(localStorage.getItem('d2_accounts') || '{}');

            if (accounts[username]) {
                reject(new Error('账号已存在'));
                return;
            }

            accounts[username] = {
                username: username,
                password: this.hashPassword(password),
                createTime: new Date().toISOString(),
                characters: []
            };

            localStorage.setItem('d2_accounts', JSON.stringify(accounts));
            resolve(true);
        });
    }

    /**
     * 使用localStorage验证账号
     */
    validateAccountLS(username, password) {
        return new Promise((resolve, reject) => {
            const accounts = JSON.parse(localStorage.getItem('d2_accounts') || '{}');
            const account = accounts[username];

            if (account && account.password === this.hashPassword(password)) {
                resolve(account);
            } else {
                reject(new Error('用户名或密码错误'));
            }
        });
    }

    /**
     * 使用localStorage创建角色
     */
    createCharacterLS(character) {
        return new Promise((resolve, reject) => {
            const characters = JSON.parse(localStorage.getItem('d2_characters') || '[]');
            const characterData = {
                ...character,
                id: Date.now(),
                createTime: new Date().toISOString(),
                lastLogin: new Date().toISOString(),
                level: 1,
                experience: 0,
                gold: 100,
                inventory: [],
                equipment: this.getEmptyEquipment(),
                stats: this.getDefaultStats(character.class)
            };

            characters.push(characterData);
            localStorage.setItem('d2_characters', JSON.stringify(characters));
            resolve(characterData);
        });
    }

    /**
     * 使用localStorage获取账号角色
     */
    getAccountCharactersLS(username) {
        return new Promise((resolve) => {
            const characters = JSON.parse(localStorage.getItem('d2_characters') || '[]');
            const accountCharacters = characters.filter(char => char.account === username);
            resolve(accountCharacters);
        });
    }

    /**
     * 使用localStorage更新角色
     */
    updateCharacterLS(character) {
        return new Promise((resolve, reject) => {
            const characters = JSON.parse(localStorage.getItem('d2_characters') || '[]');
            const index = characters.findIndex(char => char.id === character.id);

            if (index !== -1) {
                characters[index] = character;
                localStorage.setItem('d2_characters', JSON.stringify(characters));
                resolve(true);
            } else {
                reject(new Error('角色不存在'));
            }
        });
    }
}

// 创建全局数据库实例
window.gameDB = new GameDatabase();