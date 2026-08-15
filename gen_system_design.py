"""Generate the System Design Document for Blind Travel Assist Platform."""
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.section import WD_ORIENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml
import os

doc = Document()

# ── Page Setup ──
for section in doc.sections:
    section.orientation = WD_ORIENT.PORTRAIT
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.54)
    section.bottom_margin = Cm(2.54)
    section.left_margin = Cm(3.18)
    section.right_margin = Cm(3.18)

# ── Styles ──
style = doc.styles['Normal']
style.font.name = '宋体'
style.font.size = Pt(12)
style.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
style.paragraph_format.line_spacing = 1.5
style.paragraph_format.space_after = Pt(6)

def add_heading_styled(text, level=1):
    """Add a styled heading."""
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.name = '黑体'
        run.element.rPr.rFonts.set(qn('w:eastAsia'), '黑体')
        if level == 1:
            run.font.size = Pt(16)
        elif level == 2:
            run.font.size = Pt(14)
        elif level == 3:
            run.font.size = Pt(13)
    return h

def add_para(text, bold=False, indent=False):
    """Add a normal paragraph."""
    p = doc.add_paragraph()
    if indent:
        p.paragraph_format.first_line_indent = Cm(0.74)
    run = p.add_run(text)
    run.font.name = '宋体'
    run.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
    run.font.size = Pt(12)
    run.bold = bold
    return p

def add_table(headers, rows, col_widths=None):
    """Add a formatted table."""
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Header row
    for j, h in enumerate(headers):
        cell = table.rows[0].cells[j]
        cell.text = ''
        run = cell.paragraphs[0].add_run(h)
        run.bold = True
        run.font.name = '宋体'
        run.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
        run.font.size = Pt(10)
        cell.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="4472C4" w:val="clear"/>')
        cell._tc.get_or_add_tcPr().append(shading)
        run.font.color.rgb = RGBColor(255, 255, 255)

    # Data rows
    for r, row in enumerate(rows):
        for j, val in enumerate(row):
            if j < len(headers):
                cell = table.rows[r + 1].cells[j]
                cell.text = ''
                run = cell.paragraphs[0].add_run(str(val))
                run.font.name = '宋体'
                run.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
                run.font.size = Pt(10)

    if col_widths:
        for j, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[j].width = Cm(w)

    doc.add_paragraph()
    return table

def add_code_block(code_text):
    """Add a code-style block."""
    for line in code_text.strip().split('\n'):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.2
        run = p.add_run(line)
        run.font.name = 'Consolas'
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(51, 51, 51)

# =============================================================================
# COVER PAGE
# =============================================================================
doc.add_paragraph()
doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run('盲人出行协助平台')
run.bold = True
run.font.size = Pt(26)
run.font.name = '黑体'
run.element.rPr.rFonts.set(qn('w:eastAsia'), '黑体')

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = p.add_run('系统设计文档')
run.bold = True
run.font.size = Pt(22)
run.font.name = '黑体'
run.element.rPr.rFonts.set(qn('w:eastAsia'), '黑体')

doc.add_paragraph()
doc.add_paragraph()

for label, value in [('版本', 'v1.0'), ('日期', '2026-07-31'), ('状态', '草案')]:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(f'{label}：{value}')
    run.font.size = Pt(14)

doc.add_page_break()

# =============================================================================
# CHAPTER 1: SYSTEM ARCHITECTURE
# =============================================================================
add_heading_styled('一、系统架构设计', level=1)

add_heading_styled('1.1 总体架构', level=2)

add_para('系统采用前后端分离的微服务架构，包含四端（盲人端、志愿者端、管理端、亲友端）和统一后端服务，'
         '通过 REST API 和 WebSocket 进行通信。外部依赖高德地图、滴滴出行、Claude API 等服务。', indent=True)

add_heading_styled('1.1.1 系统分层架构图', level=3)

# Architecture as ASCII text
arch_text = """
┌─────────────────────────────────────────────────────────────────────┐
│                         客户端层 (Client Layer)                       │
├──────────┬──────────┬──────────┬──────────┬──────────────────────────┤
│ 盲人端    │ 志愿者端  │ 管理端    │ 亲友端    │  场所工作人员（短信/大字卡片） │
│ iOS+And  │ iOS+And  │ React/   │ 盲人端内  │  零系统对接               │
│          │          │ Vue Web  │ 亲友模式   │                          │
└────┬─────┴────┬─────┴────┬─────┴────┬─────┴───────────┬──────────────┘
     │          │          │          │                 │
     └──────────┴──────────┴──────────┴────────┬────────┘
                                               │
     ┌─────────────────────────────────────────┴─────────────────────┐
     │                    网关层 (Gateway Layer)                      │
     │              Nginx 反向代理 + SSL + 负载均衡                    │
     └─────────────────────────────────────────────────────────────────┘
                                               │
     ┌─────────────────────────────────────────┴─────────────────────┐
     │                    服务层 (Service Layer)                      │
     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐     │
     │  │ 用户服务  │ │ 出行服务  │ │ 志愿者   │ │ 通知服务      │     │
     │  │          │ │          │ │ 匹配服务  │ │ (推送+短信)   │     │
     │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘     │
     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐     │
     │  │ 导航服务  │ │ 安全服务  │ │ Agent   │ │ 数据统计      │     │
     │  │ (高德)    │ │ (SOS+录音)│ │ 服务     │ │ 服务          │     │
     │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘     │
     └─────────────────────────────────────────────────────────────────┘
                                               │
     ┌─────────────────────────────────────────┴─────────────────────┐
     │                    数据层 (Data Layer)                         │
     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐     │
     │  │PostgreSQL│ │  Redis   │ │   OSS    │ │ WebSocket     │     │
     │  │ 主数据库  │ │  缓存     │ │ 文件存储  │ │  连接管理      │     │
     │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘     │
     └─────────────────────────────────────────────────────────────────┘
                                               │
     ┌─────────────────────────────────────────┴─────────────────────┐
     │                  外部服务层 (External Layer)                   │
     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐     │
     │  │ 高德地图  │ │ 滴滴出行  │ │Claude API │ │  极光推送     │     │
     │  │ 步行/公交 │ │ 打车对接  │ │ Agent大脑 │ │  消息推送     │     │
     │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘     │
     │  ┌──────────┐ ┌──────────┐                                    │
     │  │ 阿里云短信 │ │ BLE信标  │                                    │
     │  │ 通知触达  │ │ 到达确认  │                                    │
     │  └──────────┘ └──────────┘                                    │
     └─────────────────────────────────────────────────────────────────┘
"""

