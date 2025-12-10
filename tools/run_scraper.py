#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
运行暗黑2数据爬虫
"""

import sys
import os
from datetime import datetime

# 添加当前目录到Python路径
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from scraper import Diablo2Scraper

def main():
    print(f"开始时间: {datetime.now()}")

    # 创建爬虫实例
    scraper = Diablo2Scraper()

    # 运行爬虫
    scraper.run()

    print(f"结束时间: {datetime.now()}")

if __name__ == "__main__":
    main()