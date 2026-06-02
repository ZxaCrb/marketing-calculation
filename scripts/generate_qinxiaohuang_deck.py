# -*- coding: utf-8 -*-
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_THEME_COLOR
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "reports" / "秦小皇项目汇报展示.pptx"
COVER_IMG = ROOT / "assets" / "presentation" / "qxh-cover-ai-data.png"
OPS_IMG = ROOT / "assets" / "presentation" / "qxh-sales-ops-transform.png"

W, H = Inches(13.333), Inches(7.5)

NAVY = RGBColor(13, 28, 46)
NAVY_2 = RGBColor(23, 43, 68)
BLUE = RGBColor(38, 112, 219)
BLUE_2 = RGBColor(86, 145, 232)
AMBER = RGBColor(235, 158, 54)
GREEN = RGBColor(45, 154, 102)
RED = RGBColor(204, 79, 73)
GRAY = RGBColor(91, 105, 122)
LIGHT = RGBColor(245, 248, 252)
WHITE = RGBColor(255, 255, 255)
BLACK = RGBColor(21, 28, 38)


def rgb(hex_value):
    hex_value = hex_value.lstrip("#")
    return RGBColor(int(hex_value[0:2], 16), int(hex_value[2:4], 16), int(hex_value[4:6], 16))


def set_text(tf, text, size=20, color=BLACK, bold=False, font="Microsoft YaHei"):
    tf.clear()
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    run = p.add_run()
    run.text = text
    run.font.name = font
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.bold = bold


def add_box(slide, x, y, w, h, fill=WHITE, line=None, radius=True, transparency=0):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, x, y, w, h)
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill
    shp.fill.transparency = transparency
    if line:
        shp.line.color.rgb = line
        shp.line.width = Pt(1)
    else:
        shp.line.fill.background()
    return shp


def add_text(slide, x, y, w, h, text, size=18, color=BLACK, bold=False, align=PP_ALIGN.LEFT):
    tx = slide.shapes.add_textbox(x, y, w, h)
    tf = tx.text_frame
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    tf.vertical_anchor = MSO_ANCHOR.TOP
    set_text(tf, text, size=size, color=color, bold=bold)
    tf.paragraphs[0].alignment = align
    return tx


def add_bullets(slide, x, y, w, h, items, size=18, color=BLACK, bullet_color=None, line_spacing=1.12):
    tx = slide.shapes.add_textbox(x, y, w, h)
    tf = tx.text_frame
    tf.clear()
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = item
        p.level = 0
        p.font.name = "Microsoft YaHei"
        p.font.size = Pt(size)
        p.font.color.rgb = color
        p.line_spacing = line_spacing
        p.space_after = Pt(8)
    return tx


def add_header(slide, section, title, subtitle=None, dark=False):
    color = WHITE if dark else NAVY
    sub_color = RGBColor(205, 216, 229) if dark else GRAY
    add_text(slide, Inches(0.62), Inches(0.35), Inches(2.3), Inches(0.26), section, 11, AMBER if dark else BLUE, True)
    add_text(slide, Inches(0.62), Inches(0.68), Inches(8.4), Inches(0.55), title, 26, color, True)
    if subtitle:
        add_text(slide, Inches(0.64), Inches(1.21), Inches(9.2), Inches(0.35), subtitle, 13, sub_color)


def add_footer(slide, page):
    add_text(slide, Inches(11.45), Inches(7.04), Inches(1.2), Inches(0.25), f"{page:02d}", 10, RGBColor(140, 151, 165), False, PP_ALIGN.RIGHT)
    line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.62), Inches(7.13), Inches(10.5), Inches(0.01))
    line.fill.solid()
    line.fill.fore_color.rgb = RGBColor(220, 226, 234)
    line.line.fill.background()


def blank_slide(prs, bg=LIGHT):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = bg
    return slide


