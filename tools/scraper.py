#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
暗黑2数据库爬虫工具
用于从https://d.163.com/diablo2 下载游戏数据
"""

import requests
import json
import csv
import time
import os
from datetime import datetime
from bs4 import BeautifulSoup
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
from selenium.common.exceptions import TimeoutException, NoSuchElementException
from fake_useragent import UserAgent
from tqdm import tqdm
import pandas as pd

from config import (
    BASE_URL, BASE_API_URL, DATA_DIR, OUTPUT_DIR, REQUEST_CONFIG,
    DATA_TYPES, CLASS_MAPPING, QUALITY_MAPPING, ATTR_MAPPING
)

class Diablo2Scraper:
    """暗黑2数据爬虫类"""

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update(REQUEST_CONFIG['headers'])
        self.ua = UserAgent()
        self.driver = None
        self.scraped_data = {}

    def setup_driver(self):
        """设置Selenium WebDriver"""
        chrome_options = Options()
        chrome_options.add_argument('--headless')  # 无头模式
        chrome_options.add_argument('--no-sandbox')
        chrome_options.add_argument('--disable-dev-shm-usage')
        chrome_options.add_argument('--disable-gpu')
        chrome_options.add_argument(f'--user-agent={self.ua.random}')

        self.driver = webdriver.Chrome(options=chrome_options)

    def close_driver(self):
        """关闭WebDriver"""
        if self.driver:
            self.driver.quit()

    def get_page_source(self, url):
        """获取页面源代码"""
        try:
            self.driver.get(url)
            # 等待页面加载
            WebDriverWait(self.driver, 10).until(
                EC.presence_of_element_located((By.TAG_NAME, "body"))
            )
            # 等待动态内容加载
            time.sleep(3)
            return self.driver.page_source
        except TimeoutException:
            print(f"页面加载超时: {url}")
            return None
        except Exception as e:
            print(f"获取页面失败: {url}, 错误: {e}")
            return None

    def parse_items(self):
        """解析装备数据"""
        print("开始解析装备数据...")
        
        # 1. 首先获取首页源码，解析左侧菜单
        print("\n获取首页数据，解析左侧菜单...")
        home_url = BASE_URL
        source = self.get_page_source(home_url)
        
        if not source:
            print("无法获取首页源码")
            return []
        
        soup = BeautifulSoup(source, 'lxml')
        
        # 解析左侧菜单项
        left_menu_items = soup.find_all('div', class_='menu-item')
        print(f"找到左侧菜单数量: {len(left_menu_items)}")
        
        # 提取菜单名称和链接
        menu_categories = []
        for idx, menu_item in enumerate(left_menu_items):
            try:
                # 获取菜单名称
                menu_name = menu_item.get_text(strip=True)
                
                # 获取链接路径（通常在a标签的href属性中）
                a_tag = menu_item.find('a')
                if a_tag:
                    href = a_tag.get('href', '')
                    # 从href中提取路径部分（去除开头的#和可能的域名）
                    if href.startswith('#'):
                        menu_path = href[1:]  # 去除#符号
                    elif href.startswith(BASE_URL):
                        menu_path = href[len(BASE_URL):]  # 去除BASE_URL
                    else:
                        menu_path = href
                else:
                    # 如果没有a标签，使用索引作为标识
                    menu_path = f"menu_{idx}"
                
                menu_categories.append((menu_name, menu_path))
                print(f"  菜单 {idx+1}: {menu_name} -> {menu_path}")
                
            except Exception as e:
                print(f"  解析菜单 {idx+1} 失败: {e}")
                continue
        
        all_items = []
        category_stats = {}
        
        # 2. 遍历每个菜单分类，获取对应的数据
        for menu_name, menu_path in menu_categories:
            print(f"\n正在解析 {menu_name} 分类...")
            
            # 构建完整URL
            if menu_path:
                category_url = f"{BASE_URL}{menu_path}"
            else:
                category_url = BASE_URL
            
            source = self.get_page_source(category_url)
            
            if not source:
                print(f"无法获取 {menu_name} 页面源码")
                category_stats[menu_name] = 0
                continue
            
            print(f"获取到 {menu_name} 页面源码长度: {len(source)}")
            soup = BeautifulSoup(source, 'lxml')
            
            # 输出页面标题，确认是否正确加载了页面
            title = soup.title.string if soup.title else "无标题"
            print(f"{menu_name} 页面标题: {title}")
            
            # 右侧内容区域
            app_content = soup.find('div', class_='app-content')
            if not app_content:
                print(f"未找到 {menu_name} 的右侧内容区域")
                category_stats[menu_name] = 0
                continue
            
            # 装备部件选项卡n-tabs-tab-wrapper
            tabs_wrapper = app_content.find('div', class_='n-tabs n-tabs--card-type n-tabs--medium-size type-tab-box')
            if tabs_wrapper:
                print(f"{menu_name} 找到选项卡组件")
                
                # 解析装备部件选项卡
                tab_items = tabs_wrapper.find_all('div', class_='n-tabs-tab__label')
                if tab_items:
                    print(f"  找到装备部件: {len(tab_items)} 个")
                    for idx, tab in enumerate(tab_items):
                        tab_name = tab.get_text(strip=True)
                        # 获取tab对应的键值（通常在data-key或类似属性中）
                        tab_key = tab.get('data-key', '') or f"tab_{idx}"
                        print(f"    部件 {idx+1}: {tab_name} (键: {tab_key})")
                else:
                    # 如果没有找到n-tabs-tab类，尝试其他可能的类名
                    tab_items = tabs_wrapper.find_all('div', recursive=False)  # 只查找直接子元素
                    if tab_items:
                        print(f"  找到装备部件: {len(tab_items)} 个")
                        for idx, tab in enumerate(tab_items):
                            tab_name = tab.get_text(strip=True)
                            print(f"    部件 {idx+1}: {tab_name}")

            # 查找具体的装备项或数据项
            item_boxes = app_content.find_all('div', class_='item-box')
            print(f"找到 {menu_name} 数据项数量: {len(item_boxes)}")
            
            category_items = []
            for container in tqdm(item_boxes, desc=f"解析{menu_name}"):
                try:
                    item = self.parse_single_item(container)
                    if item:
                        # 添加分类信息
                        item['category'] = menu_name
                        category_items.append(item)
                        # 打印第一个数据项的信息，查看解析结果
                        if len(category_items) == 1:
                            print(f"{menu_name} 第一个数据项解析结果: {item}")
                except Exception as e:
                    print(f"解析{menu_name}数据项失败: {e}")
                    continue
            
            print(f"{menu_name} 共解析数据项 {len(category_items)} 个")
            
            # 记录分类统计
            category_stats[menu_name] = len(category_items)
            
            all_items.extend(category_items)
        
        # 打印分类统计结果
        print("\n" + "="*50)
        print("分类数据统计结果：")
        for category, count in category_stats.items():
            print(f"  {category}: {count} 个数据项")
        
        print(f"\n所有分类共解析数据项 {len(all_items)} 个")
        print("="*50)
        
        return all_items

    def parse_single_item(self, container):
        """解析单个装备"""
        item = {}
    
        # 装备名称
        name_elem = container.find('div', class_='item-name') or \
                   container.find('span', class_='item-name') or \
                   container.find('[data-name]')
        if name_elem:
            item['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')
    
        # 装备类型
        type_elem = container.find('div', class_='item-type') or \
                   container.find('span', class_='item-type') or \
                   container.find('[data-type]')
        if type_elem:
            item['type'] = type_elem.get_text(strip=True) or type_elem.get('data-type', '')
    
        # 装备品质
        quality_elem = container.find('div', class_='item-quality') or \
                      container.find('span', class_='item-quality') or \
                      container.find('[data-quality]')
        if quality_elem:
            quality_text = quality_elem.get_text(strip=True) or quality_elem.get('data-quality', '')
            item['quality'] = QUALITY_MAPPING.get(quality_text.lower(), quality_text)
    
        # 等级需求
        level_elem = container.find('div', class_='item-level') or \
                    container.find('span', class_='item-level') or \
                    container.find('[data-level]')
        if level_elem:
            try:
                item['level_req'] = int(level_elem.get_text(strip=True).replace('+', '') or
                                       level_elem.get('data-level', 0))
            except:
                item['level_req'] = 0
    
        # 属性需求
        str_req = container.find('div', class_='str-req') or container.find('[data-str]')
        if str_req:
            try:
                item['str_req'] = int(str_req.get_text(strip=True) or str_req.get('data-str', 0))
            except:
                item['str_req'] = 0
    
        dex_req = container.find('div', class_='dex-req') or container.find('[data-dex]')
        if dex_req:
            try:
                item['dex_req'] = int(dex_req.get_text(strip=True) or dex_req.get('data-dex', 0))
            except:
                item['dex_req'] = 0
    
        # 装备属性
        properties = []
        prop_containers = container.find_all('div', class_='item-property') or \
                         container.find_all('span', class_='item-property') or \
                         container.find_all('div', class_='property')
    
        for prop in prop_containers:
            prop_text = prop.get_text(strip=True)
            if prop_text:
                properties.append(prop_text)
    
        item['properties'] = properties
    
        # 装备链接 - 用于后续访问获取具体数据
        link_elem = container.find('a', href=True)
        if link_elem:
            item['url'] = link_elem['href']
            # 如果是相对链接，转换为绝对链接
            if not item['url'].startswith('http'):
                item['url'] = BASE_URL.rstrip('/') + item['url']
    
        # 职业限制
        class_elem = container.find('div', class_='item-class') or \
                    container.find('span', class_='item-class') or \
                    container.find('[data-class]')
        if class_elem:
            class_text = class_elem.get_text(strip=True) or class_elem.get('data-class', '')
            item['class_restriction'] = CLASS_MAPPING.get(class_text.lower(), class_text)
    
        # 套装信息（如果是套装）
        set_name = container.find('div', class_='set-name') or \
                  container.find('span', class_='set-name') or \
                  container.find('[data-set]')
        if set_name:
            item['set_name'] = set_name.get_text(strip=True) or set_name.get('data-set', '')
    
        return item

    def parse_monsters(self):
        """解析怪物数据"""
        print("开始解析怪物数据...")

        monsters_url = f"{BASE_URL}monsters"
        source = self.get_page_source(monsters_url)

        if not source:
            return []

        soup = BeautifulSoup(source, 'lxml')
        monsters = []

        monster_containers = soup.find_all('div', class_='monster-container') or \
                           soup.find_all('li', class_='monster') or \
                           soup.find_all('[data-monster]')

        for container in tqdm(monster_containers, desc="解析怪物"):
            try:
                monster = self.parse_single_monster(container)
                if monster:
                    monsters.append(monster)
            except Exception as e:
                print(f"解析怪物失败: {e}")
                continue

        print(f"共解析怪物 {len(monsters)} 个")
        return monsters

    def parse_single_monster(self, container):
        """解析单个怪物"""
        monster = {}

        # 怪物名称
        name_elem = container.find('h3') or container.find('span', class_='monster-name') or \
                   container.find('[data-name]')
        if name_elem:
            monster['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')

        # 怪物类型
        type_elem = container.find('span', class_='monster-type') or \
                   container.find('[data-type]')
        if type_elem:
            monster['type'] = type_elem.get_text(strip=True) or type_elem.get('data-type', '')

        # 等级
        level_elem = container.find('span', class_='monster-level') or \
                    container.find('[data-level]')
        if level_elem:
            try:
                monster['level'] = int(level_elem.get_text(strip=True).replace('+', '') or
                                      level_elem.get('data-level', 0))
            except:
                monster['level'] = 0

        # 生命值
        hp_elem = container.find('span', class_='monster-hp') or \
                 container.find('[data-hp]')
        if hp_elem:
            monster['hp'] = hp_elem.get_text(strip=True) or hp_elem.get('data-hp', '')

        # 攻击力
        dmg_elem = container.find('span', class_='monster-damage') or \
                  container.find('[data-damage]')
        if dmg_elem:
            monster['damage'] = dmg_elem.get_text(strip=True) or dmg_elem.get('data-damage', '')

        # 防御力
        def_elem = container.find('span', class_='monster-defense') or \
                  container.find('[data-defense]')
        if def_elem:
            monster['defense'] = def_elem.get_text(strip=True) or def_elem.get('data-defense', '')

        # 特殊属性
        properties = []
        prop_containers = container.find_all('span', class_='monster-property') or \
                         container.find_all('div', class_='property')

        for prop in prop_containers:
            prop_text = prop.get_text(strip=True)
            if prop_text:
                properties.append(prop_text)

        monster['properties'] = properties

        # 掉落物品
        drops = []
        drop_containers = container.find_all('span', class_='monster-drop') or \
                         container.find_all('div', class_='drop')

        for drop in drop_containers:
            drop_text = drop.get_text(strip=True)
            if drop_text:
                drops.append(drop_text)

        monster['drops'] = drops

        # 场景
        location_elem = container.find('span', class_='monster-location') or \
                       container.find('[data-location]')
        if location_elem:
            monster['location'] = location_elem.get_text(strip=True) or location_elem.get('data-location', '')

        return monster

    def parse_skills(self):
        """解析技能数据"""
        print("开始解析技能数据...")

        skills = []

        # 遍历每个职业的技能
        for class_key, class_name in CLASS_MAPPING.items():
            print(f"解析 {class_name} 技能...")

            skills_url = f"{BASE_URL}class/{class_key}/skills"
            source = self.get_page_source(skills_url)

            if not source:
                continue

            soup = BeautifulSoup(source, 'lxml')

            skill_containers = soup.find_all('div', class_='skill-container') or \
                             soup.find_all('li', class_='skill') or \
                             soup.find_all('[data-skill]')

            for container in skill_containers:
                try:
                    skill = self.parse_single_skill(container, class_name)
                    if skill:
                        skills.append(skill)
                except Exception as e:
                    print(f"解析技能失败: {e}")
                    continue

        print(f"共解析技能 {len(skills)} 个")
        return skills

    def parse_single_skill(self, container, class_name):
        """解析单个技能"""
        skill = {}

        # 职业信息
        skill['class'] = class_name

        # 技能名称
        name_elem = container.find('h3') or container.find('span', class_='skill-name') or \
                   container.find('[data-name]')
        if name_elem:
            skill['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')

        # 技能树
        tree_elem = container.find('span', class_='skill-tree') or \
                   container.find('[data-tree]')
        if tree_elem:
            skill['tree'] = tree_elem.get_text(strip=True) or tree_elem.get('data-tree', '')

        # 技能等级
        level_elem = container.find('span', class_='skill-level') or \
                    container.find('[data-level]')
        if level_elem:
            try:
                skill['level'] = int(level_elem.get_text(strip=True).replace('+', '') or
                                    level_elem.get('data-level', 0))
            except:
                skill['level'] = 0

        # 需求技能
        req_elem = container.find('span', class_='skill-requirement') or \
                  container.find('[data-requirement]')
        if req_elem:
            skill['requirement'] = req_elem.get_text(strip=True) or req_elem.get('data-requirement', '')

        # 法力消耗
        mana_elem = container.find('span', class_='skill-mana') or \
                   container.find('[data-mana]')
        if mana_elem:
            skill['mana_cost'] = mana_elem.get_text(strip=True) or mana_elem.get('data-mana', '')
        # 冷却时间
        cooldown_elem = container.find('span', class_='skill-cooldown') or \
                       container.find('[data-cooldown]')
        if cooldown_elem:
            skill['cooldown'] = cooldown_elem.get_text(strip=True) or cooldown_elem.get('data-cooldown', '')

        # 技能效果
        effect_elem = container.find('div', class_='skill-description') or \
                     container.find('[data-description]')
        if effect_elem:
            skill['effect'] = effect_elem.get_text(strip=True) or effect_elem.get('data-description', '')

        # 升级效果
        upgrade_elem = container.find('div', class_='skill-upgrade') or \
                      container.find('[data-upgrade]')
        if upgrade_elem:
            skill['upgrade'] = upgrade_elem.get_text(strip=True) or upgrade_elem.get('data-upgrade', '')

        return skill

    def save_data(self, data_type, data):
        """保存数据到文件"""
        # 保存为JSON
        json_filename = DATA_TYPES[data_type]['filename']
        json_path = os.path.join(OUTPUT_DIR, json_filename)

        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        print(f"JSON数据已保存到: {json_path}")

        # 保存为CSV
        csv_filename = DATA_TYPES[data_type]['csv_filename']
        csv_path = os.path.join(OUTPUT_DIR, csv_filename)

        if data:
            # 将数据转换为扁平结构
            flat_data = []
            for item in data:
                flat_item = {}
                for key, value in item.items():
                    if isinstance(value, list):
                        flat_item[key] = '; '.join(str(v) for v in value)
                    else:
                        flat_item[key] = value
                flat_data.append(flat_item)

            df = pd.DataFrame(flat_data)
            df.to_csv(csv_path, index=False, encoding='utf-8-sig')
            print(f"CSV数据已保存到: {csv_path}")

    def run(self):
        """运行爬虫"""
        print("=" * 50)
        print("暗黑2数据爬虫启动")
        print(f"目标网站: {BASE_URL}")
        print(f"数据保存目录: {OUTPUT_DIR}")
        print("=" * 50)
    
        # 设置WebDriver
        self.setup_driver()
    
        try:
            # 获取所有类型的数据
            for data_type in DATA_TYPES:
                print(f"\n开始获取 {DATA_TYPES[data_type]['name']}...")
    
                if data_type == 'items':
                    data = self.parse_items()
                    """ elif data_type == 'monsters':
                        data = self.parse_monsters()
                    elif data_type == 'skills':
                        data = self.parse_skills()
                    """
                else:
                    print(f"暂不支持的数据类型: {data_type}")
                    continue
    
                if data:
                    self.save_data(data_type, data)
                    self.scraped_data[data_type] = data
                    
                    # 如果是装备数据，保存每个装备的URL，以便后续获取详细信息
                    if data_type == 'items':
                        item_urls = [item.get('url', '') for item in data if item.get('url')]
                        print(f"获取到装备详情页URL数量: {len(item_urls)}")
                        
                        # 保存URL列表到文件，供后续使用
                        url_file_path = os.path.join(OUTPUT_DIR, 'item_urls.txt')
                        with open(url_file_path, 'w', encoding='utf-8') as f:
                            for url in item_urls:
                                f.write(url + '\n')
                        print(f"装备详情页URL已保存到: {url_file_path}")
    
                # 请求间隔
                time.sleep(REQUEST_CONFIG['delay'])
    
        except Exception as e:
            print(f"爬虫运行出错: {e}")
        finally:
            # 关闭WebDriver
            self.close_driver()
    
        print("\n" + "=" * 50)
        print("数据爬取完成！")
        print("=" * 50)

def main():
    """主函数"""
    scraper = Diablo2Scraper()
    scraper.run()

if __name__ == "__main__":
    main()


def parse_item_detail(self, item_url):
    """解析单个装备的详细信息"""
    print(f"开始解析装备详细信息: {item_url}")
    source = self.get_page_source(item_url)
    
    if not source:
        return None
        
    soup = BeautifulSoup(source, 'lxml')
    item_detail = {}
    
    # 根据详细页面的结构提取数据
    # 这里需要根据实际的详细页面结构进行调整
    detail_content = soup.find('div', class_='item-detail-content')
    if detail_content:
        # 提取详细属性、描述等信息
        # 例如：
        item_detail['description'] = detail_content.get_text(strip=True)
        
        # 提取更详细的属性
        detail_props = detail_content.find_all('div', class_='detail-property')
        if detail_props:
            detail_properties = []
            for prop in detail_props:
                detail_properties.append(prop.get_text(strip=True))
            item_detail['detail_properties'] = detail_properties
    
    return item_detail


    # 装备部件选项卡解析
    # 动态网站可能需要更多时间加载选项卡内容
    print(f"\n尝试解析 {menu_name} 的装备部件...")
            
    # 尝试多种可能的选择器组合
    tab_selectors = [
                'div.n-tabs-tab-wrapper',
                'div.n-tabs.n-tabs--card-type',
                'div.type-tab-box',
                'div.n-tabs'
            ]
            
    tabs_wrapper = None
    for selector in tab_selectors:
        tabs_wrapper = app_content.select_one(selector)
        if tabs_wrapper:
            print(f"  使用选择器 '{selector}' 找到选项卡组件")
            break
            
        if not tabs_wrapper:
            # 打印app_content的HTML结构，帮助调试
            print(f"  未找到选项卡组件，app_content的HTML内容:")
            print(f"  {app_content.prettify()[:500]}...")  # 只打印前500字符
            continue
            
            # 尝试多种可能的标签项选择器
    tab_item_selectors = [
                'div.n-tabs-tab__label',
                'div.n-tabs-tab',
                'span.tab-label',
                'div[role="tab"]'
            ]
            
    tab_items = []
    for selector in tab_item_selectors:
        tab_items = tabs_wrapper.select(selector)
        if tab_items:
            print(f"  使用选择器 '{selector}' 找到 {len(tab_items)} 个装备部件")
            break
            
        if not tab_items:
            # 打印tabs_wrapper的HTML结构，帮助调试
            print(f"  未找到装备部件，tabs_wrapper的HTML内容:")
            print(f"  {tabs_wrapper.prettify()[:500]}...")  # 只打印前500字符
            continue
            
            # 打印找到的装备部件
        print(f"\n{menu_name} 的装备部件列表:")
        print("-" * 30)
    for idx, tab in enumerate(tab_items):
        try:
            # 尝试多种方式获取标签名称
            tab_name = tab.get_text(strip=True)
                    
            if not tab_name:
                # 尝试查找内部的文本元素
                text_elem = tab.find(['span', 'div'], recursive=False)
                if text_elem:
                    tab_name = text_elem.get_text(strip=True)
                    
                    # 获取tab对应的键值或ID
                    tab_id = tab.get('id', '')
                    tab_key = tab.get('data-key', '') or tab.get('data-id', '') or tab_id
                    
                    print(f"  部件 {idx+1}: {tab_name}")
                    if tab_key:
                        print(f"      键值: {tab_key}")
                        
        except Exception as e:
            print(f"  解析部件 {idx+1} 失败: {e}")
            continue
        print("-" * 30)
