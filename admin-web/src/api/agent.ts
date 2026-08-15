import client from './client';

// ========== 模板管理 ==========

// 模板列表
export function getTemplates(params: { page?: number; size?: number; agentType?: string }) {
  return client.get('/admin/agent/templates', { params });
}

// 创建模板
export function createTemplate(data: Record<string, unknown>) {
  return client.post('/admin/agent/templates', data);
}

// 编辑模板（仅 DRAFT）
export function updateTemplate(id: number, data: Record<string, unknown>) {
  return client.put(`/admin/agent/templates/${id}`, data);
}

// 激活模板
export function activateTemplate(id: number) {
  return client.put(`/admin/agent/templates/${id}/activate`);
}

// 废弃模板
export function deprecateTemplate(id: number) {
  return client.put(`/admin/agent/templates/${id}/deprecate`);
}

// ========== 测试调用 ==========

// 测试 Agent 调用
export function testAgent(data: {
  agentType: string;
  inputText: string;
  relatedType?: string;
  relatedId?: number;
  temperatureOverride?: number;
  maxTokensOverride?: number;
  conversationContext?: string;
}) {
  return client.post('/admin/agent/test', data);
}

// ========== 调用日志 ==========

// 调用日志列表
export function getAgentLogs(params: { page?: number; size?: number; agentType?: string; userId?: number }) {
  return client.get('/admin/agent/logs', { params });
}

// 日志详情（完整 input/output）
export function getAgentLogDetail(id: number) {
  return client.get(`/admin/agent/logs/${id}`);
}
