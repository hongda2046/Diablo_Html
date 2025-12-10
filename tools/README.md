# 暗黑2数据爬虫工具

用于从 https://d.163.com/diablo2 网站爬取暗黑破坏神2的游戏数据。

## 安装依赖

```bash
pip install -r requirements.txt
```

## 使用方法

### 1. 直接运行爬虫

```bash
python run_scraper.py
```

### 2. 单独运行

```python
from scraper import Diablo2Scraper

# 创建爬虫实例
scraper = Diablo2Scraper()

# 运行爬虫
scraper.run()
```

### 3. 只爬取特定数据

```python
scraper = Diablo2Scraper()
scraper.setup_driver()

# 只爬取装备数据
items = scraper.parse_items()
scraper.save_data('items', items)

# 只爬取怪物数据
monsters = scraper.parse_monsters()
scraper.save_data('monsters', monsters)

# 只爬取技能数据
skills = scraper.parse_skills()
scraper.save_data('skills', skills)

scraper.close_driver()
```

## 输出文件

数据将保存在 `../excel/scraped_data/` 目录下：

- `items_data.json` - 装备数据（JSON格式）
- `items_data.csv` - 装备数据（CSV格式）
- `monsters_data.json` - 怪物数据（JSON格式）
- `monsters_data.csv` - 怪物数据（CSV格式）
- `skills_data.json` - 技能数据（JSON格式）
- `skills_data.csv` - 技能数据（CSV格式）

## 注意事项

1. **Chrome WebDriver**: 需要安装Chrome浏览器和对应版本的ChromeDriver
2. **网站结构变化**: 如果网站结构发生变化，需要调整选择器
3. **请求频率**: 内置请求延迟，避免过于频繁的请求
4. **数据准确性**: 爬取的数据需要人工验证准确性

## 配置说明

在 `config.py` 中可以配置：

- 请求头信息
- 数据保存路径
- 数据类型映射
- 职业和品质映射

## 故障排除

### 1. ChromeDriver相关问题

```bash
# 下载ChromeDriver
# https://chromedriver.chromium.org/

# 将ChromeDriver添加到PATH，或在代码中指定路径
chrome_options = Options()
chrome_options.add_argument('--driver-path=/path/to/chromedriver')
```

### 2. 网站访问问题

- 确保能够正常访问 https://d.163.com/diablo2
- 可能需要设置代理
- 可能需要更新User-Agent

### 3. 数据解析问题

- 查看网站源代码，调整CSS选择器
- 使用浏览器开发者工具检查元素结构
- 可能需要等待JavaScript渲染完成

## 扩展功能

可以根据需要扩展以下功能：

1. **定时爬取**: 使用cron或定时任务定期更新数据
2. **数据验证**: 添加数据完整性验证
3. **增量更新**: 只更新变化的数据
4. **多线程**: 使用多线程提高爬取效率
5. **日志记录**: 添加详细的日志记录
6. **异常处理**: 更完善的异常处理机制

## 许可证

MIT License