def add_tag(slide, x, y, text, color=BLUE):
    shp = add_box(slide, x, y, Inches(1.38), Inches(0.34), fill=color, radius=True)
    tf = shp.text_frame
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    set_text(tf, text, 11, WHITE, True)
    tf.paragraphs[0].alignment = PP_ALIGN.CENTER
    return shp


def add_number_card(slide, x, y, w, h, number, title, body, color=BLUE):
    card = add_box(slide, x, y, w, h, fill=WHITE, line=RGBColor(225, 230, 238), radius=True)
    add_text(slide, x + Inches(0.22), y + Inches(0.2), Inches(0.55), Inches(0.45), number, 22, color, True)
    add_text(slide, x + Inches(0.85), y + Inches(0.22), w - Inches(1.05), Inches(0.34), title, 17, NAVY, True)
    add_text(slide, x + Inches(0.26), y + Inches(0.78), w - Inches(0.52), h - Inches(0.9), body, 13.2, GRAY)
    return card


def add_flow_arrow(slide, x1, y1, x2, y2, color=BLUE_2):
    line = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, x1, y1, x2, y2)
    line.line.color.rgb = color
    line.line.width = Pt(2)
    line.line.end_arrowhead = True
    return line


def add_step(slide, x, y, w, h, title, desc, color=BLUE):
    shp = add_box(slide, x, y, w, h, fill=WHITE, line=RGBColor(221, 228, 238), radius=True)
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, x, y, Inches(0.08), h)
    bar.fill.solid()
    bar.fill.fore_color.rgb = color
    bar.line.fill.background()
    add_text(slide, x + Inches(0.25), y + Inches(0.18), w - Inches(0.45), Inches(0.3), title, 15, NAVY, True)
    add_text(slide, x + Inches(0.25), y + Inches(0.58), w - Inches(0.45), h - Inches(0.68), desc, 12.5, GRAY)
    return shp


