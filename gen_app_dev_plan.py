"""生成《App开发计划.docx》"""
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

PRIMARY = RGBColor(0x16, 0x77, 0xFF)
DARK = RGBColor(0x1F, 0x1F, 0x1F)

doc = Document()
# 页边距
for s in doc.sections:
    s.top_margin = Cm(2.2); s.bottom_margin = Cm(2.2)
    s.left_margin = Cm(2.5); s.right_margin = Cm(2.5)

# 基础样式
normal = doc.styles['Normal']
normal.font.name = '等线'
normal.font.size = Pt(10.5)
normal.font.color.rgb = DARK
normal.element.rPr.rFonts.set(qn('w:eastAsia'), '等线')

def h1(text):
    p = doc.add_paragraph(); p.space_before = Pt(6)
    r = p.add_run(text); r.bold = True; r.font.size = Pt(16); r.font.color.rgb = PRIMARY
    p.paragraph_format.space_before = Pt(16); p.paragraph_format.space_after = Pt(6)
    return p

def h2(text):
    p = doc.add_paragraph()
    r = p.add_run(text); r.bold = True; r.font.size = Pt(12.5); r.font.color.rgb = DARK
    p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(4)
    return p

def para(text, bold=False):
    p = doc.add_paragraph()
    r = p.add_run(text); r.bold = bold
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.25
    return p

def bullet(text):
    p = doc.add_paragraph(style='List Bullet')
    p.add_run(text)
    p.paragraph_format.space_after = Pt(2)
    return p

def table(headers, rows, widths=None):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for j, htxt in enumerate(headers):
        cell = t.cell(0, j)
        cell.text = ''
        r = cell.paragraphs[0].add_run(htxt); r.bold = True; r.font.size = Pt(9.5)
    for i, row in enumerate(rows, start=1):
        for j, val in enumerate(row):
            cell = t.cell(i, j); cell.text = ''
            r = cell.paragraphs[0].add_run(str(val)); r.font.size = Pt(9.5)
    if widths:
        for j, w in enumerate(widths):
            for row in t.rows:
                row.cells[j].width = Cm(w)
    doc.add_paragraph()
    return t

# ============================ 封面标题 ============================
title = doc.add_paragraph(); title.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = title.add_run('盲人出行协助平台\nApp 开发计划'); r.bold = True; r.font.size = Pt(22); r.font.color.rgb = PRIMARY
sub = doc.add_paragraph(); sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = sub.add_run('Phase 1.3 统一 App（盲人端 + 亲友模式）'); r.font.size = Pt(12)
meta = doc.add_paragraph(); meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = meta.add_run('版本 v1.0 ｜ 2026-08-06 ｜ 状态：实施中'); r.font.size = Pt(9)

# ============================ 1. 背景 ============================
h1('一、项目背景与目标')
para('盲人出行协助平台定位「帮盲人完成出门真正要做的事」——挂号、填表、取药、办手续，而非仅到达目的地。'
     '交通交给滴滴，办事交给平台志愿者/工作人员。后端（Spring Boot）与管理端 Web 已完成 Phase 1.1/1.2。')
para('本阶段（Phase 1.3）交付统一移动端 App：一个 App、登录后按角色进入不同模式，覆盖盲人端完整核心流程与亲友模式，'
     '为 Phase 2（志愿者端 + Agent 接入）、Phase 3（运营就绪）打基础。', bold=True)

# ============================ 2. 总体架构 ============================
h1('二、总体架构')
para('四端架构中，App 端三端合一：')
table(
    ['端', '实现方式', '本阶段范围'],
    [
        ['盲人端', 'App 内 BLIND 模式', '完整：语音出行/出行卡片/四段进度/SOS/通知/常用目的地'],
        ['亲友端', 'App 内 FAMILY 模式', '完整：绑定盲人/行程/通知/地图实时位置'],
        ['志愿者端', 'App 内 VOLUNTEER 模式', '占位页（Phase 2 开放）'],
        ['管理端', 'Web（admin-web）', '已完成，复用'],
    ],
    widths=[2.2, 4.2, 9.0]
)
para('后端 API 统一前缀 /api/v1，JWT Bearer 认证，响应 Result{code,message,data}、分页 PageResult{total,page,size,rows}。App 所有请求经统一 axios 封装。')

