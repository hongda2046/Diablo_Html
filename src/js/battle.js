/**
 * 战斗系统模块
 * 处理自动战斗逻辑
 */

class BattleSystem {
    constructor() {
        this.isAutoBattle = false;
        this.currentEnemy = null;
        this.battleInterval = null;
        this.lastUpdateTime = 0;
        this.battleLog = [];
        this.maxLogEntries = 100;
        // this.comboCount = 0;
        // this.comboTimer = null;
        this.attackTimer = 0;
    }

    /**
     * 初始化战斗系统
     */
    init() {
        this.bindEvents();
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 背包标签切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchInventoryTab(btn.dataset.tab);
            });
        });
    }

    /**
     * 开始游戏
     * @param {Object} character 角色
     */
    startGame(character) {
        this.currentCharacter = character;
        this.updateUI();
        this.generateInventory();
        this.loadInitialSkills();

        // 自动开始战斗
        setTimeout(() => {
            this.isAutoBattle = true;
            this.startBattle();
        }, 500); // 延迟500ms确保所有UI元素都已加载
    }

    /**
     * 更新UI显示
     */
    updateUI() {
        if (!this.currentCharacter) return;

        // 更新菜单中的角色信息
        this.updateMenuCharacterInfo();

        // 更新首页角色信息
        this.updateCharacterInfo();

        // 更新经验条
        this.updateExpBar();

        // 更新属性
        const stats = this.currentCharacter.stats;
        document.getElementById('stat-str').textContent = stats.strength;
        document.getElementById('stat-dex').textContent = stats.dexterity;
        document.getElementById('stat-vit').textContent = stats.vitality;
        document.getElementById('stat-ene').textContent = stats.energy;

        // 更新装备
        this.updateEquipmentDisplay();

        // 更新收益
        this.updateIncomeDisplay();
    }

    /**
     * 更新角色信息显示
     */
    updateCharacterInfo() {
        const character = this.currentCharacter;

        // 更新角色名称和职业
        const nameEl = document.getElementById('char-name-display');
        const classEl = document.getElementById('char-class-display');
        const iconEl = document.getElementById('char-avatar-icon');

        if (nameEl) nameEl.textContent = character.name;
        if (classEl) classEl.textContent = this.getClassName(character.class);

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
     * 更新菜单中的角色信息
     */
    updateMenuCharacterInfo() {
        if (window.menuManager) {
            window.menuManager.updateMenuCharacterInfo();
        }
    }

    /**
     * 切换自动战斗（仅用于内部调用）
     */
    toggleAutoBattle() {
        this.isAutoBattle = !this.isAutoBattle;

        if (this.isAutoBattle) {
            this.startBattle();
        } else {
            this.stopBattle();
        }
    }

    /**
     * 开始战斗
     */
    startBattle() {
        if (this.battleInterval) return;

        this.spawnEnemy();
        this.lastUpdateTime = Date.now();

        this.battleInterval = setInterval(() => {
            this.updateBattle();
        }, 100); // 每100ms更新一次
    }

    /**
     * 停止战斗
     */
    stopBattle() {
        if (this.battleInterval) {
            clearInterval(this.battleInterval);
            this.battleInterval = null;
        }
    }

    /**
     * 更新战斗
     */
    updateBattle() {
        if (!this.currentEnemy || !this.isAutoBattle) return;

        const now = Date.now();
        const deltaTime = (now - this.lastUpdateTime) / 1000; // 转换为秒
        this.lastUpdateTime = now;

        // 计算战斗数据
        const playerStats = this.calculatePlayerStats();
        const attackSpeed = playerStats.attackSpeed; // 攻击速度（次/秒）
        const damage = playerStats.damage;

        // 处理攻击
        if (this.shouldAttack(deltaTime, attackSpeed)) {
            this.performAttack(damage);
        }

        // 更新DPS显示
        this.updateBattleStats(playerStats);
    }

    /**
     * 计算玩家属性
     */
    calculatePlayerStats() {
        const baseStats = this.currentCharacter.stats;
        const equipment = this.currentCharacter.equipment;

        // 基础攻击力
        let minDamage = baseStats.level * 2 + 10;
        let maxDamage = baseStats.level * 3 + 20;

        // 力量加成
        minDamage += baseStats.strength;
        maxDamage += baseStats.strength;

        // 装备加成（简化）
        if (equipment.weapon) {
            minDamage += 20;
            maxDamage += 40;
        }

        // 敏捷影响攻击速度
        const attackSpeed = 1 + (baseStats.dexterity / 100); // 基础攻速 + 敏捷加成

        // 防御力
        let defense = baseStats.level * 5 + baseStats.vitality;

        return {
            minDamage: Math.floor(minDamage),
            maxDamage: Math.floor(maxDamage),
            damage: `${minDamage}-${maxDamage}`,
            defense: Math.floor(defense),
            attackSpeed: Math.min(attackSpeed, 5) // 最大5次/秒
        };
    }

    /**
     * 判断是否应该攻击
     */
    shouldAttack(deltaTime, attackSpeed) {
        this.attackAccumulator = (this.attackAccumulator || 0) + deltaTime;
        if (this.attackAccumulator >= 1 / attackSpeed) {
            this.attackAccumulator -= 1 / attackSpeed;
            return true;
        }
        return false;
    }

    /**
     * 执行攻击
     */
    performAttack(damage) {
        if (!this.currentEnemy) return;

        // 计算实际伤害
        const [minDmg, maxDmg] = damage.split('-').map(Number);
        const actualDamage = Math.floor(minDmg + Math.random() * maxDmg - minDmg + 1);

        // 播放角色攻击动画
        this.playCharacterAttack();

        // 延迟后播放敌人受击动画
        setTimeout(() => {
            this.playEnemyHit();
            this.showDamageNumber(actualDamage);

            this.currentEnemy.hp -= actualDamage;

            // 已移除连击功能
            // this.updateCombo();

            // 根据伤害类型添加日志
            if (actualDamage > (minDmg + maxDmg) * 0.8) {
                this.addBattleLog(`暴击！你对${this.currentEnemy.name}造成 ${actualDamage} 点伤害`, 'crit');
            } else {
                this.addBattleLog(`你对${this.currentEnemy.name}造成 ${actualDamage} 点伤害`, 'damage');
            }

            // 检查敌人是否死亡
            if (this.currentEnemy.hp <= 0) {
                this.enemyKilled();
            } else {
                // 更新敌人血条
                this.updateEnemyHP();
            }
        }, 150);
    }

    /**
     * 播放角色攻击动画
     */
    playCharacterAttack() {
        const character = document.getElementById('character-sprite');
        if (character) {
            character.classList.add('attacking');
            setTimeout(() => {
                character.classList.remove('attacking');
            }, 300);
        }
    }

    /**
     * 播放敌人受击动画
     */
    playEnemyHit() {
        const enemy = document.getElementById('enemy-sprite');
        if (enemy) {
            enemy.classList.add('hit');
            setTimeout(() => {
                enemy.classList.remove('hit');
            }, 300);
        }
    }

    /**
     * 显示伤害数字
     */
    showDamageNumber(damage) {
        const container = document.getElementById('damage-numbers');
        const enemySprite = document.getElementById('enemy-sprite');

        if (!enemySprite) return;

        const rect = enemySprite.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        const damageElement = document.createElement('div');
        damageElement.className = 'damage-number';
        damageElement.textContent = damage;

        // 设置位置
        const x = rect.left - containerRect.left + rect.width / 2;
        const y = rect.top - containerRect.top;

        damageElement.style.left = `${x}px`;
        damageElement.style.top = `${y}px`;

        container.appendChild(damageElement);

        // 动画结束后移除
        setTimeout(() => {
            container.removeChild(damageElement);
        }, 1000);
    }

    /**
     * 更新连击（已禁用）
     */
    updateCombo() {
        // 已移除连击功能
        /*
        this.comboCount++;

        // 重置连击计时器
        if (this.comboTimer) {
            clearTimeout(this.comboTimer);
        }

        // 更新显示
        this.updateComboDisplay(true);

        this.comboTimer = setTimeout(() => {
            if (this.comboCount > 5) {
                this.addBattleLog(`连击 x${this.comboCount}！`, 'combo');
            }
            this.comboCount = 0;
            this.updateComboDisplay(false);
        }, 2000);
        */
    }

    /**
     * 更新连击显示
     */
    updateComboDisplay(show) {
        const comboCounter = document.getElementById('combo-counter');
        const comboCount = comboCounter.querySelector('.combo-count');

        if (show) {
            comboCounter.classList.add('active');
            comboCount.textContent = this.comboCount;
        } else {
            comboCounter.classList.remove('active');
        }
    }

    /**
     * 敌人被击杀
     */
    enemyKilled() {
        if (!this.currentEnemy) return;

        const enemy = this.currentEnemy;

        // 播放死亡动画
        this.playEnemyDeath(() => {
            this.addBattleLog(`${enemy.name} 被击败了！获得 ${enemy.exp} 经验和 ${enemy.gold} 金币`, 'success');

            // 获得奖励
            this.gainRewards(enemy);

            // 生成新敌人
            this.spawnEnemy();
        });
    }

    /**
     * 播放敌人死亡动画
     */
    playEnemyDeath(callback) {
        const enemy = document.getElementById('enemy-sprite');
        if (enemy) {
            enemy.classList.add('dying');

            setTimeout(() => {
                enemy.classList.remove('dying');
                if (callback) callback();
            }, 500);
        } else {
            if (callback) callback();
        }
    }

    /**
     * 获得奖励
     */
    gainRewards(enemy) {
        // 增加经验
        this.currentCharacter.experience += enemy.exp;

        // 增加金币
        this.currentCharacter.gold += enemy.gold;

        // 检查升级
        const isLevelUp = this.checkLevelUp();

        // 更新显示
        this.updateIncomeDisplay();

        // 掉落率根据敌人等级提高
        const dropRate = Math.min(0.3 + enemy.level * 0.02, 0.8); // 最高80%
        if (Math.random() < dropRate) {
            this.dropItem();
        }

        // 升级时播放特效
        if (isLevelUp) {
            this.playLevelUpEffect();
        }
    }

    /**
     * 播放升级特效
     */
    playLevelUpEffect() {
        const character = document.getElementById('character-sprite');
        if (character) {
            character.style.animation = 'none';
            setTimeout(() => {
                character.style.animation = 'levelUpGlow 1s ease';
                setTimeout(() => {
                    character.style.animation = '';
                }, 1000);
            }, 10);
        }

        // 添加升级特效CSS
        if (!document.querySelector('#levelUpEffectStyle')) {
            const style = document.createElement('style');
            style.id = 'levelUpEffectStyle';
            style.textContent = `
                @keyframes levelUpGlow {
                    0% { filter: brightness(1) drop-shadow(0 0 10px transparent); }
                    50% { filter: brightness(1.5) drop-shadow(0 0 20px #ffdd44); }
                    100% { filter: brightness(1) drop-shadow(0 0 10px transparent); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    /**
     * 检查升级
     */
    checkLevelUp() {
        const char = this.currentCharacter;
        let expNeeded = this.getExpNeededForLevel(char.level);
        let isLevelUp = false;

        // 支持连续升级
        while (char.experience >= expNeeded) {
            char.experience -= expNeeded;
            char.level++;
            char.stats.statPoints += 5;
            char.skillPoints += 1;

            // 提升基础属性
            char.stats.strength += 2;
            char.stats.dexterity += 2;
            char.stats.vitality += 2;
            char.stats.energy += 1;

            this.addBattleLog(`恭喜升级！现在是 ${char.level} 级`, 'levelup');
            isLevelUp = true;

            // 计算下一级所需经验
            expNeeded = this.getExpNeededForLevel(char.level);
        }

        if (isLevelUp) {
            this.updateUI();
        }

        return isLevelUp;
    }

    /**
     * 获取升级所需经验
     */
    getExpNeededForLevel(level) {
        return level * 100 + level * level * 10;
    }

    /**
     * 生成敌人
     */
    spawnEnemy() {
        const playerLevel = this.currentCharacter.level;

        // 根据玩家等级生成合适的敌人
        const enemyTypes = [
            { name: '沉沦魔', baseHP: 50, baseExp: 10, baseGold: 5 },
            { name: '僵尸', baseHP: 80, baseExp: 15, baseGold: 8 },
            { name: '骷髅弓箭手', baseHP: 60, baseExp: 12, baseGold: 7 },
            { name: '饥饿死者', baseHP: 100, baseExp: 20, baseGold: 10 },
            { name: '羊头人', baseHP: 150, baseExp: 30, baseGold: 15 }
        ];

        const enemyType = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];

        // 根据玩家等级调整敌人属性
        const levelMultiplier = 1 + (playerLevel - 1) * 0.1;

        this.currentEnemy = {
            name: enemyType.name,
            hp: Math.floor(enemyType.baseHP * levelMultiplier),
            maxHp: Math.floor(enemyType.baseHP * levelMultiplier),
            exp: Math.floor(enemyType.baseExp * levelMultiplier),
            gold: Math.floor(enemyType.baseGold * levelMultiplier)
        };

        this.updateEnemyDisplay();
    }

    /**
     * 更新敌人显示
     */
    updateEnemyDisplay() {
        if (!this.currentEnemy) return;

        document.querySelector('.enemy-name').textContent = this.currentEnemy.name;
        this.updateEnemyHP();
    }

    /**
     * 更新敌人血条
     */
    updateEnemyHP() {
        if (!this.currentEnemy) return;

        const hpPercent = Math.max(0, this.currentEnemy.hp / this.currentEnemy.maxHp * 100);
        const hpFill = document.querySelector('.enemy-hp-fill');
        const hpText = document.querySelector('.enemy-hp-text');
        const hpBar = document.querySelector('.enemy-hp-bar');

        hpFill.style.width = `${hpPercent}%`;
        hpText.textContent = `${Math.max(0, this.currentEnemy.hp)}/${this.currentEnemy.maxHp}`;

        // 低血量警告
        if (hpPercent < 30) {
            hpBar.classList.add('low-hp');
        } else {
            hpBar.classList.remove('low-hp');
        }
    }

    /**
     * 更新战斗统计
     */
    updateBattleStats(playerStats) {
        document.getElementById('atk-power').textContent = playerStats.damage;
        document.getElementById('def-power').textContent = playerStats.defense;

        // 计算DPS
        const avgDamage = (playerStats.minDamage + playerStats.maxDamage) / 2;
        const dps = Math.floor(avgDamage * playerStats.attackSpeed);
        document.getElementById('dps').textContent = dps;
    }

    /**
     * 添加战斗日志
     */
    addBattleLog(message, type = 'normal') {
        const log = document.getElementById('battle-log');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;

        log.appendChild(entry);

        // 限制日志数量
        while (log.children.length > this.maxLogEntries) {
            log.removeChild(log.firstChild);
        }

        // 自动滚动到底部
        log.scrollTop = log.scrollHeight;
    }

    /**
     * 更新经验条
     */
    updateExpBar() {
        const char = this.currentCharacter;
        const currentLevel = char.level;
        const currentExp = char.experience;

        // 计算当前等级所需经验 (简化公式)
        const expNeeded = currentLevel * 100;
        const currentExpInLevel = currentExp % expNeeded;

        // 更新所有经验条
        const expFills = document.querySelectorAll('.exp-fill');
        const expTexts = document.querySelectorAll('.exp-text');

        expFills.forEach(expFillEl => {
            if (expFillEl) {
                const percentage = currentExpInLevel / expNeeded * 100;
                expFillEl.style.width = `${percentage}%`;
            }
        });

        expTexts.forEach(expTextEl => {
            if (expTextEl) {
                expTextEl.textContent = `${currentExpInLevel}/${expNeeded}`;
            }
        });
    }

    /**
     * 更新连击显示（已禁用）
     * @param {boolean} show 是否显示
     */
    updateComboDisplay(show = true) {
        // 已移除连击功能
        /*
        const comboDisplayEl = document.getElementById('combo-display');
        if (comboDisplayEl) {
            comboDisplayEl.textContent = this.comboCount;
        }

        const comboCounterEl = document.querySelector('.combo-count');
        if (comboCounterEl) {
            comboCounterEl.textContent = this.comboCount;

            if (show && this.comboCount > 0) {
                comboCounterEl.parentElement.style.display = 'block';
                comboCounterEl.parentElement.style.animation = 'pulse 0.3s ease';
                setTimeout(() => {
                    if (comboCounterEl.parentElement) {
                        comboCounterEl.parentElement.style.animation = '';
                    }
                }, 300);
            } else if (!show) {
                setTimeout(() => {
                    if (comboCounterEl.parentElement && this.comboCount === 0) {
                        comboCounterEl.parentElement.style.display = 'none';
                    }
                }, 2000);
            }
        }
        */
    }

    /**
     * 更新收益显示
     */
    updateIncomeDisplay() {
        const char = this.currentCharacter;

        // 计算每秒收益
        const expPerSec = this.isAutoBattle ? this.calculateExpPerSec() : 0;
        const goldPerSec = this.isAutoBattle ? this.calculateGoldPerSec() : 0;

        document.getElementById('exp-per-sec').textContent = this.formatNumber(expPerSec);
        document.getElementById('gold-per-sec').textContent = this.formatNumber(goldPerSec);
        document.getElementById('total-exp').textContent = this.formatNumber(char.experience);
        document.getElementById('total-gold').textContent = this.formatNumber(char.gold);
    }

    /**
     * 计算每秒经验
     */
    calculateExpPerSec() {
        if (!this.currentEnemy) return 0;
        const playerStats = this.calculatePlayerStats();
        const avgDamage = (playerStats.minDamage + playerStats.maxDamage) / 2;
        const attacksPerSec = playerStats.attackSpeed;
        const enemyHP = this.currentEnemy.maxHp;
        const enemyExp = this.currentEnemy.exp;

        // 计算击败敌人需要的时间
        const timeToKill = enemyHP / (avgDamage * attacksPerSec);
        return Math.floor(enemyExp / timeToKill);
    }

    /**
     * 计算每秒金币
     */
    calculateGoldPerSec() {
        if (!this.currentEnemy) return 0;
        return Math.floor(this.calculateExpPerSec() * this.currentEnemy.gold / this.currentEnemy.exp);
    }

    /**
     * 更新装备显示
     */
    updateEquipmentDisplay() {
        const equipment = this.currentCharacter.equipment;

        // 更新装备槽
        Object.keys(equipment).forEach(slot => {
            const slotEl = document.querySelector(`[data-slot="${slot}"]`);
            if (slotEl) {
                if (equipment[slot]) {
                    slotEl.classList.add('equipped');
                    // TODO: 显示装备图标和名称
                } else {
                    slotEl.classList.remove('equipped');
                }
            }
        });
    }

    /**
     * 生成背包
     */
    generateInventory() {
        const grid = document.getElementById('inventory-grid');
        grid.innerHTML = '';

        // 创建30个背包格子
        for (let i = 0; i < 30; i++) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot';
            slot.dataset.slot = i;
            slot.addEventListener('click', () => this.handleInventoryClick(i));
            grid.appendChild(slot);
        }

        // 添加一些初始物品
        if (this.currentCharacter.inventory.length === 0) {
            this.currentCharacter.inventory = [
                { id: 1, name: '生命药水', type: 'consumable', count: 10 },
                { id: 2, name: '法力药水', type: 'consumable', count: 5 }
            ];
        }

        this.updateInventoryDisplay();
    }

    /**
     * 更新背包显示
     */
    updateInventoryDisplay() {
        const inventory = this.currentCharacter.inventory;

        inventory.forEach((item, index) => {
            const slot = document.querySelector(`[data-slot="${index}"]`);
            if (slot) {
                slot.classList.add('has-item');
                slot.innerHTML = `
                    <div class="item-icon"></div>
                    ${item.count > 1 ? `<span class="item-count">${item.count}</span>` : ''}
                `;
                slot.dataset.item = JSON.stringify(item);
            }
        });
    }

    /**
     * 加载初始技能
     */
    loadInitialSkills() {
        const skillList = document.getElementById('skill-list');
        skillList.innerHTML = '';

        // 根据职业添加技能
        const classSkills = this.getClassSkills(this.currentCharacter.class);

        classSkills.forEach(skill => {
            const skillItem = document.createElement('div');
            skillItem.className = 'skill-item';
            skillItem.innerHTML = `
                <span class="skill-name">${skill.name}</span>
                <span class="skill-level">Lv.${skill.level}</span>
            `;
            skillItem.addEventListener('click', () => this.useSkill(skill));
            skillList.appendChild(skillItem);
        });
    }

    /**
     * 获取职业技能
     */
    getClassSkills(className) {
        const skills = {
            amazon: [
                { id: 1, name: '强击', level: 1 },
                { id: 2, name: '闪避', level: 1 }
            ],
            barbarian: [
                { id: 3, name: '重击', level: 1 },
                { id: 4, name: '战斗呐喊', level: 1 }
            ],
            sorceress: [
                { id: 5, name: '火球', level: 1 },
                { id: 6, name: '冰弹', level: 1 }
            ]
        };

        return skills[className] || [
            { id: 0, name: '普通攻击', level: 1 }
        ];
    }

    /**
     * 使用技能
     */
    useSkill(skill) {
        this.addBattleLog(`使用技能: ${skill.name}`);
        // TODO: 实现技能效果
    }

    /**
     * 处理背包点击
     */
    handleInventoryClick(slotIndex) {
        const slot = document.querySelector(`[data-slot="${slotIndex}"]`);
        const itemData = slot.dataset.item;

        if (itemData) {
            const item = JSON.parse(itemData);
            this.showItemTooltip(item, slot);
        }
    }

    /**
     * 显示物品提示
     */
    showItemTooltip(item, element) {
        const tooltip = document.getElementById('item-tooltip');
        const rect = element.getBoundingClientRect();

        tooltip.innerHTML = `
            <div class="tooltip-content">
                <div class="item-name">${item.name}</div>
                <div class="item-type">${this.getItemTypeText(item.type)}</div>
                ${item.count ? `<div class="item-count">数量: ${item.count}</div>` : ''}
                <div class="item-props">
                    ${item.description || '一个神秘的物品'}
                </div>
            </div>
        `;

        tooltip.style.left = `${rect.right + 10}px`;
        tooltip.style.top = `${rect.top}px`;
        tooltip.classList.add('show');

        // 鼠标离开时隐藏
        const hideTooltip = () => {
            tooltip.classList.remove('show');
            element.removeEventListener('mouseleave', hideTooltip);
        };
        element.addEventListener('mouseleave', hideTooltip);
    }

    /**
     * 获取物品类型文本
     */
    getItemTypeText(type) {
        const types = {
            weapon: '武器',
            armor: '防具',
            consumable: '消耗品',
            gem: '宝石',
            rune: '符文'
        };
        return types[type] || '物品';
    }

    /**
     * 切换背包标签
     */
    switchInventoryTab(tab) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

        // TODO: 根据标签显示不同物品
        this.addBattleLog(`切换到${tab}标签`);
    }

    /**
     * 显示游戏菜单
     */
    showGameMenu() {
        document.getElementById('game-menu').classList.add('show');
    }

    /**
     * 隐藏游戏菜单
     */
    hideGameMenu() {
        document.getElementById('game-menu').classList.remove('show');
    }

    /**
     * 随机掉落物品
     */
    dropItem() {
        // 简化版掉落
        const items = [
            { name: '碎裂的红宝石', type: 'gem', icon: '♦' },
            { name: '碎裂的蓝宝石', type: 'gem', icon: '♦' },
            { name: '符文 El', type: 'rune', icon: '▲' },
            { name: '粗糙的护甲', type: 'armor', icon: '🛡' },
            { name: '生锈的剑', type: 'weapon', icon: '⚔' }
        ];

        const item = items[Math.floor(Math.random() * items.length)];

        // 显示物品掉落特效
        this.showLootEffect(item);

        // 添加到背包
        const inventory = this.currentCharacter.inventory;
        const emptySlot = inventory.findIndex(slot => !slot);

        if (emptySlot !== -1) {
            inventory[emptySlot] = { ...item, id: Date.now() };
            this.updateInventoryDisplay();
            this.addBattleLog(`获得物品: ${item.name}`, 'success');
        } else {
            this.addBattleLog('背包已满，无法拾取物品', 'danger');
        }
    }

    /**
     * 显示物品掉落特效
     * @param {Object} item 掉落的物品
     */
    showLootEffect(item) {
        const container = document.getElementById('loot-effects');
        if (!container) return;

        // 获取敌人位置
        const enemySprite = document.getElementById('enemy-sprite');
        const enemyRect = enemySprite ? enemySprite.getBoundingClientRect() : null;

        // 获取容器位置
        const containerRect = container.getBoundingClientRect();

        // 计算相对位置
        let x = 50; // 默认位置
        let y = 50;

        if (enemyRect && containerRect) {
            x = enemyRect.left + enemyRect.width / 2 - containerRect.left;
            y = enemyRect.top + enemyRect.height / 2 - containerRect.top;
        }

        // 创建物品元素
        const lootElement = document.createElement('div');
        lootElement.className = `loot-item ${item.type}`;
        lootElement.style.left = `${x - 30}px`; // 居中对齐
        lootElement.style.top = `${y - 30}px`;
        lootElement.innerHTML = item.icon;

        // 创建物品名称元素
        const textElement = document.createElement('div');
        textElement.className = 'loot-text';
        textElement.textContent = item.name;
        lootElement.appendChild(textElement);

        // 添加到容器
        container.appendChild(lootElement);

        // 动画结束后移除元素
        setTimeout(() => {
            if (lootElement.parentNode) {
                lootElement.parentNode.removeChild(lootElement);
            }
        }, 2000);
    }

    /**
     * 格式化数字
     */
    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        }
        return num.toString();
    }

    /**
     * 获取职业名称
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
}

// 创建全局战斗系统实例
window.battleSystem = new BattleSystem();