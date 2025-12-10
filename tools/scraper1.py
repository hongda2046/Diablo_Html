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

    def get_page_source(self, url, wait_for_element=None, retry=3):
        """获取页面源代码，支持动态内容加载
        
        Args:
            url: 页面URL
            wait_for_element: 等待的元素选择器（CSS选择器或XPath）
            retry: 重试次数
            
        Returns:
            页面源代码或None
        """
        for attempt in range(retry):
            try:
                self.driver.get(url)
                
                # 首先等待body元素出现
                WebDriverWait(self.driver, 15).until(
                    EC.presence_of_element_located((By.TAG_NAME, "body"))
                )
                
                # 如果指定了特定元素，等待该元素出现
                if wait_for_element:
                    # 尝试CSS选择器
                    try:
                        WebDriverWait(self.driver, 15).until(
                            EC.presence_of_element_located((By.CSS_SELECTOR, wait_for_element))
                        )
                    except:
                        # 尝试XPath
                        WebDriverWait(self.driver, 15).until(
                            EC.presence_of_element_located((By.XPATH, wait_for_element))
                        )
                else:
                    # 默认等待更久，让动态内容加载
                    WebDriverWait(self.driver, 15).until(
                        EC.presence_of_all_elements_located
                    )
                
                # 等待一段时间确保所有动态内容加载完成
                time.sleep(5)
                
                # 尝试滚动页面加载更多内容（如果需要）
                self.driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
                time.sleep(2)
                self.driver.execute_script("window.scrollTo(0, 0);")
                time.sleep(1)
                
                return self.driver.page_source
                
            except TimeoutException:
                print(f"第{attempt+1}/{retry}次尝试页面加载超时: {url}")
                if attempt == retry - 1:  # 最后一次尝试
                    return None
            except Exception as e:
                print(f"第{attempt+1}/{retry}次尝试获取页面失败: {url}, 错误: {e}")
                if attempt == retry - 1:  # 最后一次尝试
                    return None
        
        return None

    def parse_items(self):
        """解析装备数据"""
        print("开始解析装备数据...")
        
        # 1. 首先获取首页源码，解析左侧菜单
        print("\n获取首页数据，解析左侧菜单...")
        home_url = BASE_URL
        source = self.get_page_source(home_url, wait_for_element="div.menu-item")
        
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
            
            source = self.get_page_source(category_url, wait_for_element="div.item-box")
            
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
            
            # 装备部件选项卡解析 - 增强版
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
            
            if tabs_wrapper:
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
                
                if tab_items:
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

        return monster

    def parse_skills(self):
        """解析技能数据"""
        print("开始解析技能数据...")
        skills = []

        # 获取所有职业技能
        classes = ["amazon", "assassin", "barbarian", "druid", "necromancer", "paladin", "sorceress"]

        for class_name in classes:
            print(f"\n解析 {class_name} 职业技能...")
            skills_url = f"{BASE_URL}skills/{class_name}"
            source = self.get_page_source(skills_url)

            if not source:
                continue

            soup = BeautifulSoup(source, 'lxml')
            skill_containers = soup.find_all('div', class_='skill-container') or \
                             soup.find_all('li', class_='skill') or \
                             soup.find_all('[data-skill]')

            for container in tqdm(skill_containers, desc=f"解析{class_name}技能"):
                try:
                    skill = self.parse_single_skill(container, class_name)
                    if skill:
                        skills.append(skill)
                except Exception as e:
                    print(f"解析{class_name}技能失败: {e}")
                    continue

        print(f"共解析技能 {len(skills)} 个")
        return skills

    def parse_single_skill(self, container, class_name):
        """解析单个技能"""
        skill = {}

        # 技能名称
        name_elem = container.find('div', class_='skill-name') or \
                   container.find('span', class_='skill-name') or \
                   container.find('[data-name]')
        if name_elem:
            skill['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')

        # 技能树
        tree_elem = container.find('div', class_='skill-tree') or \
                   container.find('span', class_='skill-tree') or \
                   container.find('[data-tree]')
        if tree_elem:
            skill['tree'] = tree_elem.get_text(strip=True) or tree_elem.get('data-tree', '')

        # 技能等级
        level_elem = container.find('div', class_='skill-level') or \
                    container.find('span', class_='skill-level') or \
                    container.find('[data-level]')
        if level_elem:
            try:
                skill['level'] = int(level_elem.get_text(strip=True) or level_elem.get('data-level', 0))
            except:
                skill['level'] = 0

        # 需求技能
        req_skill_elem = container.find('div', class_='required-skill') or \
                       container.find('span', class_='required-skill') or \
                       container.find('[data-req-skill]')
        if req_skill_elem:
            skill['required_skill'] = req_skill_elem.get_text(strip=True) or req_skill_elem.get('data-req-skill', '')

        # 法力消耗
        mana_elem = container.find('div', class_='mana-cost') or \
                   container.find('span', class_='mana-cost') or \
                   container.find('[data-mana]')
        if mana_elem:
            try:
                skill['mana_cost'] = int(mana_elem.get_text(strip=True) or mana_elem.get('data-mana', 0))
            except:
                skill['mana_cost'] = 0

        # 冷却时间
        cd_elem = container.find('div', class_='cooldown') or \
                 container.find('span', class_='cooldown') or \
                 container.find('[data-cd]')
        if cd_elem:
            try:
                skill['cooldown'] = int(cd_elem.get_text(strip=True) or cd_elem.get('data-cd', 0))
            except:
                skill['cooldown'] = 0

        # 技能描述
        desc_elem = container.find('div', class_='skill-description') or \
                   container.find('span', class_='skill-description') or \
                   container.find('[data-desc]')
        if desc_elem:
            skill['description'] = desc_elem.get_text(strip=True) or desc_elem.get('data-desc', '')

        # 职业信息
        skill['class'] = CLASS_MAPPING.get(class_name, class_name)

        return skill

    def parse_runes(self):
        """解析符文数据"""
        print("开始解析符文数据...")
        runes = []

        runes_url = f"{BASE_URL}runes"
        source = self.get_page_source(runes_url)

        if not source:
            return runes

        soup = BeautifulSoup(source, 'lxml')
        rune_containers = soup.find_all('div', class_='rune-container') or \
                        soup.find_all('li', class_='rune') or \
                        soup.find_all('[data-rune]')

        for container in tqdm(rune_containers, desc="解析符文"):
            try:
                rune = self.parse_single_rune(container)
                if rune:
                    runes.append(rune)
            except Exception as e:
                print(f"解析符文失败: {e}")
                continue

        print(f"共解析符文 {len(runes)} 个")
        return runes

    def parse_single_rune(self, container):
        """解析单个符文"""
        rune = {}

        # 符文名称
        name_elem = container.find('div', class_='rune-name') or \
                   container.find('span', class_='rune-name') or \
                   container.find('[data-name]')
        if name_elem:
            rune['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')

        # 符文编号
        number_elem = container.find('div', class_='rune-number') or \
                     container.find('span', class_='rune-number') or \
                     container.find('[data-number]')
        if number_elem:
            try:
                rune['number'] = int(number_elem.get_text(strip=True) or number_elem.get('data-number', 0))
            except:
                rune['number'] = 0

        # 符文效果
        effect_elem = container.find('div', class_='rune-effect') or \
                     container.find('span', class_='rune-effect') or \
                     container.find('[data-effect]')
        if effect_elem:
            rune['effect'] = effect_elem.get_text(strip=True) or effect_elem.get('data-effect', '')

        # 符文掉落
        drop_elem = container.find('div', class_='rune-drop') or \
                   container.find('span', class_='rune-drop') or \
                   container.find('[data-drop]')
        if drop_elem:
            rune['drop'] = drop_elem.get_text(strip=True) or drop_elem.get('data-drop', '')

        return rune

    def parse_sets(self):
        """解析套装数据"""
        print("开始解析套装数据...")
        sets = []

        sets_url = f"{BASE_URL}sets"
        source = self.get_page_source(sets_url)

        if not source:
            return sets

        soup = BeautifulSoup(source, 'lxml')
        set_containers = soup.find_all('div', class_='set-container') or \
                        soup.find_all('li', class_='set') or \
                        soup.find_all('[data-set]')

        for container in tqdm(set_containers, desc="解析套装"):
            try:
                set_data = self.parse_single_set(container)
                if set_data:
                    sets.append(set_data)
            except Exception as e:
                print(f"解析套装失败: {e}")
                continue

        print(f"共解析套装 {len(sets)} 个")
        return sets

    def parse_single_set(self, container):
        """解析单个套装"""
        set_data = {}

        # 套装名称
        name_elem = container.find('div', class_='set-name') or \
                   container.find('span', class_='set-name') or \
                   container.find('[data-name]')
        if name_elem:
            set_data['name'] = name_elem.get_text(strip=True) or name_elem.get('data-name', '')

        # 套装部件
        parts = []
        part_containers = container.find_all('div', class_='set-part') or \
                         container.find_all('span', class_='set-part') or \
                         container.find_all('[data-part]')

        for part in part_containers:
            part_name = part.get_text(strip=True) or part.get('data-part', '')
            if part_name:
                parts.append(part_name)

        set_data['parts'] = parts

        # 套装属性
        properties = []
        prop_containers = container.find_all('div', class_='set-property') or \
                         container.find_all('span', class_='set-property') or \
                         container.find_all('div', class_='property')

        for prop in prop_containers:
            prop_text = prop.get_text(strip=True)
            if prop_text:
                properties.append(prop_text)

        set_data['properties'] = properties

        return set_data

    def save_to_json(self, data, filename):
        """保存数据到JSON文件"""
        try:
            filepath = os.path.join(OUTPUT_DIR, filename)
            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=4)
            print(f"数据已保存到 {filepath}")
            return filepath
        except Exception as e:
            print(f"保存JSON文件失败: {e}")
            return None

    def save_to_csv(self, data, filename):
        """保存数据到CSV文件"""
        try:
            filepath = os.path.join(OUTPUT_DIR, filename)
            
            # 如果数据为空，不创建文件
            if not data:
                print("数据为空，不保存CSV文件")
                return None
            
            # 从第一个元素获取字段名
            fields = list(data[0].keys())
            
            with open(filepath, 'w', newline='', encoding='utf-8') as f:
                writer = csv.DictWriter(f, fieldnames=fields)
                writer.writeheader()
                for item in data:
                    writer.writerow(item)
            
            print(f"数据已保存到 {filepath}")
            return filepath
        except Exception as e:
            print(f"保存CSV文件失败: {e}")
            return None

    def run(self):
        """运行爬虫"""
        print(f"开始运行暗黑2数据库爬虫...")
        print(f"目标网站: {BASE_URL}")
        print(f"开始时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print("=" * 60)

        # 初始化WebDriver
        try:
            self.setup_driver()
        except Exception as e:
            print(f"初始化WebDriver失败: {e}")
            return False

        try:
            for data_type, config in DATA_TYPES.items():
                print(f"\n{'='*60}")
                print(f"开始爬取 {config['name']}...")
                print(f"{'='*60}")

                # 调用对应的解析方法
                if data_type == "items":
                    data = self.parse_items()
                elif data_type == "monsters":
                    data = self.parse_monsters()
                elif data_type == "skills":
                    data = self.parse_skills()
                elif data_type == "runes":
                    data = self.parse_runes()
                elif data_type == "sets":
                    data = self.parse_sets()
                else:
                    print(f"未知的数据类型: {data_type}")
                    continue

                # 保存数据
                if data:
                    # 保存为JSON
                    json_path = self.save_to_json(data, config['filename'])
                    
                    # 保存为CSV
                    csv_path = self.save_to_csv(data, config['csv_filename'])
                    
                    # 存储到对象中
                    self.scraped_data[data_type] = data
                    
                    # 设置请求间隔
                    time.sleep(REQUEST_CONFIG['delay'])

        except Exception as e:
            print(f"爬虫运行失败: {e}")
            return False
        finally:
            # 关闭WebDriver
            self.close_driver()

        print("\n" + "=" * 60)
        print(f"爬虫运行完成!")
        print(f"结束时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"爬取数据类型: {list(self.scraped_data.keys())}")
        
        # 打印数据统计
        for data_type, data in self.scraped_data.items():
            config = DATA_TYPES.get(data_type, {})
            print(f"  {config.get('name', data_type)}: {len(data)} 条数据")
        
        print("=" * 60)
        return True


def main():
    """主函数"""
    scraper = Diablo2Scraper()
    success = scraper.run()
    
    if success:
        print("爬虫任务成功完成!")
    else:
        print("爬虫任务失败!")
        exit(1)


if __name__ == "__main__":
    main()