# ============================ 3. 技术选型 ============================
h1('三、技术选型')
table(
    ['关注点', '选型', '说明'],
    [
        ['框架', 'Expo SDK 57 + React Native 0.86', '默认模板，Expo Go 扫码运行，无需本机 Android SDK'],
        ['路由', 'expo-router（文件式路由）', '路由分组 (auth)/(blind)/(family)/(volunteer) 天然表达三端合一'],
        ['状态', 'Zustand', 'auth/trip/app 三个轻量 store'],
        ['HTTP', 'axios + 拦截器', 'JWT 注入、401 跳登录；baseURL 用 EXPO_PUBLIC_API_URL'],
        ['存储', 'expo-secure-store', 'token 加密存储；配置项存 AsyncStorage'],
        ['语音', 'expo-speech（TTS）+ expo-audio（录音）', 'TTS 中文播报；录音 m4a 供云端 ASR'],
        ['定位', 'expo-location', '返回 WGS-84，坐标需转 GCJ-02 给高德'],
        ['手势', 'expo-sensors 加速度计', '摇一摇触发 SOS（Expo Go 下替代音量键）'],
        ['地图', 'react-native-webview 嵌高德 JS API', '亲友端实时位置；降级链：地图→静态图→文本卡'],
        ['主题', '#1677ff', '与 admin-web 保持一致'],
    ],
    widths=[2.0, 5.5, 8.0]
)

# ============================ 4. 功能规划 ============================
h1('四、三端功能规划')

h2('4.1 盲人端（P0 核心）')
table(
    ['模块', '功能', '优先级'],
    [
        ['语音交互', '语音输入（可插拔 ASR）+ 语音朗读（TTS），兼容 TalkBack', 'P0'],
        ['出行请求', '语音/手动创建行程：目的地+目的+出行方式+预约时间', 'P0'],
        ['出行卡片', '大字+语音求助卡片（给司机/站务员看/听）', 'P0'],
        ['四段进度', '出发段→路程段→到达段→办事段 逐段状态推进', 'P0'],
        ['SOS 求助', '三重触发：大按钮/长按/摇一摇，自动通知亲友+志愿者+管理员', 'P0'],
        ['通知', '行程状态/接单/SOS 等系统通知，未读角标', 'P0'],
        ['常用目的地', '常用目的地快捷入口 + 历史行程', 'P1'],
        ['个人中心', '资料、ASR 模式开关、语音开关、退出', 'P0'],
    ],
    widths=[2.5, 9.5, 1.8]
)

h2('4.2 亲友端')
table(
    ['模块', '功能', '优先级'],
    [
        ['绑定盲人', '输入盲人手机号绑定，查看绑定列表', 'P0'],
        ['行程追踪', '盲人行程列表 + 详情（四段进度/志愿者/SOS 状态）', 'P0'],
        ['实时位置', 'WebView 高德地图实时标记盲人位置（轮询）', 'P0'],
        ['异常警报', 'SOS/偏离即时通知', 'P0'],
        ['完成确认', '办事完成推送"已安全办完"', 'P1'],
    ],
    widths=[2.5, 9.5, 1.8]
)

h2('4.3 志愿者端（Phase 2）')
para('本阶段仅登录后占位页「志愿者端将在 Phase 2 开放」。路由分组与登录入口已预留，后端接口（任务大厅/接单/进度更新）已就绪，Phase 2 直接填充页面。')

