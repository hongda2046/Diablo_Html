"""配置文件"""

# 目标网站配置
BASE_URL = "https://d.163.com/diablo2/#/"
BASE_API_URL = "https://d.163.com/diablo2/api/"

# 数据保存路径配置
import os
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "excel")
OUTPUT_DIR = os.path.join(DATA_DIR, "scraped_data")

# 确保输出目录存在
os.makedirs(OUTPUT_DIR, exist_ok=True)

# 请求配置
REQUEST_CONFIG = {
    "headers": {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Referer": "https://d.163.com/diablo2",
    },
    "timeout": 30,
    "retry_times": 3,
    "delay": 1  # 请求间隔（秒）
}

# 数据类型映射
DATA_TYPES = {
    "items": {
        "name": "装备数据",
        "filename": "items_data.json",
        "csv_filename": "items_data.csv"
    },
    "monsters": {
        "name": "怪物数据",
        "filename": "monsters_data.json",
        "csv_filename": "monsters_data.csv"
    },
    "skills": {
        "name": "技能数据",
        "filename": "skills_data.json",
        "csv_filename": "skills_data.csv"
    },
    "runes": {
        "name": "符文数据",
        "filename": "runes_data.json",
        "csv_filename": "runes_data.csv"
    },
    "sets": {
        "name": "套装数据",
        "filename": "sets_data.json",
        "csv_filename": "sets_data.csv"
    }
}

# 职业映射
CLASS_MAPPING = {
    "amazon": "亚马逊",
    "assassin": "刺客",
    "barbarian": "野蛮人",
    "necromancer": "死灵法师",
    "paladin": "圣骑士",
    "sorceress": "女巫",
    "druid": "德鲁伊"
}

# 装备品质映射
QUALITY_MAPPING = {
    "normal": "普通",
    "magic": "魔法",
    "rare": "稀有",
    "set": "套装",
    "unique": "暗金",
    "crafted": "手工"
}

# 属性映射（与我们的属性ID对应）
ATTR_MAPPING = {
    "strength": "ATTR_STR",
    "dexterity": "ATTR_DEX",
    "vitality": "ATTR_VIT",
    "energy": "ATTR_ENE",
    "life": "ATTR_HP",
    "mana": "ATTR_MP",
    "defense": "ATTR_DEF",
    "block": "ATTR_BLOCK",
    "attack_rating": "ATTR_AR",
    "damage": "ATTR_DMG",
    "enhanced_damage": "ATTR_ED",
    "attack_speed": "ATTR_IAS",
    "cast_rate": "ATTR_FCR",
    "resist_all": "ATTR_RES_ALL",
    "resist_fire": "ATTR_FR",
    "resist_cold": "ATTR_CR",
    "resist_lightning": "ATTR_LR",
    "resist_poison": "ATTR_PR",
    "magic_find": "ATTR_MF",
    "gold_find": "ATTR_GF",
    "life_steal": "ATTR_LIFE_STEAL",
    "mana_steal": "ATTR_MANA_STEAL",
    "all_skills": "ATTR_ADD_ALL_SKILLS",
    "class_skills": "ATTR_ADD_CLASS_SKILLS"
}