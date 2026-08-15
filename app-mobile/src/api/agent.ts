/**
 * 语音出行管家 Agent 接口。
 * 后端对应 /api/v1/agent（Phase 2 模块 A，会话历史存后端 agent_conversations/agent_messages）。
 */
import { client, unwrap } from './client';
import type {
  AgentChatRequest,
  AgentChatResponse,
  AgentMessageVO,
  AgentSessionVO,
  DestExtractResponse,
  ErrandPrep,
} from '@/types/api';

/** 发起一轮对话（无 sessionId 后端自动新建会话） */
export async function chatWithAgent(req: AgentChatRequest): Promise<AgentChatResponse> {
  return unwrap(await client.post('/agent/chat', req));
}

/** 显式开启新会话 */
export async function startAgentSession(): Promise<AgentSessionVO> {
  return unwrap(await client.post('/agent/sessions'));
}

/** 查询最近一个活跃会话（前端恢复对话，无则返回 null） */
export async function getLatestAgentSession(): Promise<AgentSessionVO | null> {
  return unwrap(await client.get('/agent/sessions/latest'));
}

/** 关闭会话 */
export async function closeAgentSession(sessionId: number): Promise<void> {
  await client.put(`/agent/sessions/${sessionId}/close`);
}

/** 会话历史消息列表 */
export async function getAgentHistory(sessionId: number): Promise<AgentMessageVO[]> {
  return unwrap(await client.get(`/agent/sessions/${sessionId}/messages`));
}

/** 语音向导「目的地提取」：LLM 抠地点关键词 → POI 搜索候选（语音确认用）
 *  lng/lat 为可选（WGS-84 当前位置）：携带时后端支持「附近的银行」等周边搜索 */
export async function extractDest(
  inputText: string,
  lng?: number,
  lat?: number
): Promise<DestExtractResponse> {
  const body: { inputText: string; lng?: number; lat?: number } = { inputText };
  if (typeof lng === 'number' && typeof lat === 'number' && Number.isFinite(lng) && Number.isFinite(lat)) {
    body.lng = lng;
    body.lat = lat;
  }
  return unwrap(await client.post('/agent/dest', body));
}

/** 办事准备：生成携带清单 + 大致流程（纯生成，语音播报用，不落库） */
export async function generateErrandPrep(
  inputText: string,
  destName?: string
): Promise<ErrandPrep> {
  return unwrap(await client.post('/agent/errand-prep', { inputText, destName }));
}

/** 办事准备：把已生成的清单落库挂到 trip 上 + 通知亲友 */
export async function saveErrandPrep(req: {
  tripId: number;
  errandType: string;
  items: string[];
  steps: string[];
  source?: string;
  confidence?: string;
}): Promise<void> {
  await client.post('/agent/errand-prep/save', req);
}

/** 查询行程上的办事清单（盲人/亲友/志愿者） */
export async function getErrandPrepByTrip(tripId: number): Promise<ErrandPrep | null> {
  return unwrap(await client.get(`/agent/errand-prep/trip/${tripId}`));
}

/** 现场勾选已核验材料 */
export async function updateErrandPrepChecks(
  tripId: number,
  checkedItems: string[]
): Promise<ErrandPrep> {
  return unwrap(await client.put(`/agent/errand-prep/trip/${tripId}/checks`, { checkedItems }));
}
