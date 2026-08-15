# -*- coding: utf-8 -*-
"""生成《盲人出行协助平台 — 选题材料.docx》"""
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

doc = Document()

# 默认字体
normal = doc.styles['Normal']
normal.font.name = 'Times New Roman'
normal.font.size = Pt(12)
normal.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')


def set_font(run, east='宋体', west='Times New Roman', size=12, bold=False):
    run.font.name = west
    run.font.size = Pt(size)
    run.font.bold = bold
    run._element.rPr.rFonts.set(qn('w:eastAsia'), east)


def title(text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(p.add_run(text), '黑体', '黑体', 18, True)
    p.paragraph_format.space_after = Pt(6)
    return p


def h1(text):
    p = doc.add_paragraph()
    set_font(p.add_run(text), '黑体', '黑体', 14, True)
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    return p


def h2(text):
    p = doc.add_paragraph()
    set_font(p.add_run(text), '黑体', '黑体', 12, True)
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    return p


def para(text, indent=True):
    p = doc.add_paragraph()
    set_font(p.add_run(text), '宋体', 'Times New Roman', 12)
    p.paragraph_format.line_spacing = 1.5
    if indent:
        p.paragraph_format.first_line_indent = Pt(24)
    return p


def bullet(text):
    p = doc.add_paragraph(style='List Bullet')
    set_font(p.add_run(text), '宋体', 'Times New Roman', 12)
    p.paragraph_format.line_spacing = 1.4
    return p


def table(headers, rows):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Light Grid Accent 1'
    for i, h in enumerate(headers):
        cell = t.rows[0].cells[i]
        cell.paragraphs[0].text = ''
        set_font(cell.paragraphs[0].add_run(h), '黑体', '黑体', 10.5, True)
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].paragraphs[0].text = ''
            set_font(cells[i].paragraphs[0].add_run(str(v)), '宋体', 'Times New Roman', 10.5)
    doc.add_paragraph()
    return t


# ============ 封面信息 ============
title('盲人出行协助平台的设计与实现')
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(p.add_run('（选题材料）'), '宋体', 'Times New Roman', 12)
doc.add_paragraph()

table(
    ['选题名称', '盲人出行协助平台的设计与实现'],
    []
)
table(
    ['学生姓名', '____', '学号', '____'],
    []
)
table(
    ['专业', '____', '指导教师', '____'],
    []
)

# ============ 一、选题背景与意义 ============
h1('一、选题背景与意义')
h2('（一）研究背景')
para('据中国残疾人联合会统计，我国视力障碍人群超过 1700 万，是世界上视障人口最多的国家之一。出行是视障人士融入社会、独立生活所面临的最大障碍之一，集中体现在"走出家门难、安全到达难、到达后办事难"三个层面。')
para('政策层面，2023 年 9 月《中华人民共和国无障碍环境建设法》正式施行，从法律高度明确了无障碍环境建设与服务的责任与要求，为无障碍出行服务提供了坚实的制度保障。')
para('然而现有服务存在明显的结构性空白：以 Be My Eyes、小艾帮帮、轻松无障碍为代表的国内外产品，均采用"远程视频志愿者"模式，解决的是"看见"问题；滴滴、高德等出行平台解决的是"门到门交通"问题；但视障人士"到达目的地之后的办事环节"——挂号、填表、取药、办理手续等，缺乏线下真人协助，形成了从"到达"到"办成事"之间的服务断层。')
h2('（二）选题意义')
para('理论意义：提出"出行四段模型"（出发段—路程段—到达段—办事段），将视障出行从单一"导航"拓展为全流程协助；探索大语言模型（LLM）Agent 在无障碍场景下的工程化应用范式。')
para('现实意义：通过"亲友知情 + 沿途工作人员通知 + 志愿者线下陪护"的多方协同机制，切实降低视障人士的出行门槛，让视障群体"敢出门、出得去、办得成事"。')
para('技术意义：验证 Spring Boot + 高德地图 + LLM Agent + React Native 多端一体化架构在无障碍服务场景中的可行性与落地效果。')

