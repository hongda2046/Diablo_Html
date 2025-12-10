/**
 * 主程序入口
 */

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('暗黑破坏神2网页版启动中...');

    // 初始化各个模块
    initModules();

    // 隐藏加载动画
    setTimeout(() => {
        document.getElementById('loading').style.display = 'none';
    }, 1000);
});

/**
 * 初始化所有模块
 */
function initModules() {
    // 检查是否有已登录的用户
    const savedAccount = localStorage.getItem('d2_current_account');

    if (savedAccount) {
        try {
            const account = JSON.parse(savedAccount);
            window.authManager.currentAccount = account;

            // 直接跳转到角色选择界面
            document.getElementById('login-screen').classList.remove('active');
            document.getElementById('character-select').classList.add('active');

            // 加载角色列表
            window.characterManager.loadCharacters(account.username);
        } catch (error) {
            console.error('加载保存的账号失败:', error);
            localStorage.removeItem('d2_current_account');
        }
    }
}

// 防止页面刷新时丢失数据
window.addEventListener('beforeunload', () => {
    // 自动保存游戏
    if (window.gameManager && window.gameManager.isGameRunning) {
        window.gameManager.saveGame();
    }
});

// 处理页面可见性变化
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        // 页面隐藏时暂停游戏
        if (window.gameManager && window.gameManager.isGameRunning) {
            window.gameManager.pauseGame();
        }
    } else {
        // 页面显示时恢复游戏
        if (window.gameManager && window.gameManager.currentCharacter && window.gameManager.isPaused) {
            window.gameManager.resumeGame();
        }
    }
});

// 错误处理
window.addEventListener('error', (event) => {
    console.error('发生错误:', event.error);
});

// 处理未捕获的Promise错误
window.addEventListener('unhandledrejection', (event) => {
    console.error('未处理的Promise错误:', event.reason);
});