# ============================ 5. 页面清单 ============================
h1('五、页面清单')
table(
    ['角色', '页面', '说明'],
    [
        ['通用', '登录 / 注册（含角色选择）', '注册选 BLIND/FAMILY/VOLUNTEER，注册即登录'],
        ['盲人', '首页', '大按钮「我要出行」+ 常用目的地快捷卡 + 未读角标'],
        ['盲人', '语音出行请求', 'ASR+TTS 多轮确认 → 创建行程；备用手动表单'],
        ['盲人', '行程列表 / 行程详情', '状态卡片；四段进度条、志愿者、SOS 入口、导航'],
        ['盲人', 'SOS', '全屏红色大按钮（单击确认+长按+摇一摇）'],
        ['盲人', '通知列表', '未读角标 + 列表 + 标记已读'],
        ['盲人', '常用目的地', '快捷卡片 + 历史行程'],
        ['盲人', '我的', '资料、ASR 模式开关、语音开关、退出'],
        ['亲友', '绑定盲人', '输入手机号绑定'],
        ['亲友', '绑定列表', '盲人卡片带行程状态/SOS 角标'],
        ['亲友', '行程列表 / 详情', '四段进度 + 地图实时位置 + 通知'],
        ['志愿者', '占位页', 'Phase 2 开放提示'],
    ],
    widths=[1.8, 4.0, 9.6]
)

# ============================ 6. 后端配套 ============================
h1('六、后端配套接口（本阶段新增）')
para('表结构已核实：trips 已有 family_user_id / sos_triggered / sos_time，sos_alerts 表已建。新增如下：')
table(
    ['接口', '功能', '说明'],
    [
        ['POST /api/v1/trips/{tripId}/sos', 'SOS 触发', '置 sosTriggered，落 sos_alerts，通知亲友/志愿者/管理员'],
        ['POST /api/v1/family/bindings', '亲友绑定', '输入盲人手机号绑定'],
        ['GET /api/v1/family/bindings', '绑定列表', '含盲人当前行程/SOS 状态'],
        ['DELETE /api/v1/family/bindings/{id}', '解绑', '逻辑删除'],
        ['GET /api/v1/family/blind/{id}/trips', '盲人行程', '校验已绑定后返回分页'],
        ['POST /api/v1/asr', '语音识别代理', '百度短语音，m4a 直传'],
        ['GET /api/v1/map/route', '路线规划代理', '高德步行/驾车，解析语音步骤'],
        ['GET /api/v1/map/regeo', '逆地理编码', '经纬度→地址文本'],
    ],
    widths=[6.0, 3.0, 6.4]
)

# ============================ 7. 接口预留与扩展策略 ============================
h1('七、接口预留与扩展策略（重点）')
para('开发遵循「可替换、可扩展、不写死」原则，为 Phase 2/3 及真实运营预留以下扩展点：', bold=True)
table(
    ['扩展点', '预留方式', '后续可接'],
    [
        ['语音识别 ASR', 'AsrProvider 接口 + mock/cloud 两实现 + 环境变量/运行时开关', '讯飞 WebSocket、本地 ASR、多厂商路由'],
        ['导航/地图', 'MapProvider 接口抽象，App 只依赖接口', '高德→百度地图切换、原生地图 SDK（dev build）'],
        ['推送通知', 'NotificationPoller（30s 轮询）封装为 NotifyService 接口', 'WebSocket（后端 /ws 已留）、FCM/APNs 远程推送'],
        ['实时位置', '定位封装 services/location + 轮询注入', '后端 WebSocket 轨迹推送、BLE 信标'],
        ['角色扩展', 'expo-router 路由分组 + 通用路由守卫', '志愿者端（Phase 2）、管理员移动端'],
        ['触发方式', 'SOS 触发统一入口（按钮/长按/摇一摇注册机制）', '音量键×5、覆盖屏幕静音（dev build 原生能力）'],
        ['评价/投诉', 'API 层预留方法签名 + 数据模型字段已有', '互评、信用分、投诉提交（用户端）'],
        ['支付', '不实现，费用相关字段预留', '志愿者激励、出行保险（Phase 3）'],
        ['Agent', '后端 Agent Gateway 已就绪，App 侧留对话服务接口', '语音出行管家、异常处理（Phase 2）'],
        ['坐标体系', 'utils/coordinate 统一转换入口', '高德 GCJ-02、国际 WGS-84、百度 BD-09 多坐标系'],
    ],
    widths=[3.0, 6.4, 6.0]
)
para('代码层面约束：所有后端调用集中于 src/api/（页面不直接碰 axios）；所有枚举/状态映射集中于 src/constants；'
     '所有可替换能力（ASR/TTS/定位/地图/推送）经 services 接口调用，新增实现仅需新增一个 provider 文件。')