# ============ 二、国内外研究现状 ============
h1('二、国内外研究现状')
h2('（一）国外研究现状')
para('远程视频协助方面，Be My Eyes 通过真人志愿者与视障用户视频连线提供实时帮助，Aira 则提供付费专业代理人服务，两者均属"线上视觉代偿"，无法提供线下实体协助。环境感知方面，微软 Seeing AI 以图像识别辅助视障人士认知环境，智能盲杖、智能眼镜等硬件方案不断涌现。')
para('前沿 Agent 方向，香港理工大学 2025 年提出的 VIA-Agent 是实时多模态视障辅助代理，遵循"少即是多"原则，实验显示其相比通用助手可将视障任务时间缩短 39.9%；NaviGPT（2025）结合 LiDAR 与 GPT-4 实现实时上下文感知的 AI 导航。这表明 LLM Agent 正成为无障碍辅助的重要方向。')
h2('（二）国内研究现状')
para('学术研究层面，视障出行障碍研究呈现"避障导航（2004—2010）→ 用户体验设计（2010—2017）→ 认知地图与寻路系统整合（2017—2024）"的演进脉络（《中国康复理论与实践》2024 年文献计量分析），但整体以定性考察为主、多基于常人视角，缺乏视障者本位视角与定量分析。')
para('产品层面，国内小艾帮帮、天使之眼、轻松无障碍等产品同样采用远程视频模式；滴滴、高德、百度等提供无障碍导航但仅覆盖"交通"环节。技术路线层面，已有研究普遍验证了 Spring Boot + 高德 API、语音端点检测、TTS 语音合成等成熟方案（如浙江大学相关硕士学位论文）。')
h2('（三）现有研究的不足')
bullet('现有研究多聚焦"避障/看见/交通"，无人系统解决"到达目的地之后的办事"这一真实痛点；')
bullet('远程视频模式存在隐私、网络延迟、时效性等固有局限，无法替代线下实体协助；')
bullet('无障碍设计规范（GB 50763—2012）制定年代久远，盲道占用、损毁、断头路等问题突出，仅靠物理设施与技术手段不足，需要构建"技术 + 人力"的协同协助体系。')

# ============ 三、研究目标与研究内容 ============
h1('三、研究目标与研究内容')
h2('（一）研究目标')
para('构建一个四端一体、多方协同的盲人出行协助平台，将服务重心从"帮盲人到达目的地"转向"帮盲人完成出门真正要做的事"，实现出行全流程的线上调度与线下协助闭环。')
h2('（二）研究内容')
bullet('出行四段模型设计：将一次出行划分为出发段（家门→上车点）、路程段（交通工具上）、到达段（下车点→场所入口）、办事段（场所内办事），逐段定义协助策略。')
bullet('三种协助角色协同机制：App 导航（步行指路、到站提醒、偏离预警）、场所工作人员（站内引导、乘客交接，通过短信 + 大字卡片零系统对接通知）、志愿者（按场所建立固定志愿者池，陪同办事）。')
bullet('四端系统实现：盲人端 App（语音交互、出行请求、步行导航、出行卡片、SOS）、志愿者端 App（注册认证、场所绑定、任务接单、办事清单、安全存证）、管理端 Web（数据总览、用户/任务/安全/场所/志愿者/Agent 管理、数据报表）、亲友端（出行通知、实时追踪、异常警报）。')
bullet('语音出行管家：采用确定性向导状态机（目的地—出行方式—确认），语音识别结合 LLM 槽位提取目的地，并通过深链跳转高德地图 App 获得无障碍导航能力。')
bullet('Agent 网关：构建可插拔 LLM 统一网关（支持 Claude / DeepSeek），实现 Prompt 模板管理、调用日志、输出约束与模型降级。')
bullet('安全监控机制：SOS 三重触发、轨迹回放、录音存证、志愿者三级分类管控，保障视障用户出行安全。')

