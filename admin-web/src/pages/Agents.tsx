import { useEffect, useState } from 'react';
import {
  Tabs, Table, Tag, Button, Select, Space, Modal, Form, Input, InputNumber, Card, Descriptions, Drawer, message,
} from 'antd';
import {
  getTemplates, createTemplate, updateTemplate, activateTemplate, deprecateTemplate,
  testAgent, getAgentLogs, getAgentLogDetail,
} from '../api/agent';

const AGENT_TYPE_MAP: Record<string, string> = {
  VOICE_ASSISTANT: '语音出行管家', EXCEPTION_HANDLER: '异常处理',
  SECURITY_MONITOR: '安全监控', DISPATCH: '志愿者调度',
};

const TEMPLATE_STATUS_MAP: Record<string, { color: string; label: string }> = {
  DRAFT: { color: 'default', label: '草稿' },
  ACTIVE: { color: 'success', label: '激活' },
  DEPRECATED: { color: 'warning', label: '废弃' },
};

const CALL_STATUS_MAP: Record<string, { color: string; label: string }> = {
  SUCCESS: { color: 'success', label: '成功' },
  ERROR: { color: 'error', label: '错误' },
  TIMEOUT: { color: 'warning', label: '超时' },
};

// Agent 管理：模板管理 + 测试调用 + 调用日志
export default function AgentsPage() {
  const [activeTab, setActiveTab] = useState('templates');

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>Agent 管理</h2>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'templates', label: '模板管理', children: <TemplateTab /> },
        { key: 'test', label: '测试调用', children: <TestTab /> },
        { key: 'logs', label: '调用日志', children: <LogsTab /> },
      ]} />
    </div>
  );
}

// ============ Tab 1: 模板管理 ============
function TemplateTab() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [typeFilter, setTypeFilter] = useState<string | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchList = () => {
    setLoading(true);
    getTemplates({ page, size: 10, agentType: typeFilter })
      .then((res) => { setList(res.data.data.rows ?? []); setTotal(res.data.data.total ?? 0); })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchList(); }, [page, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ agentType: 'VOICE_ASSISTANT', temperature: 0.3, maxTokens: 500 });
    setModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      setSaving(true);
      const action = editing ? updateTemplate(editing.id, values) : createTemplate(values);
      action.then(() => {
        message.success(editing ? '已更新' : '已创建');
        setModalOpen(false);
        fetchList();
      }).finally(() => setSaving(false));
    });
  };

  const handleActivate = (id: number) => {
    Modal.confirm({ title: '确认激活该模板？同类型的激活模板将自动降级。', onOk: () => activateTemplate(id).then(() => { message.success('已激活'); fetchList(); }) });
  };

  const handleDeprecate = (id: number) => {
    Modal.confirm({ title: '确认废弃该模板？', onOk: () => deprecateTemplate(id).then(() => { message.success('已废弃'); fetchList(); }) });
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '类型', dataIndex: 'agentType', width: 120, render: (v: string) => <Tag color="purple">{AGENT_TYPE_MAP[v] ?? v}</Tag> },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '版本', dataIndex: 'version', width: 60 },
    { title: '状态', dataIndex: 'status', width: 80, render: (v: string) => <Tag color={TEMPLATE_STATUS_MAP[v]?.color}>{TEMPLATE_STATUS_MAP[v]?.label ?? v}</Tag> },
    { title: '温度', dataIndex: 'temperature', width: 60 },
    { title: 'Token', dataIndex: 'maxTokens', width: 80 },
    {
      title: '操作', width: 200,
      render: (_: any, r: any) => (
        <Space>
          {r.status === 'DRAFT' && <Button size="small" onClick={() => openEdit(r)}>编辑</Button>}
          {(r.status === 'DRAFT' || r.status === 'DEPRECATED') && (
            <Button size="small" type="primary" onClick={() => handleActivate(r.id)}>激活</Button>
          )}
          {r.status === 'ACTIVE' && <Button size="small" danger onClick={() => handleDeprecate(r.id)}>废弃</Button>}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="类型筛选" allowClear style={{ width: 150 }} onChange={(v) => { setTypeFilter(v); setPage(1); }}
          options={Object.entries(AGENT_TYPE_MAP).map(([k, label]) => ({ value: k, label }))} />
        <Button type="primary" onClick={openCreate}>新增模板</Button>
      </Space>

      <Table dataSource={list} columns={columns} rowKey="id" loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage }} />

      <Modal title={editing ? '编辑模板' : '新增模板'} open={modalOpen} onOk={handleSubmit} onCancel={() => setModalOpen(false)} confirmLoading={saving} width={640}>
        <Form form={form} layout="vertical">
          <Form.Item name="agentType" label="Agent 类型" rules={[{ required: true, message: '请选择类型' }]}>
            <Select options={Object.entries(AGENT_TYPE_MAP).map(([k, label]) => ({ value: k, label }))} />
          </Form.Item>
          <Form.Item name="name" label="模板名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="systemPrompt" label="系统提示词" rules={[{ required: true, message: '请输入提示词' }]}>
            <Input.TextArea rows={8} />
          </Form.Item>
          <Space size="large">
            <Form.Item name="temperature" label="温度" rules={[{ required: true }]}>
              <InputNumber min={0} max={1} step={0.1} />
            </Form.Item>
            <Form.Item name="maxTokens" label="最大 Token" rules={[{ required: true }]}>
              <InputNumber min={100} max={100000} step={100} />
            </Form.Item>
          </Space>
          <Form.Item name="outputConstraints" label="输出约束 (JSON)">
            <Input.TextArea rows={3} placeholder='{"max_length": 80, "forbidden_phrases": []}' />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