# ============================ 8. 实施计划 ============================
h1('八、分阶段实施计划（本阶段 6 步）')
table(
    ['步骤', '内容', '验证方式'],
    [
        ['1 脚手架+基建', 'create-expo-app、装依赖、theme/client/storage/tts、.env', 'Expo Go 扫码出首页；TTS 中文；后端可达'],
        ['2 登录/角色路由', 'auth store + 路由分组守卫 + 注册/登录/角色选择', '盲人/亲友/志愿者账号分别登录进对应首页'],
        ['3 盲人核心流程', 'MockASR+表单建单、行程列表/详情、四段进度、常用目的地', '建单→卡片→四段→admin-web 同步'],
        ['4 SOS+通知', '后端 SOS 接口 + 前端三重触发 + 通知轮询/列表', '触发 SOS→管理端 SOS 列表→亲友/志愿者收通知'],
        ['5 亲友模式', '后端绑定接口 + 前端绑定/列表/行程/详情', '绑定盲人→看行程→SOS 即时可见'],
        ['6 地图+真ASR', '后端 asr/map 代理 + 导航播报 + WebView 地图 + 降级链', '真实语音建单；导航播报；亲友地图跟随'],
    ],
    widths=[3.4, 7.0, 5.0]
)

# ============================ 9. Key 清单 ============================
h1('九、需要申请的 Key（免费）')
table(
    ['Key', '用途', '申请入口'],
    [
        ['高德 Web服务 Key', '路线规划/逆地理编码（后端代理）', 'lbs.amap.com → 应用管理 → 添加「Web服务」Key'],
        ['高德 JS API Key + 安全密钥', '亲友端 WebView 地图', '同上，添加「Web端(JS API)」Key，域名白名单留空'],
        ['百度智能云 ASR', '语音识别（AppID/APIKey/SecretKey）', 'ai.baidu.com 短语音识别，先领取免费额度'],
    ],
    widths=[4.0, 5.4, 6.0]
)
para('Key 到位前用占位符开发，功能可先以模拟/降级形式演示。详见《Key 申请指南.docx》。')

# ============================ 10. 风险 ============================
h1('十、主要风险与对策')
table(
    ['风险', '对策'],
    [
        ['高德 JS API 域名白名单 vs WebView origin 不稳定', '白名单留空（官方：留空=无限制）+ 安全密钥 jscode；降级静态地图/文本卡'],
        ['Expo Go 麦克风/定位权限', '运行时申请 + 被拒引导系统设置'],
        ['TTS 中文语音缺失', '检测 voices 提示安装；iOS 静音需 playsInSilentMode'],
        ['真机连局域网后端', 'EXPO_PUBLIC_API_URL 用电脑局域网 IP + 同 WiFi + 防火墙放行 8080'],
        ['坐标偏移（WGS-84 vs GCJ-02 约 500m）', '统一 wgs84ToGcj02 转换'],
        ['摇一摇误触', '2.2g 阈值 + 10s 冷却 + 仅行程中启用 + 可关闭'],
        ['SDK 版本与 Expo Go 不匹配', 'npx expo-doctor 校验；按官方指引调整'],
    ],
    widths=[6.5, 8.9]
)

# ============================ 11. 演示路径 ============================
h1('十一、端到端演示路径')
bullet('盲人端（wangfang/admin123）：首页点「我要出行」→ 语音或手动建「去北京协和医院（打车）」→ 行程卡片出现')
bullet('四段进度逐步推进 → 管理端 admin-web 同步看到行程状态')
bullet('盲人触发 SOS（摇一摇/大按钮）→ 管理端「安全中心- SOS 告警」出现记录，亲友端/志愿者收到通知')
bullet('亲友端（chenjing/admin123）：绑定王芳 → 看到行程 → 地图实时位置 → SOS 即时警报')
bullet('志愿者端（zhaoli/admin123）：登录进入占位页（Phase 2 开放）')

doc.save(r'C:\Users\Administrator\ow\blind-travel-assist\App开发计划.docx')
print('OK: App开发计划.docx generated')
