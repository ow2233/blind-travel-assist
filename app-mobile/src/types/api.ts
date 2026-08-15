/**
 * 后端 API 数据模型（与 ow/blind-travel-assist/backend 契约一一对应）。
 * 集中定义，两端（App / 后续 Web）可共享心智。
 */

/** 统一响应包装 */
export interface Result<T> {
  code: number;
  message: string;
  data: T;
}

/** 分页响应 */
export interface PageResult<T> {
  total: number;
  page: number;
  size: number;
  rows: T[];
}

/** 登录/注册响应 */
export interface LoginResponse {
  userId: number;
  username: string;
  realName: string;
  role: Role;
  phone: string;
  avatar?: string | null;
  disabilityType?: DisabilityType | null;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export type Role = 'BLIND' | 'VOLUNTEER' | 'ADMIN' | 'FAMILY';
export type DisabilityType = 'STICK' | 'WHEELCHAIR' | 'GUIDE_DOG';

export type TripStatus = 'PENDING' | 'MATCHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type TripPurpose = 'ERRAND' | 'LEISURE' | 'COMMUTE';
export type TransportType = 'TAXI' | 'BUS' | 'SUBWAY' | 'WALK';
export type SegmentType = 'DEPARTURE' | 'TRANSIT' | 'ARRIVAL' | 'SERVICE';

/** 行程（出行卡片） */
export interface Trip {
  id: number;
  tripNo: string;
  blindUserId: number;
  blindUserName?: string | null;
  volunteerId?: number | null;
  volunteerName?: string | null;
  originName: string;
  destName: string;
  placeId?: number | null;
  placeName?: string | null;
  purpose: TripPurpose;
  transportType: TransportType;
  /** 四段进度：0=未开始 1=进行中 2=完成 */
  segmentDeparture: number;
  segmentTransit: number;
  segmentArrival: number;
  segmentService: number;
  status: TripStatus;
  scheduledTime?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  /** 预计到达时间（建单时按出行方式估算，亲友端卡片 + 超时提醒用） */
  etaTime?: string | null;
  sosTriggered: boolean;
  sosTime?: string | null;
  /** 亲友 id（后端 SOS/通知路由用） */
  familyUserId?: number | null;
  createdAt: string;
}

/** 创建行程请求 */
export interface TripCreateRequest {
  originName: string;
  destName: string;
  placeId?: number;
  purpose: TripPurpose;
  transportType: TransportType;
  scheduledTime?: string; // yyyy-MM-dd HH:mm:ss
  /** 起点坐标（WGS-84，GPS 原样上送）——建单时估算 ETA 用 */
  originLng?: number;
  originLat?: number;
  /** 终点坐标（GCJ-02，高德 POI 搜索返回） */
  destLng?: number;
  destLat?: number;
}

/** 语音向导目的地候选（POI 搜索，GCJ-02 坐标，深链/建单直接用） */
export interface DestCandidate {
  name: string;
  address: string;
  adname: string;
  lng: number;
  lat: number;
}

/** 语音向导「目的地提取」响应 */
export interface DestExtractResponse {
  keyword: string;
  /** specific=按关键词全文搜索；nearby=按用户位置周边搜索（模糊意图） */
  mode?: 'specific' | 'nearby';
  candidates: DestCandidate[];
}

/** 办事准备清单（出发前「要带什么 + 大致流程」，语音播报 + 出行卡片 + 亲友通知） */
export interface ErrandPrep {
  id?: number;
  errandType: string;
  items: string[];
  steps: string[];
  /** model=纯常识；web=联网检索 */
  source?: 'model' | 'web';
  /** high / low */
  confidence?: 'high' | 'low';
  /** 办理地点搜索关键词（「出入境管理局」「车管所」等），前端拿去搜 POI 候选；可能为空 */
  destKeyword?: string;
  /** 已核验/已办理的材料（志愿者现场勾选） */
  checkedItems?: string[];
}

/** 用户 */
export interface User {
  id: number;
  username: string;
  realName: string;
  phone: string;
  role: Role;
  status: number; // 1 正常 0 冻结
  gender?: number;
  disabilityType?: DisabilityType | null;
  verified: boolean;
  createdAt: string;
}

/** 志愿者资料 */
export interface VolunteerProfile {
  id: number;
  userId: number;
  realName: string;
  phone: string;
  volunteerLevel: 'GREEN' | 'YELLOW' | 'RED';
  workplace?: string | null;
  creditScore: number;
  totalTrips: number;
  completedTrips: number;
  avgRating: number;
  auditStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

/** 场所 */
export interface Place {
  id: number;
  name: string;
  category: string;
  address?: string | null;
  phone?: string | null;
  openingHours?: string | null;
  bleUuid?: string | null;
  guideDogFriendly: boolean;
  wheelchairAccessible: boolean;
  priority: number; // 0=P2 1=P1 2=P0
  status: number;
}

/** 通知 */
export interface AppNotification {
  id: number;
  userId: number;
  type: string; // SMS / PUSH / SYSTEM
  title: string;
  content: string;
  relatedId?: number | null;
  relatedType?: string | null; // TRIP / SOS / AUDIT / COMPLAINT
  isRead: boolean;
  sentAt: string;
  readAt?: string | null;
}

/** 亲友绑定列表项 */
export interface FamilyBinding {
  id?: number;
  blindUserId: number;
  realName: string;
  phone: string;
  disabilityType?: DisabilityType | null;
  relation?: string | null;
  /** PENDING 待确认 / ACTIVE 已生效 / REJECTED 已拒绝 */
  status?: 'PENDING' | 'ACTIVE' | 'REJECTED';
  /** 该盲人当前进行中行程（仅 ACTIVE），无则 null */
  activeTrip?: Trip | null;
  /** 该盲人是否处于 SOS 状态（仅 ACTIVE） */
  sosActive: boolean;
}

/** 盲人端待确认的亲友绑定申请 */
export interface IncomingBinding {
  id: number;
  familyUserId: number;
  familyRealName: string;
  familyPhone?: string;
  relation?: string | null;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED';
  createdAt?: string;
}

/** ASR 识别结果 */
export interface AsrResponse {
  text: string;
  provider: 'baidu' | 'xunfei';
  durationMs: number;
}

/** 导航步骤 */
export interface RouteStep {
  instruction: string;
  action: string;
  distance: number;
  polyline: string;
}

/** 路线规划结果 */
export interface RouteResponse {
  distance: number;
  duration: number;
  steps: RouteStep[];
}

/** 逆地理编码结果 */
export interface RegeoResponse {
  address: string;
}

// ============================================================
// Agent 语音出行管家（模块 A，Phase 2）
// ============================================================

export type AgentRole = 'USER' | 'ASSISTANT';
export type AgentCallStatus = 'SUCCESS' | 'ERROR' | 'TIMEOUT';
export type AgentSessionStatus = 'OPEN' | 'CLOSED';

/** Agent 对话请求 */
export interface AgentChatRequest {
  sessionId?: number | null;
  inputText: string;
  relatedType?: string | null; // TRIP / SOS / TEST
  relatedId?: number | null;
}

/** 会话内单条消息 */
export interface AgentMessageVO {
  id: number;
  role: AgentRole;
  content: string;
  createdAt: string;
}

/** Agent 会话视图 */
export interface AgentSessionVO {
  sessionId: number;
  sessionNo: string;
  status: AgentSessionStatus;
  tripId?: number | null;
  lastActiveAt: string;
}

/** Agent 对话响应（history 含本轮全部消息，前端一次性渲染） */
export interface AgentChatResponse {
  sessionId: number;
  messageId: number;
  replyText: string;
  callStatus: AgentCallStatus;
  sessionStatus: AgentSessionStatus;
  history: AgentMessageVO[];
}

// ============================================================
// 轨迹回放（模块 B-1，Phase 2）
// ============================================================

/** 轨迹点（后端 ST_X/ST_Y 别名读出，WGS-84） */
export interface TrackPoint {
  lng: number;
  lat: number;
  speed?: number | null;
  bearing?: number | null;
  recordedAt: string;
}

/** 行程轨迹回放响应 */
export interface TripTrackResponse {
  tripId: number;
  startTime?: string | null;
  endTime?: string | null;
  points: TrackPoint[];
}

// ============================================================
// SOS 录音存证（模块 B-2，Phase 2）
// ============================================================

/** SOS 录音元信息 */
export interface SosAudioMeta {
  hasAudio: boolean;
  audioUrl?: string | null;
  audioDuration?: number | null;
}