# ============ 四、技术方案与技术路线 ============
h1('四、技术方案与技术路线')
h2('（一）总体架构')
para('系统采用四端一体化架构：一个统一 App（登录后按角色进入盲人 / 志愿者 / 亲友模式）、一个管理端 Web，后端通过 RESTful API 统一支撑，AI 能力经 Agent 网关接入，地图与语音能力分别接入高德地图与百度语音服务。')
h2('（二）技术栈')
table(
    ['层次', '技术选型'],
    [
        ['后端', 'Spring Boot 3.4.5 + MyBatis-Plus + PostgreSQL/PostGIS + Redis + Flyway'],
        ['移动端', 'React Native / Expo SDK 57 + expo-router + Zustand + expo-speech/audio/location'],
        ['管理端', 'Vite + React 19 + TypeScript + Ant Design 6 + Recharts + Axios JWT'],
        ['AI 能力', 'Agent Gateway（可插拔 Claude / DeepSeek，默认 DeepSeek）'],
        ['地图/语音', '高德地图 Web/JS API + 百度 ASR（可插拔 mock/cloud）'],
        ['部署', 'Docker + docker-compose，阿里云 ECS（Ubuntu 24.04）'],
    ],
)
h2('（三）关键技术')
bullet('语音向导状态机 + 高德深链：真机测试发现开放式 AI 语音理解不可靠，改为确定性参数向导（把目的地、出行方式等难选参数问清楚），再深链跳转高德 App，将无障碍导航交给专业地图应用。')
bullet('LLM 槽位提取：通过 Agent 网关调用 LLM 完成目的地关键词提取，结合高德 POI 候选实现语音建单。')
bullet('位置服务：WGS-84 与 GCJ-02 坐标转换、PostGIS 轨迹存储、实时位置上报与亲友端地图跟随。')
bullet('无障碍交互：TTS 语音播报、手势操作（摇一摇触发 SOS、音量键快捷操作）、大字卡片信息展示。')
bullet('自托管热更新：搭建自有 OTA 更新服务器，解决国内无法访问境外更新源的问题，实现改代码即可热更新、无需重打包。')

# ============ 五、关键技术难点与创新点 ============
h1('五、关键技术难点与创新点')
h2('（一）创新点')
bullet('模式创新：从"帮到达"到"帮办事"，填补线下真人办事协助的市场空白。')
bullet('框架创新：提出出行四段模型与三种角色分工的协同框架。')
bullet('工程创新：确定性语音向导 + 高德深链，将无障碍导航交给专业地图应用，规避嵌入 API 的局限。')
bullet('安全创新：志愿者三级分类管控（官方 / 场所固定 / 社会流动）+ 全程安全存证（录音、GPS、轨迹）。')
bullet('架构创新：可插拔 LLM Agent 网关，实现 AI 能力的统一管理与模型降级。')
h2('（二）难点')
bullet('志愿者供给的持续性：存在流失、高峰无人、单点依赖等风险，需依靠场所固定志愿者池与 B2G 商业模式缓解。')
bullet('语音交互在真机的可靠性：开放性 AI 理解不可靠，需通过确定性状态机与权限预热等工程手段规避。')
bullet('视障用户的安全与隐私：录音、轨迹等敏感数据需实现合规存储与严格的访问控制。')

# ============ 六、可行性分析 ============
h1('六、可行性分析')
table(
    ['维度', '结论', '说明'],
    [
        ['技术可行性', '高', '全部依赖成熟技术（Spring Boot/高德/RN/LLM），无技术风险；语音交互难点已通过确定性状态机化解'],
        ['政策可行性', '高', '《无障碍环境建设法》2023 年施行，法律环境有利'],
        ['市场可行性', '中', '需求真实且竞品空白，但需走公益基金会资助 + 残联政府采购（B2G）路线'],
        ['运营可行性', '中', '按场所建立固定志愿者池可化解冷启动问题'],
        ['综合', '可行', '三阶段约 6—8 个月可完成'],
    ],
)

# ============ 七、预期成果 ============
h1('七、预期成果')
bullet('可运行的四端盲人出行协助平台原型（盲人端 App、志愿者端 App、管理端 Web、亲友端），并已部署至云端可访问。')
bullet('需求分析文档（PRD）、系统设计文档、测试报告等成套项目文档。')
bullet('毕业论文一篇，重点阐述出行四段模型、多方协同机制与 LLM Agent 无障碍应用。')