// ============ Tab 2: 测试调用 ============
function TestTab() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTest = (values: any) => {
    setLoading(true);
    setResult(null);
    setError(null);
    testAgent(values)
      .then((res) => {
        const d = res.data.data;
        if (d?.callStatus === 'SUCCESS') setResult(d);
        else setError(d?.outputText || `调用失败: ${d?.callStatus ?? '未知错误'}`);
      })
      .catch((err: any) => setError(err?.response?.data?.message ?? '请求失败'))
      .finally(() => setLoading(false));
  };

  return (
    <Card title="Agent 调试测试">
      <Form form={form} layout="vertical" onFinish={handleTest} initialValues={{ agentType: 'VOICE_ASSISTANT' }}>
        <Form.Item name="agentType" label="Agent 类型" rules={[{ required: true }]}>
          <Select options={Object.entries(AGENT_TYPE_MAP).map(([k, label]) => ({ value: k, label }))} />
        </Form.Item>
        <Form.Item name="inputText" label="输入文本" rules={[{ required: true, message: '请输入测试文本' }]}>
          <Input.TextArea rows={4} placeholder="输入需要测试的文本，例如：明天上午我要去协和医院挂号" />
        </Form.Item>
        <Space size="large">
          <Form.Item name="temperatureOverride" label="温度覆盖（可选）">
            <InputNumber min={0} max={1} step={0.1} />
          </Form.Item>
          <Form.Item name="maxTokensOverride" label="Token 覆盖（可选）">
            <InputNumber min={100} max={100000} step={100} />
          </Form.Item>
        </Space>
        <Form.Item name="conversationContext" label="对话历史（可选）">
          <Input.TextArea rows={2} placeholder="多轮对话上下文" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>发送测试</Button>
        </Form.Item>
      </Form>

      {result && (
        <Card title="测试结果" size="small" style={{ marginTop: 16, background: '#fafafa' }}>
          <Descriptions column={2} size="small" bordered>
            <Descriptions.Item label="状态"><Tag color="success">成功</Tag></Descriptions.Item>
            <Descriptions.Item label="延迟">{result.latencyMs}ms</Descriptions.Item>
            <Descriptions.Item label="Token 消耗">{result.actualTokens}</Descriptions.Item>
            <Descriptions.Item label="日志 ID">{result.logId}</Descriptions.Item>
          </Descriptions>
          <div style={{ marginTop: 12 }}>
            <strong>输出：</strong>
            <pre style={{ background: '#fff', padding: 12, borderRadius: 4, whiteSpace: 'pre-wrap', marginTop: 8 }}>{result.outputText}</pre>
          </div>
        </Card>
      )}

      {error && <div style={{ marginTop: 16 }}><Tag color="error">调用失败</Tag><pre style={{ marginTop: 8 }}>{error}</pre></div>}
    </Card>
  );
}