def create_deck():
    prs = Presentation()
    prs.slide_width = W
    prs.slide_height = H

    # 1 Cover
    slide = blank_slide(prs, NAVY)
    slide.shapes.add_picture(str(COVER_IMG), Inches(3.15), 0, width=W, height=H)
    add_box(slide, 0, 0, Inches(5.85), H, fill=rgb("#071527"), radius=False)
    accent = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(5.74), 0, Inches(0.06), H)
    accent.fill.solid()
    accent.fill.fore_color.rgb = AMBER
    accent.line.fill.background()
    add_text(slide, Inches(0.78), Inches(0.74), Inches(1.6), Inches(0.3), "AI数据处理助手", 12, AMBER, True)
    add_text(slide, Inches(0.76), Inches(1.36), Inches(6.6), Inches(1.4), "秦小皇项目\n汇报展示", 42, WHITE, True)
    add_text(slide, Inches(0.8), Inches(3.02), Inches(4.55), Inches(0.88), "陕西事业部销财、销管\n数据处理场景Demo阶段汇报", 17, RGBColor(220, 230, 242))
    add_text(slide, Inches(0.82), Inches(6.65), Inches(3.2), Inches(0.3), "2026年6月", 12, RGBColor(210, 220, 232))

    # 2 Context
    slide = blank_slide(prs)
    add_header(slide, "01 项目背景", "从一线自发探索，到AI团队协同落地", "项目不是AI团队原生立项，而是来自陕西事业部销财、销管同事的真实业务探索。")
    xs = [Inches(0.85), Inches(3.55), Inches(6.25), Inches(8.95)]
    items = [
        ("业务自发搭建", "销财、销管同事基于业务痛点，自行尝试用AI处理销售数据。", BLUE),
        ("参加AI大赛", "去年参赛队伍中没有AI团队成员，说明项目源自一线主动探索。", GREEN),
        ("遇到处理瓶颈", "FastGPT数据处理助手在大文件、复杂规则、准确率上遇到限制。", AMBER),
        ("寻求专业协助", "AI团队介入后，重点解决可落地、可控、可持续迭代的问题。", RED),
    ]
    for i, (title, body, color) in enumerate(items):
        add_step(slide, xs[i], Inches(2.05), Inches(2.15), Inches(2.25), title, body, color)
        if i < len(items) - 1:
            add_flow_arrow(slide, xs[i] + Inches(2.15), Inches(3.18), xs[i + 1] - Inches(0.18), Inches(3.18))
    add_box(slide, Inches(0.82), Inches(5.25), Inches(11.7), Inches(0.78), fill=rgb("#EAF2FF"), line=rgb("#C8DAF8"), radius=True)
    add_text(slide, Inches(1.12), Inches(5.46), Inches(11.1), Inches(0.3), "核心判断：秦小皇不是“为了用AI而用AI”，而是一线重复数据工作已经到了需要工具化、标准化的阶段。", 17, NAVY, True)
    add_footer(slide, 2)

    # 3 Current status
    slide = blank_slide(prs)
    add_header(slide, "02 现状痛点", "大量核心工作仍依赖人工Excel处理", "政策测算、业务问答、销售统计、终端核查，本质上都在消耗大量查表、算表、核表时间。")
    card_data = [
        ("慢", "响应效率慢", "需求需要人工排队处理，一线很难即时拿到结果。", BLUE),
        ("繁", "操作链路繁琐", "多表筛选、复制、匹配、公式计算反复出现。", AMBER),
        ("险", "准确率不稳定", "人为操作、口径理解、表格版本都会影响结果。", RED),
        ("散", "结果难以沉淀", "问题解决依赖个人经验，规则和结果难复用。", GREEN),
    ]
    for i, (num, title, body, color) in enumerate(card_data):
        x = Inches(0.78 + i * 3.05)
        add_number_card(slide, x, Inches(2.0), Inches(2.65), Inches(2.55), num, title, body, color)
    add_text(slide, Inches(0.9), Inches(5.3), Inches(11.6), Inches(0.55), "项目目标不是简单替代Excel，而是把重复、固定、数据齐全的工作变成可以被系统稳定执行的能力。", 22, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, 3)

    # 4 Sales finance
    slide = blank_slide(prs)
    add_header(slide, "03 销财场景", "政策测算：重复高频、流程固定，但人工负担重", "当前由业务提报需求，销财人员手工测算后反馈，响应与准确性都受人工过程影响。")
    add_step(slide, Inches(0.78), Inches(2.0), Inches(2.25), Inches(1.45), "业务提问", "一线提出政策测算、客户测算、数据查询诉求。", BLUE)
    add_flow_arrow(slide, Inches(3.03), Inches(2.72), Inches(3.55), Inches(2.72))
    add_step(slide, Inches(3.58), Inches(2.0), Inches(2.25), Inches(1.45), "销财接单", "理解口径、确认数据范围、判断适用政策。", AMBER)
    add_flow_arrow(slide, Inches(5.83), Inches(2.72), Inches(6.35), Inches(2.72))
    add_step(slide, Inches(6.38), Inches(2.0), Inches(2.25), Inches(1.45), "人工核算", "查表、筛选、匹配、套公式，反复校验。", RED)
    add_flow_arrow(slide, Inches(8.63), Inches(2.72), Inches(9.15), Inches(2.72))
    add_step(slide, Inches(9.18), Inches(2.0), Inches(2.25), Inches(1.45), "结果反馈", "返回测算结论，后续类似问题仍需重复处理。", GREEN)
    pain = [
        "即时性不足：业务想快，销财需要排队手算",
        "重复劳动多：类似问题反复出现，无法自动复用",
        "准确性受影响：口径、版本、公式、复制粘贴都可能出错",
        "高价值工作被挤压：销财精力被低价值测算占用",
    ]
    add_box(slide, Inches(0.95), Inches(4.35), Inches(11.2), Inches(1.35), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_bullets(slide, Inches(1.22), Inches(4.62), Inches(10.7), Inches(0.9), pain, size=15, color=NAVY)
    add_footer(slide, 4)

    # 5 Sales management
    slide = blank_slide(prs)
    add_header(slide, "04 销管场景", "异常门店排查：不是看一张表，而是多表联合判断", "异常规则多、数据源多、模型多，单靠人工查数很容易遗漏。")
    slide.shapes.add_picture(str(OPS_IMG), Inches(0.65), Inches(1.55), width=Inches(5.65), height=Inches(3.18))
    add_box(slide, Inches(6.65), Inches(1.62), Inches(5.85), Inches(3.1), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_text(slide, Inches(7.0), Inches(1.92), Inches(5.2), Inches(0.35), "销管排查的真实难点", 20, NAVY, True)
    add_bullets(slide, Inches(7.0), Inches(2.47), Inches(5.1), Inches(1.75), [
        "销售业绩、终端档案、运营数据要一起看",
        "异常模型多，规则可能达到上百种",
        "当前主要依靠人工发现，发现不了就容易沉没",
        "跑店缺少量化目标，容易变成形式化维护",
    ], size=14.5, color=GRAY)
    add_box(slide, Inches(0.9), Inches(5.25), Inches(11.4), Inches(0.72), fill=rgb("#FFF6E8"), line=rgb("#F2D2A3"), radius=True)
    add_text(slide, Inches(1.15), Inches(5.45), Inches(10.9), Inches(0.28), "销管目标：让系统先发现异常，再让业务人员带着明确任务去核查、整改。", 17, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, 5)

    # 6 Initial demand
    slide = blank_slide(prs)
    add_header(slide, "05 业务诉求", "最初的想法很直接：把Excel交给AI，让AI直接给结果", "这个诉求代表了一线真实期待，但直接落地会遇到几个硬限制。")
    restrictions = [
        ("文件太大", "日常Excel可能达到几百MB，内部AI应用很容易承载不了。", RED),
        ("理解不稳", "AI直接读杂乱表格，难以稳定识别字段、口径和计算规则。", AMBER),
        ("慢且贵", "大文件处理耗时长，单次成本高，不适合高频业务使用。", BLUE),
    ]
    for i, (title, body, color) in enumerate(restrictions):
        add_number_card(slide, Inches(1.0 + i * 3.85), Inches(2.2), Inches(3.15), Inches(2.5), str(i + 1), title, body, color)
    add_text(slide, Inches(1.1), Inches(5.42), Inches(11.1), Inches(0.55), "结论：AI不能直接替代整个Excel处理过程，必须把“理解问题”和“稳定计算”分开。", 22, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, 6)

    # 7 Solution iteration
    slide = blank_slide(prs)
    add_header(slide, "06 方案迭代", "三种方案逐步验证，最终选择当前Demo路径", "选择标准很清楚：能落地、成本可控、数据安全、结果稳定。")
    headers = ["方案", "做法", "主要问题", "结论"]
    col_x = [Inches(0.75), Inches(2.45), Inches(5.7), Inches(9.55)]
    col_w = [Inches(1.45), Inches(3.0), Inches(3.55), Inches(2.75)]
    y0 = Inches(1.72)
    row_h = Inches(1.08)
    for j, htxt in enumerate(headers):
        add_box(slide, col_x[j], y0, col_w[j], Inches(0.55), fill=NAVY, radius=False)
        add_text(slide, col_x[j] + Inches(0.08), y0 + Inches(0.15), col_w[j] - Inches(0.16), Inches(0.2), htxt, 12, WHITE, True, PP_ALIGN.CENTER)
    rows = [
        ("方案1", "AI直接处理Excel", "文件过大、准确率低、处理慢、成本高", "否决"),
        ("方案2", "对接数据中台接口", "开发联调成本高，敏感数据安全压力大", "搁置"),
        ("方案3", "数据入库 + AI理解 + 技能计算", "需要持续沉淀规则和测试样本", "当前Demo"),
    ]
    for i, row in enumerate(rows):
        y = y0 + Inches(0.58) + row_h * i
        fill = WHITE if i < 2 else rgb("#EAF7F1")
        for j, cell in enumerate(row):
            add_box(slide, col_x[j], y, col_w[j], row_h, fill=fill, line=rgb("#DDE7F3"), radius=False)
            color = GREEN if (i == 2 and j == 3) else NAVY if j == 0 else GRAY
            bold = j in (0, 3)
            add_text(slide, col_x[j] + Inches(0.12), y + Inches(0.22), col_w[j] - Inches(0.24), row_h - Inches(0.32), cell, 13, color, bold, PP_ALIGN.CENTER if j in (0, 3) else PP_ALIGN.LEFT)
    add_footer(slide, 7)

    # 8 Final architecture
    slide = blank_slide(prs)
    add_header(slide, "07 当前方案", "让AI负责理解问题，让程序负责稳定计算", "不是把大Excel直接丢给AI，而是先把数据标准化，再调用确定性的处理能力。")
    flow = [
        ("原始Excel", "业务表格统一收集", BLUE),
        ("数据入库", "清洗、规整、标准化存储", GREEN),
        ("AI理解提问", "识别意图、字段、口径", AMBER),
        ("调用Skill", "执行查询、计算、规则判断", RED),
        ("标准答案", "输出结果和必要说明", BLUE_2),
    ]
    for i, (title, desc, color) in enumerate(flow):
        x = Inches(0.6 + i * 2.52)
        add_step(slide, x, Inches(2.22), Inches(2.0), Inches(1.38), title, desc, color)
        if i < len(flow) - 1:
            add_flow_arrow(slide, x + Inches(2.0), Inches(2.9), x + Inches(2.42), Inches(2.9), BLUE_2)
    add_box(slide, Inches(0.95), Inches(4.75), Inches(11.45), Inches(0.85), fill=rgb("#EDF3FA"), line=rgb("#D7E3F2"), radius=True)
    add_text(slide, Inches(1.2), Inches(4.98), Inches(10.95), Inches(0.35), "这个方案的好处：交互像AI一样方便，计算像程序一样可控，后续规则还能持续沉淀。", 18, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, 8)

    # 9 Demo progress
    slide = blank_slide(prs)
    add_header(slide, "08 Demo进展", "销财测算助手已跑通主流程，进入测试反馈阶段", "当前重点从“能用”走向“算得准、解释清、可迭代”。")
    add_step(slide, Inches(0.9), Inches(1.85), Inches(3.3), Inches(1.55), "第一版FastGPT工作流", "验证业务能否用自然语言触发数据处理，但复杂表格和规则处理遇到瓶颈。", BLUE)
    add_flow_arrow(slide, Inches(4.2), Inches(2.62), Inches(4.75), Inches(2.62))
    add_step(slide, Inches(4.8), Inches(1.85), Inches(3.3), Inches(1.55), "深入业务后的AI Coding Demo", "把规则、数据查询、测算逻辑拆成可控模块，提升可维护性。", AMBER)
    add_flow_arrow(slide, Inches(8.1), Inches(2.62), Inches(8.65), Inches(2.62))
    add_step(slide, Inches(8.7), Inches(1.85), Inches(3.3), Inches(1.55), "综合测试与规则补齐", "主流程可跑通，特殊场景错漏通过反馈样本和规则优化修复。", GREEN)
    add_box(slide, Inches(0.95), Inches(4.35), Inches(11.35), Inches(1.22), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_text(slide, Inches(1.25), Inches(4.62), Inches(2.5), Inches(0.35), "当前状态", 18, NAVY, True)
    add_bullets(slide, Inches(3.0), Inches(4.53), Inches(8.8), Inches(0.7), [
        "流程已打通：提问、识别、查询、测算、输出",
        "问题已聚焦：少量特殊测算场景需要继续修正",
        "方向已明确：规则库和测试样本越完整，助手越稳定",
    ], size=13.8, color=GRAY)
    add_footer(slide, 9)

    # 10 Finance value
    slide = blank_slide(prs)
    add_header(slide, "09 价值测算", "销财模块：减少重复测算，释放人工时间", "以陕西销售中心266名一线及业务管理人员为测算样本。")
    add_box(slide, Inches(0.78), Inches(1.78), Inches(3.0), Inches(2.15), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_text(slide, Inches(1.0), Inches(2.02), Inches(2.55), Inches(0.45), "266人", 34, BLUE, True, PP_ALIGN.CENTER)
    add_text(slide, Inches(1.05), Inches(2.85), Inches(2.45), Inches(0.35), "一线及业务管理人员", 14, GRAY, False, PP_ALIGN.CENTER)
    add_box(slide, Inches(4.05), Inches(1.78), Inches(3.0), Inches(2.15), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_text(slide, Inches(4.28), Inches(2.02), Inches(2.55), Inches(0.45), "5次/天", 34, AMBER, True, PP_ALIGN.CENTER)
    add_text(slide, Inches(4.32), Inches(2.85), Inches(2.45), Inches(0.35), "人均测算/查询频次", 14, GRAY, False, PP_ALIGN.CENTER)
    add_box(slide, Inches(7.33), Inches(1.78), Inches(2.2), Inches(2.15), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_text(slide, Inches(7.55), Inches(2.02), Inches(1.75), Inches(0.45), "3分钟", 34, GREEN, True, PP_ALIGN.CENTER)
    add_text(slide, Inches(7.55), Inches(2.85), Inches(1.75), Inches(0.35), "单次节省", 14, GRAY, False, PP_ALIGN.CENTER)
    add_box(slide, Inches(9.85), Inches(1.78), Inches(2.65), Inches(2.15), fill=rgb("#FFF6E8"), line=rgb("#F2D2A3"), radius=True)
    add_text(slide, Inches(10.05), Inches(2.02), Inches(2.2), Inches(0.45), "26.9万元", 33, RED, True, PP_ALIGN.CENTER)
    add_text(slide, Inches(10.08), Inches(2.85), Inches(2.15), Inches(0.35), "预计全年节约人工成本", 14, GRAY, False, PP_ALIGN.CENTER)
    add_box(slide, Inches(1.0), Inches(4.75), Inches(11.1), Inches(0.72), fill=rgb("#EAF2FF"), line=rgb("#C8DAF8"), radius=True)
    add_text(slide, Inches(1.25), Inches(4.95), Inches(10.6), Inches(0.3), "更重要的是，把销财人员从低价值重复核算中释放出来，转向政策研判和业务优化。", 17, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, 10)

    # 11 Sales management value
    slide = blank_slide(prs)
    add_header(slide, "10 价值展望", "销管模块：从无差别跑店，转向异常驱动的精准管控", "让系统先筛查，让人员带着明确目标去现场核查。")
    add_box(slide, Inches(0.85), Inches(1.8), Inches(5.1), Inches(3.7), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_tag(slide, Inches(1.15), Inches(2.1), "当前模式", RED)
    add_bullets(slide, Inches(1.18), Inches(2.75), Inches(4.35), Inches(1.85), [
        "所有合作终端定期维护，工作刚性强",
        "多数拜访缺少明确核查目标",
        "异常问题依赖人工查数和经验发现",
        "一线精力被存量维护大量占用",
    ], size=15, color=GRAY)
    add_box(slide, Inches(7.25), Inches(1.8), Inches(5.1), Inches(3.7), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
    add_tag(slide, Inches(7.55), Inches(2.1), "目标模式", GREEN)
    add_bullets(slide, Inches(7.58), Inches(2.75), Inches(4.35), Inches(1.85), [
        "系统自动扫描多表数据",
        "按规则识别异常终端",
        "自动生成带目标的拜访任务",
        "稳定门店降低频次，释放人力拓新",
    ], size=15, color=GRAY)
    add_flow_arrow(slide, Inches(6.08), Inches(3.65), Inches(7.05), Inches(3.65), AMBER)
    add_text(slide, Inches(5.82), Inches(3.1), Inches(1.48), Inches(0.38), "升级", 22, AMBER, True, PP_ALIGN.CENTER)
    add_footer(slide, 11)

    # 12 Roadmap
    slide = blank_slide(prs)
    add_header(slide, "11 推进计划", "下一步重点：补规则、提准确率、做试点、沉淀标准能力", "以业务反馈闭环推动Demo从验证走向可推广。")
    roadmap = [
        ("1", "测试反馈闭环", "收集销财测算错误样本，区分规则缺失、数据问题、理解问题。", BLUE),
        ("2", "规则库补齐", "把高频测算逻辑、异常判断口径沉淀成可维护的处理Skill。", AMBER),
        ("3", "试点运行", "选择固定业务范围试运行，记录使用频次、准确率、节省时间。", GREEN),
        ("4", "扩展销管", "围绕异常门店筛查建立第一批规则模型和任务生成机制。", RED),
    ]
    for i, (n, title, body, color) in enumerate(roadmap):
        y = Inches(1.72 + i * 1.22)
        add_box(slide, Inches(0.95), y, Inches(11.35), Inches(0.86), fill=WHITE, line=rgb("#DDE7F3"), radius=True)
        circ = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(1.18), y + Inches(0.18), Inches(0.48), Inches(0.48))
        circ.fill.solid()
        circ.fill.fore_color.rgb = color
        circ.line.fill.background()
        set_text(circ.text_frame, n, 15, WHITE, True)
        circ.text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
        add_text(slide, Inches(1.9), y + Inches(0.17), Inches(2.25), Inches(0.32), title, 17, NAVY, True)
        add_text(slide, Inches(4.15), y + Inches(0.19), Inches(7.75), Inches(0.32), body, 14, GRAY)
    add_footer(slide, 12)

    # 13 Closing
    slide = blank_slide(prs, NAVY)
    add_box(slide, 0, 0, W, H, fill=NAVY, radius=False)
    add_text(slide, Inches(0.85), Inches(0.8), Inches(11.6), Inches(0.65), "汇报结论", 34, WHITE, True, PP_ALIGN.CENTER)
    conclusions = [
        ("来自一线", "项目源于销财、销管真实重复工作，不是概念验证。", BLUE_2),
        ("路径务实", "AI负责理解，程序负责计算，兼顾易用性和稳定性。", AMBER),
        ("价值清晰", "销财先降本提效，销管进一步释放人力和提升终端管控。", GREEN),
    ]
    for i, (title, body, color) in enumerate(conclusions):
        x = Inches(1.15 + i * 3.8)
        add_box(slide, x, Inches(2.35), Inches(3.05), Inches(2.35), fill=rgb("#172B44"), line=rgb("#294562"), radius=True)
        add_text(slide, x + Inches(0.25), Inches(2.78), Inches(2.55), Inches(0.35), title, 22, color, True, PP_ALIGN.CENTER)
        add_text(slide, x + Inches(0.3), Inches(3.45), Inches(2.45), Inches(0.7), body, 14.5, RGBColor(220, 230, 242), False, PP_ALIGN.CENTER)
    add_text(slide, Inches(1.35), Inches(6.18), Inches(10.6), Inches(0.45), "下一步：以销财Demo测试反馈为抓手，逐步沉淀可复用的数据处理能力。", 20, WHITE, True, PP_ALIGN.CENTER)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    return OUT


if __name__ == "__main__":
    out = create_deck()
    print(out)