add_code_block(arch_text)

add_heading_styled('1.2 技术选型', level=2)

add_table(
    ['层级', '技术', '版本/选型', '说明'],
    [
        ['盲人端App', 'iOS', 'Swift + SwiftUI', 'VoiceOver 深度整合，TTS + ASR 语音驱动'],
        ['盲人端App', 'Android', 'Kotlin + Jetpack Compose', 'TalkBack 无障碍，讯飞 TTS 引擎'],
        ['志愿者端App', '同盲人端', '同盲人端', '代码复用，差异化 UI 和功能模块'],
        ['管理端Web', 'React', 'React 18 + Ant Design 5', '组件化 + ECharts 图表'],
        ['后端框架', 'Spring Boot', '3.x + JDK 18+', 'Java 生态成熟，团队熟悉'],
        ['ORM', 'MyBatis-Plus', '3.5+', '简化 CRUD，分页插件'],
        ['主数据库', 'PostgreSQL', '15+', '支持 PostGIS 地理扩展，适合 LBS 场景'],
        ['缓存', 'Redis', '7.x', '路线缓存、会话管理、实时位置临时存储'],
        ['消息推送', '极光推送', '—', '支持 Android/iOS 双平台'],
        ['短信服务', '阿里云短信', '—', '通知司机/站务员/商户'],
        ['文件存储', '阿里云 OSS', '—', '轨迹数据、录音文件存储'],
        ['地图服务', '高德地图', 'Web API + SDK', '步行导航、公交实时、POI 搜索'],
        ['打车服务', '滴滴出行', '开放 API', '打车下单、司机位置、行程状态'],
        ['AI Agent', 'Claude API', '—', '语音出行管家、异常处理、安全监控'],
        ['实时通信', 'WebSocket', '—', '位置实时上报与亲友追踪'],
        ['BLE 信标', '低功耗蓝牙', 'iBeacon 协议', '合作场所门口到达确认（Phase 3）'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.0]
)

add_heading_styled('1.3 部署架构', level=2)

add_para('系统部署于云服务器，采用 Docker Compose 容器化部署方案：', indent=True)

deploy_text = """
┌─────────────────────────────────────────┐
│              阿里云 ECS                   │
│  ┌─────────────────────────────────┐    │
│  │         Nginx (80/443)           │    │
│  └──────────────┬──────────────────┘    │
│                 │                        │
│  ┌──────────────┴──────────────────┐    │
│  │     Spring Boot (8080)          │    │
│  └──────────────┬──────────────────┘    │
│                 │                        │
│  ┌──────────────┴──────────────────┐    │
│  │  PostgreSQL  │  Redis  │  OSS   │    │
│  └──────────────┴─────────┴────────┘    │
└─────────────────────────────────────────┘
"""
add_code_block(deploy_text)

doc.add_page_break()

# =============================================================================
# CHAPTER 2: FUNCTIONAL MODULE DESIGN
# =============================================================================
add_heading_styled('二、功能模块设计', level=1)

add_heading_styled('2.1 盲人端 App', level=2)

add_table(
    ['模块', '功能', '交互方式', '优先级'],
    [
        ['语音交互引擎', '全程语音输入（ASR）、TTS 语音朗读反馈、兼容 VoiceOver/TalkBack 手势', '语音对话为主，手势为辅', 'P0'],
        ['出行请求', '语音描述目的地+目的（办事/休闲/通勤）、系统推荐出行方案、盲人确认或修改', '多轮语音对话', 'P0'],
        ['Agent 管家', '理解意图、主动提问（"您去银行是办卡还是取钱？"）、多方案推荐、全程状态播报', '语音 + 简洁卡片', 'P0'],
        ['步行导航', 'GPS 指路、方向语音提示、到站前振动提醒、偏离路线预警', '语音 + 振动', 'P0'],
        ['找车辅助', '显示滴滴车辆方位+距离+尾号、语音播报"您的车在左前方15米"、通知司机摇窗示意', '语音 + 大字卡片', 'P0'],
        ['出行卡片', '自动生成大字求助内容（可截图给司机/站务员看）、语音播报版、多语言', '大字+语音', 'P0'],
        ['SOS 求助', '音量键 5 次连按触发、一键广播求助到亲友+平台+附近志愿者', '物理按键+语音确认', 'P0'],
        ['出行记录', '历史出行列表、常用路线收藏、常用目的地快捷发起', '语音+列表', 'P1'],
    ],
    col_widths=[2.5, 6.0, 3.0, 1.0]
)

add_heading_styled('2.2 志愿者端 App', level=2)

add_table(
    ['模块', '功能', '关键机制', '优先级'],
    [
        ['注册认证', '手机号注册、实名认证（身份证OCR+人脸识别）、无犯罪记录声明', '三重验证保障安全', 'P0'],
        ['场所绑定', '设置常驻场所（如"人民医院""工商银行XX支行"）、场所经验等级累积', '固定志愿者池', 'P0'],
        ['任务大厅', '按场所分类的待接任务列表、任务详情（目的地/办事类型/时间/盲人备注）', '按距离+场所匹配', 'P0'],
        ['接单导航', '接单后高德导航到约定地点、显示盲人实时位置、预计到达时间', '地图+实时位置', 'P0'],
        ['办事清单', '系统生成标准流程清单（医院：挂号→科室→检查→取药）、逐项打勾确认', '标准化服务流程', 'P0'],
        ['安全存证', '全程 GPS 轨迹记录、环境音频录制、关键节点拍照留证', '事后追溯+责任界定', 'P0'],
        ['交接确认', '与司机/站务员完成"已接到盲人"的App确认、双方扫码或NFC确认', '责任链条清晰', 'P1'],
        ['评价体系', '互评机制、信用分计算、场所经验等级徽章', '激励+约束', 'P1'],
    ],
    col_widths=[2.5, 6.0, 3.0, 1.0]
)

add_heading_styled('2.3 亲友端（盲人端内'亲友模式'）', level=2)

add_table(
    ['模块', '功能', '触发条件', '优先级'],
    [
        ['出行通知', '推送通知：盲人何时出发、去哪、怎么去、谁在帮', '盲人发起出行请求时', 'P0'],
        ['实时追踪', '地图实时显示盲人 GPS 位置 + 当前所处段（出发/路程/到达/办事）', '出行进行中', 'P0'],
        ['异常警报', '偏离路线、超时未到达、SOS 触发时立即推送', '异常事件触发', 'P0'],
        ['完成确认', '办事完成推送"已安全办完"，可查看本次出行小结', '出行结束时', 'P1'],
    ],
    col_widths=[2.5, 6.0, 3.0, 1.0]
)

add_heading_styled('2.4 场所工作人员通知系统', level=2)

add_table(
    ['通知对象', '通知内容', '通知方式', '时机'],
    [
        ['公交司机', '"下一站 XX 站有一位视障乘客上车，请到站提醒，谢谢"', '短信 + 大字卡片（手机屏展示）', '盲人上车前 2 站'],
        ['地铁站务员', '"乘客 XXX，预计 XX:XX 到达 XX 站，需要接应进站/出站，衣着特征：XX"', '短信/推送', '盲人出发时'],
        ['目的地志愿者', '"XXX 预计 XX:XX 到达 XX，办事类型：XX，请在门口接应"', 'App 推送 + 短信兜底', '盲人出发时'],
        ['银行/医院前台', '"一位视障客户将于 XX:XX 来办理 XX 业务，请协助引导"', '短信/电话', '盲人出发时（可选）'],
    ],
    col_widths=[2.0, 4.5, 3.5, 3.0]
)

add_heading_styled('2.5 管理端 Web', level=2)

add_table(
    ['一级模块', '子功能', '说明', '优先级'],
    [
        ['数据总览', '今日出行量、活跃志愿者数、办事完成率、SOS次数、各场所任务分布热力图', '首页 Dashboard，一目了然', 'P0'],
        ['用户管理', '盲人用户审核列表、志愿者审核（实名+人脸+背景核查）、账号冻结/解封、用户详情', '双向准入审核', 'P0'],
        ['任务监控', '实时任务列表（进行中/已完成/已取消/异常）、任务详情（四段状态+轨迹+录音+日志）、手动干预', '运营视角全链路监控', 'P0'],
        ['安全中心', 'SOS 告警列表（分级：紧急/重要/一般）、异常事件处理工作流、投诉举报处理、全程录音回听、轨迹回放', '安全保障最后一道防线', 'P0'],
        ['场所管理', '添加/编辑目标场所（名称/类型/地址/坐标）、场所志愿者池配置、BLE信标绑定与状态监控', '场所体系运营', 'P1'],
        ['志愿者体系', '志愿者资质审核流程、场所绑定审批、信用分管理、培训记录、活跃度统计、勋章/等级管理', '志愿者全生命周期', 'P1'],
        ['通知模板', '短信/推送模板 CRUD（给司机/站务员/商户的内容可配置变量）、发送记录', '内容运营灵活性', 'P1'],
        ['数据报表', '周/月出行报告、志愿者活跃度趋势、场所使用率排名、盲人满意度趋势、导出 Excel/PDF', '数据分析与汇报', 'P2'],
        ['系统配置', 'Agent 参数调优（温度/上下文长度）、匹配算法权重（距离/信用/经验）、费用预算监控、API Key 管理', '系统可调优', 'P2'],
        ['操作日志', '管理员操作审计日志、敏感操作二次确认', '内部安全审计', 'P2'],
    ],
    col_widths=[2.0, 5.0, 4.5, 1.0]
)

doc.add_page_break()

# =============================================================================
# CHAPTER 3: DATABASE DESIGN
# =============================================================================
add_heading_styled('三、数据库设计', level=1)

add_heading_styled('3.1 ER 图（核心实体关系）', level=2)

er_text = """
┌──────────┐       ┌──────────────┐       ┌──────────────┐
│ 盲人用户  │1───N│    出行任务    │N───1│   志愿者      │
│ (users)  │       │   (trips)    │       │ (volunteers) │
└────┬─────┘       └──────┬───────┘       └──────┬───────┘
     │                    │                      │
     │1                   │N                     │N
     │                    │                      │
     └───┬────────────────┴──────────────────────┘
         │
         │N
   ┌─────┴─────┐       ┌──────────────┐       ┌──────────────┐
   │  出行段    │       │    场所       │       │  亲友绑定     │
   │(segments) │N───1│  (places)    │       │(family_binds)│
   └─────┬─────┘       └──────┬───────┘       └──────────────┘
         │                    │
         │                    │N
   ┌─────┴─────┐       ┌─────┴─────────┐
   │ 轨迹点     │       │ 志愿者场所绑定  │
   │(track_pts)│       │(vol_place_bind)│
   └───────────┘       └───────────────┘

   ┌──────────┐       ┌──────────────┐       ┌──────────────┐
   │  SOS事件  │       │  录音文件     │       │  评价记录     │
   │(sos_logs)│       │(recordings)  │       │  (reviews)   │
   └────┬─────┘       └──────┬───────┘       └──────┬───────┘
        │N                   │N                      │
        │                    │                      │
   ┌────┴────┐         ┌────┴────┐            ┌────┴────┐
   │ 出行任务 │         │ 出行任务  │            │ 出行任务  │
   └─────────┘         └─────────┘            └─────────┘
"""
add_code_block(er_text)

add_heading_styled('3.2 核心表结构设计', level=2)

add_heading_styled('3.2.1 盲人用户表 (users)', level=3)
add_table(
    ['字段名', '类型', '约束', '说明'],
    [
        ['id', 'BIGSERIAL', 'PK', '主键'],
        ['phone', 'VARCHAR(20)', 'UNIQUE, NOT NULL', '手机号（登录凭证）'],
        ['real_name', 'VARCHAR(50)', 'NOT NULL', '真实姓名'],
        ['id_card', 'VARCHAR(18)', 'UNIQUE', '身份证号（可选，用于残联接口验证）'],
        ['disability_type', 'VARCHAR(20)', "DEFAULT 'white_cane'", '出行方式：white_cane/wheelchair/guide_dog'],
        ['emergency_contact', 'VARCHAR(20)', 'NOT NULL', '紧急联系人电话'],
        ['voice_sample_url', 'VARCHAR(500)', '', '声纹样本（用于语音身份确认）'],
        ['home_address', 'VARCHAR(500)', '', '家庭地址'],
        ['home_lat', 'DECIMAL(10,7)', '', '家庭纬度'],
        ['home_lng', 'DECIMAL(10,7)', '', '家庭经度'],
        ['frequent_places', 'JSONB', '', '常用目的地 [{name, lat, lng, type}]'],
        ['preferences', 'JSONB', '', '偏好设置 {prefer_transit, avoid_stairs, ...}'],
        ['status', 'VARCHAR(20)', "DEFAULT 'active'", 'active/frozen/disabled'],
        ['created_at', 'TIMESTAMP', 'DEFAULT NOW()', '注册时间'],
        ['updated_at', 'TIMESTAMP', '', '更新时间'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.5]
)

add_heading_styled('3.2.2 志愿者表 (volunteers)', level=3)
add_table(
    ['字段名', '类型', '约束', '说明'],
    [
        ['id', 'BIGSERIAL', 'PK', '主键'],
        ['phone', 'VARCHAR(20)', 'UNIQUE, NOT NULL', '手机号'],
        ['real_name', 'VARCHAR(50)', 'NOT NULL', '真实姓名'],
        ['id_card', 'VARCHAR(18)', 'UNIQUE, NOT NULL', '身份证号（必填，用于背景核查）'],
        ['face_verified', 'BOOLEAN', 'DEFAULT FALSE', '人脸识别是否通过'],
        ['background_check', 'VARCHAR(20)', "DEFAULT 'pending'", '背景核查状态：pending/passed/rejected'],
        ['credit_score', 'INT', 'DEFAULT 100', '信用分（满分 100）'],
        ['total_tasks', 'INT', 'DEFAULT 0', '累计完成任务数'],
        ['avg_rating', 'DECIMAL(2,1)', 'DEFAULT 5.0', '平均评分'],
        ['status', 'VARCHAR(20)', "DEFAULT 'pending'", 'pending/active/frozen'],
        ['created_at', 'TIMESTAMP', 'DEFAULT NOW()', '注册时间'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.5]
)

add_heading_styled('3.2.3 场所表 (places)', level=3)
add_table(
    ['字段名', '类型', '约束', '说明'],
    [
        ['id', 'BIGSERIAL', 'PK', '主键'],
        ['name', 'VARCHAR(200)', 'NOT NULL', '场所名称（如"北京人民医院"）'],
        ['category', 'VARCHAR(30)', 'NOT NULL', '类别：hospital/bank/pharmacy/civil_affairs/supermarket/...'],
        ['address', 'VARCHAR(500)', '', '详细地址'],
        ['lat', 'DECIMAL(10,7)', 'NOT NULL', '纬度'],
        ['lng', 'DECIMAL(10,7)', 'NOT NULL', '经度'],
        ['poi_id', 'VARCHAR(100)', '', '高德 POI ID'],
        ['entrance_desc', 'VARCHAR(500)', '', '入口描述（给盲人语音播报用）'],
        ['guide_dog_friendly', 'BOOLEAN', 'DEFAULT FALSE', '导盲犬友好'],
        ['wheelchair_accessible', 'BOOLEAN', 'DEFAULT FALSE', '无障碍通道'],
        ['ble_beacon_uuid', 'VARCHAR(100)', '', 'BLE 信标 UUID'],
        ['contact_phone', 'VARCHAR(20)', '', '场所联系电话'],
        ['status', 'VARCHAR(20)', "DEFAULT 'active'", 'active/inactive'],
        ['created_at', 'TIMESTAMP', 'DEFAULT NOW()', '创建时间'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.5]
)

add_heading_styled('3.2.4 出行任务表 (trips) —— 核心表', level=3)
add_table(
    ['字段名', '类型', '约束', '说明'],
    [
        ['id', 'BIGSERIAL', 'PK', '主键'],
        ['user_id', 'BIGINT', 'FK → users.id', '盲人用户'],
        ['volunteer_id', 'BIGINT', 'FK → volunteers.id, nullable', '接单志愿者（出发前可为空）'],
        ['place_id', 'BIGINT', 'FK → places.id', '目的地场所'],
        ['purpose', 'VARCHAR(200)', 'NOT NULL', '办事目的（语音转文字结果）'],
        ['purpose_category', 'VARCHAR(30)', '', '办事类别：medical/banking/shopping/...'],
        ['transport_mode', 'VARCHAR(20)', 'NOT NULL', '出行方式：taxi/bus/subway/walk'],
        ['status', 'VARCHAR(20)', "DEFAULT 'created'", 'created/matched/in_progress/completed/cancelled/abnormal'],
        ['current_segment', 'SMALLINT', 'DEFAULT 1', '当前段：1出发/2路程/3到达/4办事'],
        ['scheduled_at', 'TIMESTAMP', '', '计划出发时间'],
        ['started_at', 'TIMESTAMP', '', '实际出发时间'],
        ['arrived_at', 'TIMESTAMP', '', '到达目的地时间'],
        ['completed_at', 'TIMESTAMP', '', '办事完成时间'],
        ['cancel_reason', 'VARCHAR(500)', '', '取消原因'],
        ['agent_conversation', 'JSONB', '', 'Agent 管家对话记录'],
        ['created_at', 'TIMESTAMP', 'DEFAULT NOW()', '创建时间'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.5]
)

add_heading_styled('3.2.5 出行段表 (trip_segments)', level=3)
add_table(
    ['字段名', '类型', '约束', '说明'],
    [
        ['id', 'BIGSERIAL', 'PK', '主键'],
        ['trip_id', 'BIGINT', 'FK → trips.id', '所属出行任务'],
        ['segment_no', 'SMALLINT', 'NOT NULL', '段号：1出发/2路程/3到达/4办事'],
        ['helper_type', 'VARCHAR(30)', '', '协助者类型：app/worker/volunteer/driver'],
        ['helper_id', 'BIGINT', '', '协助者 ID（志愿者或工作人员）'],
        ['status', 'VARCHAR(20)', "DEFAULT 'pending'", 'pending/in_progress/completed/skipped'],
        ['route_data', 'JSONB', '', '高德路线规划数据'],
        ['started_at', 'TIMESTAMP', '', '段开始时间'],
        ['completed_at', 'TIMESTAMP', '', '段完成时间'],
    ],
    col_widths=[2.5, 2.5, 3.0, 5.5]
)

add_heading_styled('3.2.6 其他关键表一览', level=3)
add_table(
    ['表名', '用途', '核心字段'],
    [
        ['track_points', 'GPS 轨迹点记录', 'trip_id, lat, lng, speed, accuracy, recorded_at'],
        ['recordings', '出行音频录制', 'trip_id, segment_no, file_url, duration, started_at'],
        ['sos_events', 'SOS 告警记录', 'trip_id, user_id, lat, lng, level, status, resolved_at'],
        ['reviews', '双向评价', 'trip_id, reviewer_id, target_id, score, comment'],
        ['family_bindings', '亲友绑定关系', 'user_id, family_user_id, relationship, notify_enabled'],
        ['volunteer_place_bindings', '志愿者场所绑定', 'volunteer_id, place_id, experience_level, verified_at'],
        ['notification_logs', '通知发送记录', 'trip_id, target_type, channel(sms/push), content, sent_at'],
        ['notification_templates', '通知模板', 'scene, channel, template_content, variables'],
        ['operation_logs', '管理员操作审计', 'admin_id, action, target_type, target_id, detail, ip_address'],
    ],
    col_widths=[3.5, 3.0, 7.0]
)

add_heading_styled('3.3 数据库设计说明', level=2)

add_para('（1）PostGIS 地理扩展。track_points 表使用 PostGIS geometry 类型存储轨迹点，便于空间查询（如"查找距离盲人最近且在线且绑定该场所的志愿者"）。', indent=True)
add_para('（2）JSONB 灵活字段。agent_conversation、route_data、preferences 等字段使用 JSONB 类型，兼顾结构化和灵活性，避免频繁建表。', indent=True)
add_para('（3）读写分离。GPS 轨迹上报（高频写入）与轨迹回放查询（低频读取）走不同数据源，Redis 缓冲实时位置（每 3 秒写入一次），定期批量刷入 PostgreSQL。', indent=True)
add_para('（4）分阶段扩展。MVP 阶段只建核心表（users/volunteers/places/trips/trip_segments/track_points/sos_events），其余表在 Phase 2/3 扩展。', indent=True)

doc.add_page_break()

# =============================================================================
# CHAPTER 4: API DESIGN
# =============================================================================
add_heading_styled('四、接口设计', level=1)

add_heading_styled('4.1 接口规范', level=2)
add_para('所有接口遵循 RESTful 规范：', indent=True)
add_para('• 基础路径：https://api.blind-travel.com/v1', indent=True)
add_para('• 认证方式：JWT Token（Header: Authorization: Bearer <token>）', indent=True)
add_para('• 请求格式：application/json', indent=True)
add_para('• 响应格式：{"code": 0, "message": "success", "data": {...}}', indent=True)
add_para('• 错误码：0=成功，1xxx=参数错误，2xxx=认证错误，3xxx=业务错误，5xxx=服务端错误', indent=True)

add_heading_styled('4.2 核心接口列表', level=2)

add_heading_styled('4.2.1 用户认证模块', level=3)
add_table(
    ['方法', '路径', '说明', '认证'],
    [
        ['POST', '/auth/send-sms', '发送登录验证码', '否'],
        ['POST', '/auth/login', '验证码登录，返回 JWT', '否'],
        ['GET', '/auth/profile', '获取当前用户信息', '是'],
        ['PUT', '/auth/profile', '更新个人资料', '是'],
        ['POST', '/auth/refresh', '刷新 Token', '是'],
    ],
    col_widths=[1.5, 4.0, 5.0, 1.5]
)

add_heading_styled('4.2.2 出行任务模块（核心）', level=3)
add_table(
    ['方法', '路径', '说明', '认证'],
    [
        ['POST', '/trips', '创建出行请求（语音转文字后的结构化数据）', 'Blind'],
        ['POST', '/trips/voice', '上传语音，由 Agent 解析为出行请求', 'Blind'],
        ['GET', '/trips/{id}', '查询出行任务详情（含四段状态）', 'All'],
        ['GET', '/trips/active', '查询当前进行中的出行任务', 'Blind'],
        ['GET', '/trips/history', '历史出行列表（分页）', 'Blind'],
        ['PUT', '/trips/{id}/transport', '修改出行方式', 'Blind'],
        ['PUT', '/trips/{id}/cancel', '取消出行任务', 'Blind'],
        ['POST', '/trips/{id}/sos', '触发 SOS', 'Blind'],
    ],
    col_widths=[1.5, 4.0, 5.5, 1.5]
)

add_heading_styled('4.2.3 志愿者模块', level=3)
add_table(
    ['方法', '路径', '说明', '认证'],
    [
        ['POST', '/volunteers/register', '志愿者注册申请', 'Vol'],
        ['GET', '/volunteers/tasks', '任务大厅（按场所+距离排序）', 'Vol'],
        ['POST', '/volunteers/tasks/{tripId}/accept', '接单', 'Vol'],
        ['PUT', '/volunteers/tasks/{tripId}/checklist', '更新办事清单进度', 'Vol'],
        ['POST', '/volunteers/tasks/{tripId}/handover', '交接确认（接到盲人）', 'Vol'],
        ['POST', '/volunteers/tasks/{tripId}/complete', '完成任务提交', 'Vol'],
        ['GET', '/volunteers/places', '我的绑定场所列表', 'Vol'],
        ['POST', '/volunteers/places', '申请绑定新场所', 'Vol'],
    ],
    col_widths=[1.5, 4.0, 5.5, 1.5]
)

add_heading_styled('4.2.4 导航与地图模块', level=3)
add_table(
    ['方法', '路径', '说明', '认证'],
    [
        ['GET', '/nav/route', '步行路线规划（高德步行 API）', 'All'],
        ['GET', '/nav/transit', '公交地铁路线规划（高德公交 API）', 'All'],
        ['GET', '/nav/driving', '驾车路线（高德驾车 API，给滴滴参考）', 'All'],
        ['GET', '/nav/nearby-places', '周边 POI 搜索', 'All'],
        ['GET', '/nav/eta', '计算到达某场所的预计时间', 'All'],
    ],
    col_widths=[1.5, 4.0, 5.5, 1.5]
)

add_heading_styled('4.2.5 实时通信模块（WebSocket）', level=3)
add_table(
    ['端点', '方向', '协议', '说明'],
    [
        ['/ws/location', '上行', 'JSON', '盲人端每 3 秒上报 GPS 坐标 {trip_id, lat, lng, speed, accuracy}'],
        ['/ws/location/{trip_id}', '下行', 'JSON', '亲友端订阅：实时推送盲人位置更新'],
        ['/ws/trip/{trip_id}', '下行', 'JSON', '出行状态变更推送（段切换、段完成、异常）'],
        ['/ws/sos', '上行+下行', 'JSON', 'SOS 事件实时广播'],
    ],
    col_widths=[3.5, 1.5, 1.5, 6.0]
)

add_heading_styled('4.2.6 亲友端 & 管理端接口', level=3)
add_table(
    ['分组', '方法', '路径', '说明'],
    [
        ['亲友', 'GET', '/family/bindings', '我的绑定列表'],
        ['亲友', 'POST', '/family/bind', '申请绑定盲人用户（需盲人确认）'],
        ['亲友', 'GET', '/family/trips/{userId}/active', '查看已绑定盲人的当前出行'],
        ['管理', 'GET', '/admin/dashboard', '首页数据总览聚合'],
        ['管理', 'GET', '/admin/users', '用户列表（含筛选+搜索+分页）'],
        ['管理', 'PUT', '/admin/users/{id}/status', '冻结/解封用户'],
        ['管理', 'GET', '/admin/trips', '出行任务列表（实时监控）'],
        ['管理', 'GET', '/admin/sos', 'SOS 事件列表与处理'],
        ['管理', 'POST', '/admin/places', '添加场所'],
        ['管理', 'GET', '/admin/reports', '数据报表查询'],
        ['管理', 'GET', '/admin/logs', '操作日志查询'],
    ],
    col_widths=[1.5, 1.5, 5.5, 5.0]
)

add_heading_styled('4.3 接口设计示例：创建出行请求', level=2)

add_para('POST /v1/trips', bold=True)
add_para('请求体：', bold=True)
add_code_block("""{
  "purpose": "去人民医院看眼科，已经预约了下午2点的号",
  "purpose_category": "medical",
  "place": {
    "name": "北京人民医院",
    "lat": 39.9421,
    "lng": 116.3582
  },
  "scheduled_at": "2026-08-01T13:00:00+08:00",
  "transport_preference": "taxi",
  "need_volunteer": true
}""")

add_para('响应体：', bold=True)
add_code_block("""{
  "code": 0,
  "message": "success",
  "data": {
    "trip_id": 10086,
    "segments": [
      {"no": 1, "type": "departure",  "helper": "app",     "status": "pending"},
      {"no": 2, "type": "transit",    "helper": "diditaxi", "status": "pending"},
      {"no": 3, "type": "arrival",    "helper": "volunteer","status": "pending"},
      {"no": 4, "type": "errand",     "helper": "volunteer","status": "pending"}
    ],
    "agent_message": "已为您安排好行程：13:00从家出发，滴滴打车约25分钟到达人民医院。志愿者张医生会在门口等您。请问需要我帮您叫滴滴吗？"
  }
}""")

doc.add_page_break()

# =============================================================================
# CHAPTER 5: CORE PROCESS DESIGN
# =============================================================================
add_heading_styled('五、核心流程设计', level=1)

add_heading_styled('5.1 完整出行流程（四段模型时序）', level=2)

add_para('以下时序描述一次典型的"打车去医院看病"完整出行：', indent=True)

flow_text = """
┌─────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
│  盲人    │   │  Agent   │   │  后端     │   │  滴滴/高德│   │  志愿者   │
│  (App)   │   │  管家    │   │  服务     │   │  外部API  │   │  (App)   │
└────┬─────┘   └────┬─────┘   └────┬─────┘   └────┬─────┘   └────┬─────┘
     │               │              │              │              │
     │ 1."帮我去人民医院看眼科"      │              │              │
     │──────────────→│              │              │              │
     │               │ 2.多轮澄清    │              │              │
     │← ─ ─ ─ ─ ─ ─ →│              │              │              │
     │               │ 3.结构化请求   │              │              │
     │               │─────────────→│              │              │
     │               │              │ 4.路线规划    │              │
     │               │              │─────────────→│              │
     │               │              │← ─ ─ ─ ─ ─ ─│              │
     │               │              │ 5.匹配志愿者  │              │
     │               │              │─────────────────────────────→│
     │               │              │← ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ │
     │               │ 6.方案确认    │              │              │
     │← ─ ─ ─ ─ ─ ─ ─│              │              │              │
     │               │              │              │              │
     │ 7."确认，帮我叫车"            │              │              │
     │──────────────→│              │              │              │
     │               │─────────────→│              │              │
     │               │              │ 8.通知志愿者  │              │
     │               │              │─────────────────────────────→│
     │               │              │ 9.通知亲友    │              │
     │               │              │              │              │
     │═══════════════ 段1: 出发段 ════════════════│              │
     │ 10.GPS步行导航到上车点       │              │              │
     │← ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│              │              │
     │               │              │ 11.语音播报   │              │
     │               │              │ "车在左前方15米│              │
     │               │              │ 尾号2385"     │              │
     │               │              │              │              │
     │═══════════════ 段2: 路程段 ════════════════│              │
     │ 12.滴滴行程中（约25分钟）    │              │              │
     │               │              │ 13.到站前2站  │              │
     │               │              │→ 通知司机     │              │
     │               │              │ (短信+大字卡片)│              │
     │               │              │              │              │
     │═══════════════ 段3: 到达段 ════════════════│              │
     │               │              │ 14.志愿者已到  │              │
     │               │              │   医院门口     │              │
     │               │              │← ─ ─ ─ ─ ─ ─ │              │
     │               │              │ 15.交接确认    │              │
     │               │              │─────────────────────────────→│
     │               │              │← ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ │
     │               │              │              │              │
     │═══════════════ 段4: 办事段 ════════════════│              │
     │               │              │              │ 16.陪同办事   │
     │               │              │              │← ─ ─ ─ ─ ─ →│
     │               │              │              │ 挂号→科室→   │
     │               │              │              │ 检查→取药    │
     │               │              │ 17.办事清单    │              │
     │               │              │   逐项打勾     │              │
     │               │              │← ─ ─ ─ ─ ─ ─ │              │
     │               │              │              │              │
     │               │              │ 18.完成推送    │              │
     │               │              │→ 通知亲友     │              │
     │               │              │ "已安全办完"   │              │
     └───────────────┴──────────────┴──────────────┴──────────────┴──────────────
"""
add_code_block(flow_text)

add_heading_styled('5.2 志愿者匹配流程', level=2)

match_text = """
出行请求创建
     │
     ▼
┌────────────────────────┐
│ 1. 确定目标场所          │
│    (已有POI→直接绑定     │
│     无POI→高德搜索匹配)  │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│ 2. 查询场所志愿者池      │
│    vol_place_bindings   │
│    WHERE place_id = ?   │
│    AND verified = true  │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│ 3. 过滤可用志愿者        │
│    • 当前在线/可接单     │
│    • 信用分 ≥ 80         │
│    • 今日任务数 < 上限    │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│ 4. 综合排序              │
│    Score =               │
│      w1×距离(越近越高)    │
│    + w2×信用分           │
│    + w3×场所经验等级     │
│    + w4×历史配合次数     │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│ 5. 推送任务给 TOP 5      │
│    → 等待 60 秒          │
│    → 有人接单→成功       │
│    → 超时→扩大范围/短信   │
└───────────┬────────────┘
            │
            ▼
      匹配成功 / 进入异常处理 Agent
"""
add_code_block(match_text)

add_heading_styled('5.3 SOS 应急流程', level=2)

add_table(
    ['步骤', '触发方式', '系统行为', '响应方'],
    [
        ['1. 触发', '音量键连按5次 或 App 语音喊"SOS"', '立即锁定盲人位置、开始录音、标记最高优先级', '系统'],
        ['2. 广播', '自动', '同时向以下对象推送告警：①绑定亲友 ②当前段协助者（志愿者/司机）③管理端安全中心', '系统→多方'],
        ['3. 通话', '自动', '系统自动拨打盲人电话（免提），同时拨打亲友电话', '系统'],
        ['4. 研判', '管理员查看', '在管理端安全中心查看：盲人实时位置+录音+轨迹回放，判断真/假警报', '管理员'],
        ['5. 处置', '真警报', '管理员联系110/120 + 指引附近志愿者前往 + 持续录音存证', '管理员'],
        ['6. 解除', '假警报/误触', '盲人语音确认"误触"→解除。若超时未确认则按真警报处理。', '盲人+系统'],
        ['7. 归档', '事件结束', 'SOS 全过程记录归档：时间线+位置+录音+处置记录→用于安全审计', '系统'],
    ],
    col_widths=[1.5, 3.0, 6.0, 2.5]
)

add_heading_styled('5.4 Agent 工作流程（语音出行管家）', level=2)

agent_text = """
盲人触发语音输入
     │
     ▼
┌─────────────────────────────────────────┐
│ 1. ASR 语音转文字（本地/讯飞）           │
└───────────────┬─────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│ 2. Agent 接收文本 + 上下文               │
│    Context = {                           │
│      用户画像（偏好/常用地点/出行方式）    │
│      历史出行记录                        │
│      当前时间+天气                       │
│      可用志愿者情况                      │
│    }                                     │
└───────────────┬─────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│ 3. Agent 分析意图 + 澄清歧义              │
│    盲人说:"去银行"                       │
│    → Agent: "去哪个银行？办什么业务？"     │
│    → 盲人: "工商银行，取钱"              │
│    → Agent: "最近的工商银行在XX路，        │
│       需要志愿者陪同吗？"                 │
└───────────────┬─────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│ 4. Agent 调用工具链                       │
│    • 高德 API → 路线规划                  │
│    • 高德 API → 公交实时到站              │
│    • 数据库查询 → 志愿者可用性            │
│    • 滴滴 API → 预估车费+等待时间         │
└───────────────┬─────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│ 5. Agent 生成推荐方案（TTS 语音播报）     │
│    "为您推荐两个方案：                    │
│     方案A：滴滴打车，约15分钟，18元，      │
│            志愿者在医院门口等             │
│     方案B：坐地铁3号线，约30分钟，3元，    │
│            站务员会接应，志愿者在出口等    │
│     推荐方案A，因为今天下雨。"            │
└───────────────┬─────────────────────────┘
                │
                ▼
         盲人语音确认 → 创建出行任务
"""
add_code_block(agent_text)

add_heading_styled('5.5 通知链路（四段模型下的信息流）', level=2)

add_table(
    ['时机', '通知对象', '内容', '渠道', '目的'],
    [
        ['出行创建时', '亲友', '"XXX将于13:00出发去人民医院看眼科，由志愿者张医生陪同"', 'App推送', '消除亲友焦虑'],
        ['出行创建时', '志愿者（匹配后）', '"新任务：13:30在人民医院门口接XXX，办事类型：看眼科"', 'App推送+短信', '志愿者准备'],
        ['出发时', '滴滴司机', '"乘客是视障人士，请到达后摇下车窗或鸣笛示意"', '短信+大字卡片', '协助上车'],
        ['路程中', '公交司机（可选）', '"下一站XX站有视障乘客上车，请到站提醒"', '短信', '到站提醒'],
        ['路程中', '地铁站务员（可选）', '"XXX预计14:00到达XX站A出口，需要接应出站"', '短信/App推送', '站内引导'],
        ['到达前', '志愿者', '"XXX还有5分钟到达，请到门口接应"', 'App推送', '准时接应'],
        ['交接时', '系统', '司机/站务员→志愿者"已接到"确认', 'App操作', '责任链条'],
        ['办事完成', '亲友', '"XXX已安全办完事，一切顺利"', 'App推送', '完成闭环'],
        ['异常时', '亲友+平台', '"XXX偏离预定路线/超时未到达/SOS触发"', 'App推送+短信', '应急响应'],
    ],
    col_widths=[2.0, 2.5, 4.5, 2.5, 2.0]
)

doc.add_page_break()

# =============================================================================
# CHAPTER 6: SECURITY DESIGN
# =============================================================================
add_heading_styled('六、安全设计', level=1)

add_heading_styled('6.1 志愿者安全管控', level=2)
add_table(
    ['环节', '措施', '技术实现'],
    [
        ['准入', '实名认证 + 身份证OCR + 人脸识别 + 无犯罪记录声明', '阿里云实名认证API / 腾讯人脸比对'],
        ['过程', '全程GPS轨迹记录 + 环境音频录制 + 关键节点拍照', 'App端后台录制 + OSS存储'],
        ['退出', '任务完成后双方互评 + 信用分更新', '评分计算引擎'],
        ['追溯', '管理员可回听录音、回放轨迹、查看投诉记录', '管理端安全中心'],
    ],
    col_widths=[2.0, 5.5, 6.0]
)

add_heading_styled('6.2 数据安全', level=2)
add_table(
    ['层面', '措施'],
    [
        ['传输安全', 'HTTPS + WebSocket WSS 全链路加密'],
        ['存储安全', '敏感字段（身份证号、手机号）AES-256 加密存储；录音文件 OSS 服务端加密'],
        ['访问控制', 'JWT + RBAC 角色权限（盲人/志愿者/亲友/管理员/超级管理员）'],
        ['审计日志', '所有管理员操作记录 IP + 时间 + 操作详情（operation_logs 表）'],
        ['隐私合规', '用户可请求导出/删除个人数据；位置数据保留 90 天自动清理'],
    ],
    col_widths=[2.0, 11.5]
)

doc.add_page_break()

# =============================================================================
# CHAPTER 7: PHASED PLAN
# =============================================================================
add_heading_styled('七、分阶段实施计划', level=1)

add_table(
    ['阶段', '时长', '后端', '盲人端', '志愿者端', '管理端', '亲友端', '交付物'],
    [
        ['Phase 1\n核心MVP', '2-3月',
         '用户认证、出行CRUD、高德路线、滴滴API、Agent管家、短信通知、WebSocket位置',
         '语音交互、出行请求、Agent对话、步行导航、找车辅助、出行卡片、SOS',
         '—（手动微信群替代）',
         '数据总览、用户管理、任务监控、安全中心（4个核心页）',
         '出行通知、实时追踪、异常警报',
         '可运行MVP，5-10盲人内测'],
        ['Phase 2\n志愿者体系', '+2-3月',
         '志愿者匹配引擎、信用体系、录音轨迹存证、异常处理Agent、安全监控Agent',
         '优化Agent对话体验、增加常用路线快捷入口',
         '注册认证、场所绑定、任务大厅、接单导航、办事清单、安全存证、交接确认、评价',
         '场所管理、志愿者审核体系、通知模板管理',
         '完成确认推送、出行小结',
         '完整四端系统，5类场所×50盲人×100志愿者'],
        ['Phase 3\n扩展优化', '+1-2月',
         'BLE信标管理、轮椅/导盲犬模式、志愿者调度Agent、数据报表引擎',
         '轮椅无障碍路线、导盲犬友好标注',
         '经验徽章体系、培训模块',
         '数据报表、系统配置、操作日志',
         '—',
         '完整产品，10类场所，可交付残联/基金会'],
    ],
    col_widths=[1.2, 1.2, 3.0, 2.5, 2.5, 2.5, 1.5, 3.0]
)

add_heading_styled('7.1 MVP 阶段优先原则', level=2)

add_para('（1）先跑通核心链路。MVP 阶段只做"盲人语音发起出行 → Agent 解析 → 高德路线 → 通知亲友"这一条核心链路，'
         '志愿者端用微信群手工替代，验证流程正确性后再开发志愿者 App。', indent=True)
add_para('（2）不做支付。MVP 阶段不涉及任何资金流转，志愿者激励走公益时长积分（纯数字），Phase 2 再考虑支付接入。', indent=True)
add_para('（3）不做公交/地铁系统对接。场所工作人员通知走短信+大字卡片，零系统依赖，Phase 3 视合作情况决定是否对接。', indent=True)
add_para('（4）管理端先做 4 页。数据总览 Dashboard + 用户管理列表 + 任务监控列表 + 安全中心 SOS 处理 = 4 个页面，能满足 MVP 运营需求。', indent=True)

# =============================================================================
# SAVE
# =============================================================================
output_path = r'C:\Users\Administrator\ow\blind-travel-assist\系统设计文档.docx'
doc.save(output_path)
print(f'Done: {output_path}')