// ============ Tab 3: 调用日志 ============
function LogsTab() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [typeFilter, setTypeFilter] = useState<string | undefined>();

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<any>(null);

  const fetchList = () => {
    setLoading(true);
    getAgentLogs({ page, size: 10, agentType: typeFilter })
      .then((res) => { setList(res.data.data.rows ?? []); setTotal(res.data.data.total ?? 0); })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchList(); }, [page, typeFilter]);

  const showDetail = (id: number) => {
    getAgentLogDetail(id).then((res) => {
      setDetail(res.data.data);
      setDetailOpen(true);
    });
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '类型', dataIndex: 'agentType', width: 120, render: (v: string) => <Tag color="purple">{AGENT_TYPE_MAP[v] ?? v}</Tag> },
    { title: '用户', dataIndex: 'userName', width: 90, render: (v: string) => v ?? '—' },
    { title: '状态', dataIndex: 'callStatus', width: 70, render: (v: string) => <Tag color={CALL_STATUS_MAP[v]?.color}>{CALL_STATUS_MAP[v]?.label ?? v}</Tag> },
    { title: 'Tokens', dataIndex: 'actualTokens', width: 70 },
    { title: '延迟(ms)', dataIndex: 'latencyMs', width: 80 },
    { title: '时间', dataIndex: 'createdAt', width: 160 },
    { title: '操作', width: 60, render: (_: any, r: any) => <a onClick={() => showDetail(r.id)}>详情</a> },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="类型筛选" allowClear style={{ width: 150 }} onChange={(v) => { setTypeFilter(v); setPage(1); }}
          options={Object.entries(AGENT_TYPE_MAP).map(([k, label]) => ({ value: k, label }))} />
      </Space>

      <Table dataSource={list} columns={columns} rowKey="id" loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage }} />

      <Drawer title="调用日志详情" open={detailOpen} onClose={() => setDetailOpen(false)} width={640}>
        {detail && (
          <>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label="类型"><Tag color="purple">{AGENT_TYPE_MAP[detail.agentType] ?? detail.agentType}</Tag></Descriptions.Item>
              <Descriptions.Item label="状态"><Tag color={CALL_STATUS_MAP[detail.callStatus]?.color}>{CALL_STATUS_MAP[detail.callStatus]?.label ?? detail.callStatus}</Tag></Descriptions.Item>
              <Descriptions.Item label="Prompt 版本">v{detail.promptVersion}</Descriptions.Item>
              <Descriptions.Item label="用户">{detail.userName ?? detail.userId ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Temperature">{detail.temperature}</Descriptions.Item>
              <Descriptions.Item label="Tokens">{detail.actualTokens}</Descriptions.Item>
              <Descriptions.Item label="延迟">{detail.latencyMs}ms</Descriptions.Item>
              <Descriptions.Item label="时间">{detail.createdAt}</Descriptions.Item>
            </Descriptions>
            <h4 style={{ marginTop: 16 }}>输入：</h4>
            <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, whiteSpace: 'pre-wrap' }}>{detail.inputText}</pre>
            <h4>输出：</h4>
            <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, whiteSpace: 'pre-wrap' }}>{detail.outputText}</pre>
            {detail.errorMsg && <>
              <h4>错误：</h4>
              <pre style={{ background: '#fff1f0', padding: 12, borderRadius: 4, whiteSpace: 'pre-wrap' }}>{detail.errorMsg}</pre>
            </>}
          </>
        )}
      </Drawer>
    </div>
  );
}