# ============ 八、进度安排 ============
h1('八、进度安排')
table(
    ['阶段', '内容', '状态'],
    [
        ['Phase 1：MVP 补完', '后端模块补齐、管理端 Web、统一 App（盲人/志愿者/亲友三端合一）', '已完成'],
        ['Phase 2：Agent 接入与完善', '语音出行管家、轨迹回放、SOS 录音存证、体验优化（语音播报/触感反馈）', '已完成'],
        ['Phase 3：运营就绪', '完整志愿者端、数据报表、系统配置、部署文档与论文撰写', '进行中'],
    ],
)

# ============ 九、参考文献 ============
h1('九、参考文献')
refs = [
    '谌小猛, 滕腾, 董晶, 等. 近20年国际视力障碍领域定向行走研究的文献计量分析[J]. 中国康复理论与实践, 2024, 30(10): 1151-1159.',
    '张震, 马超, 毛太田, 等. 基于文献计量学的公共图书馆视障服务研究综述[J]. 深圳信息职业技术学院学报, 2023, 21(2): 63-70.',
    '胡淑钦. 基于视障人士视角的出行公平与无障碍设施优化研究[D]. 南京: 东南大学, 2021.',
    '张文琪. 数字时代下信息赋能视障群体出行无障碍的设计优化研究[D]. 南京: 南京艺术学院, 2022.',
    '刘梦玉. 基于情境意识的视障人群出行伴护产品设计研究[D]. 广州: 华南理工大学, 2020.',
    '基于用户体验的盲人地铁出行交互系统设计研究[D]. 2023.',
    '卢乃旬, 罗恺韵, 王琦, 等. 盲人出行智能导航系统设计研究[J]. 物联网技术, 2024(01).',
    '金伟旗. 基于手机平台的导盲系统设计[D]. 南京: 南京大学, 2019.',
    '谢栋城, 张溪婷, 秦泽, 等. 基于RSSI蓝牙定位的盲人公交出行引导系统设计方法[J]. 交通与运输, 2021, 37(3): 67-71.',
    '杨晓海. 基于语音端点检测的移动设备无障碍出行服务助手的研究与实现[D]. 杭州: 浙江大学, 2017.',
    '廖新辉. 基于语音提示和文字识别的无障碍移动电子书朗读器的研究与实现[D]. 杭州: 浙江大学, 2016.',
    '程鹏翔. 基于移动平台盲人界面无障碍设计的研究[D]. 南昌: 江西师范大学, 2015.',
    'ZHAO Y, WANG S, GENG Q, et al. "Less is More": Reducing Cognitive Load and Task Drift in Real-Time Multimodal Assistive Agents for the Visually Impaired[EB/OL]. arXiv: 2511.00945, 2025.',
    'ZHANG H, FALLETTA N J, CARROLL J M. Enhancing the Travel Experience for People with Visual Impairments through Multimodal Interaction: NaviGPT, A Real-Time AI-Driven Mobile Navigation System[C]// Companion Proceedings of the 2025 ACM International Conference on Supporting Group Work. 2025.',
    'MWAKA C R, BEST K L, CUNNINGHAM C, et al. Barriers and facilitators of public transport use among people with disabilities: a scoping review[J]. Frontiers in Rehabilitation Sciences, 2024, 4: 1336514.',
    'CASANOVA E, GUFFANTI D, HIDALGO L. Technological Advancements in Human Navigation for the Visually Impaired: A Systematic Review[J]. Sensors, 2025, 25(7): 2213.',
    '中华人民共和国无障碍环境建设法[Z]. 2023.',
]
for i, r in enumerate(refs, 1):
    p = doc.add_paragraph()
    set_font(p.add_run(f'[{i}] {r}'), '宋体', 'Times New Roman', 10.5)
    p.paragraph_format.line_spacing = 1.3

out = r'C:\Users\Administrator\ow\blind-travel-assist\盲人出行协助平台-选题材料.docx'
doc.save(out)
print('SAVED:', out)
