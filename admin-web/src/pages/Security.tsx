import { useEffect, useState } from 'react';
import { Card, Row, Col, Table, Tag, Button, Select, Input, Modal, message, Empty } from 'antd';
import { AlertOutlined } from '@ant-design/icons';
import { getSosAlerts, getComplaints, handleComplaint, downloadSosAudio } from '../api/security';

const COMPLAINT_CATEGORY_MAP: Record<string, { color: string; label: string }> = {
  ATTITUDE: { color: 'orange', label: '态度问题' },
  NO_SHOW: { color: 'red', label: '未到场' },
  SAFETY: { color: 'volcano', label: '安全问题' },
  PRIVACY: { color: 'purple', label: '隐私问题' },
  OTHER: { color: 'default', label: '其他' },
};

const COMPLAINT_STATUS_MAP: Record<string, { color: string; label: string }> = {
  PENDING: { color: 'orange', label: '待处理' },
  INVESTIGATING: { color: 'blue', label: '调查中' },
  RESOLVED: { color: 'success', label: '已处理' },
  DISMISSED: { color: 'default', label: '已驳回' },
};

const RESULT_OPTIONS = [
  { value: 'WARNING', label: '警告' },
  { value: 'SUSPEND', label: '暂停服务' },
  { value: 'BAN', label: '封禁' },
  { value: 'CLOSE', label: '结案' },
];

// 安全中心：SOS 告警 + 投诉管理（真实数据）
export default function SecurityPage() {
  // SOS 告警
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertsTotal, setAlertsTotal] = useState(0);
  const [alertPage, setAlertPage] = useState(1);
  const [alertLoading, setAlertLoading] = useState(false);

  // 投诉
  const [complaints, setComplaints] = useState<any[]>([]);
  const [complaintTotal, setComplaintTotal] = useState(0);
  const [complaintPage, setComplaintPage] = useState(1);
  const [complaintLoading, setComplaintLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  // 处理投诉弹窗
  const [handleTarget, setHandleTarget] = useState<any>(null);
  const [handleResult, setHandleResult] = useState<string>('WARNING');
  const [handleRemark, setHandleRemark] = useState('');
  const [handling, setHandling] = useState(false);

  // SOS 录音播放
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const playAudio = (tripId: number) => {
    downloadSosAudio(tripId)
      .then(setAudioUrl)
      .catch(() => message.error('录音加载失败'));
  };

  const fetchAlerts = () => {
    setAlertLoading(true);
    getSosAlerts({ page: alertPage, size: 10 })
      .then((res) => {
        setAlerts(res.data.data.rows ?? []);
        setAlertsTotal(res.data.data.total ?? 0);
      })
      .catch(() => setAlerts([]))
      .finally(() => setAlertLoading(false));
  };

  const fetchComplaints = () => {
    setComplaintLoading(true);
    getComplaints({ page: complaintPage, size: 10, status: statusFilter })
      .then((res) => {
        setComplaints(res.data.data.rows ?? []);
        setComplaintTotal(res.data.data.total ?? 0);
      })
      .catch(() => setComplaints([]))
      .finally(() => setComplaintLoading(false));
  };

  useEffect(() => { fetchAlerts(); }, [alertPage]);
  useEffect(() => { fetchComplaints(); }, [complaintPage, statusFilter]);

  // SOS 每 30 秒轮询（时间敏感）
  useEffect(() => {
    const timer = setInterval(fetchAlerts, 30000);
    return () => clearInterval(timer);
  }, [alertPage]);

  const confirmHandle = () => {
    if (!handleTarget) return;
    setHandling(true);
    handleComplaint(handleTarget.id, handleResult, handleRemark)
      .then(() => {
        message.success('投诉已处理');
        setHandleTarget(null);
        setHandleRemark('');
        setHandleResult('WARNING');
        fetchComplaints();
      })
      .finally(() => setHandling(false));
  };

  const alertColumns = [
    { title: '任务编号', dataIndex: 'tripNo', width: 130 },
    { title: '用户', dataIndex: 'userName', width: 90 },
    { title: '目的地', dataIndex: 'destName', ellipsis: true },
    { title: 'SOS 时间', dataIndex: 'sosTime', width: 160 },
    { title: '行程状态', dataIndex: 'status', width: 90, render: (v: string) => <Tag>{v}</Tag> },
    {
      title: '录音存证', width: 110,
      render: (_: any, r: any) => (
        r.hasAudio ? (
          <Button size="small" type="link" onClick={() => playAudio(r.tripId)}>▶ 播放录音</Button>
        ) : (
          <span style={{ color: '#999' }}>无</span>
        )
      ),
    },
  ];

  const complaintColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '类别', dataIndex: 'category', width: 90, render: (v: string) => <Tag color={COMPLAINT_CATEGORY_MAP[v]?.color}>{COMPLAINT_CATEGORY_MAP[v]?.label ?? v}</Tag> },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    { title: '投诉人ID', dataIndex: 'complainantId', width: 90 },
    { title: '状态', dataIndex: 'status', width: 90, render: (v: string) => <Tag color={COMPLAINT_STATUS_MAP[v]?.color}>{COMPLAINT_STATUS_MAP[v]?.label ?? v}</Tag> },
    { title: '时间', dataIndex: 'createdAt', width: 160 },
    {
      title: '操作', width: 80,
      render: (_: any, r: any) => r.status === 'PENDING' && (
        <Button size="small" type="primary" onClick={() => setHandleTarget(r)}>处理</Button>
      ),
    },
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>安全中心</h2>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={12}>
          <Card title={<><AlertOutlined style={{ color: '#ff4d4f' }} /> SOS 告警记录</>}>
            <Table dataSource={alerts} columns={alertColumns} rowKey="tripId" size="small" loading={alertLoading}
              pagination={{ current: alertPage, total: alertsTotal, pageSize: 10, onChange: setAlertPage }}
              locale={{ emptyText: <Empty description="暂无告警记录" /> }} />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="投诉管理" extra={
            <Select placeholder="状态筛选" allowClear style={{ width: 110 }} onChange={(v) => { setStatusFilter(v); setComplaintPage(1); }}
              options={Object.entries(COMPLAINT_STATUS_MAP).map(([k, v]) => ({ value: k, label: v.label }))} />
          }>
            <Table dataSource={complaints} columns={complaintColumns} rowKey="id" size="small" loading={complaintLoading}
              pagination={{ current: complaintPage, total: complaintTotal, pageSize: 10, onChange: setComplaintPage }}
              locale={{ emptyText: <Empty description="暂无投诉" /> }} />
          </Card>
        </Col>
      </Row>

      <Card title="安全功能" style={{ marginTop: 24 }}>
        <ul style={{ lineHeight: 2, margin: 0 }}>
          <li>✅ SOS 一键告警 → 管理员实时收到</li>
          <li>✅ GPS 轨迹回放</li>
          <li>✅ SOS 录音存证（盲人端自动录音，管理员/亲友可回放）</li>
          <li>✅ 投诉/举报处理</li>
          <li>⚠️ 异常行为自动识别（Phase 2 Agent）</li>
        </ul>
      </Card>

      <Modal title="处理投诉" open={!!handleTarget} onOk={confirmHandle} onCancel={() => setHandleTarget(null)} confirmLoading={handling}>
        <p style={{ marginBottom: 12 }}>投诉：{handleTarget?.description}</p>
        <Select style={{ width: '100%', marginBottom: 12 }} value={handleResult} onChange={setHandleResult}
          options={RESULT_OPTIONS} />
        <Input.TextArea rows={3} placeholder="处理备注（可选）" value={handleRemark} onChange={(e) => setHandleRemark(e.target.value)} />
      </Modal>

      <Modal title="SOS 录音播放" open={!!audioUrl} onCancel={() => setAudioUrl(null)} footer={null}>
        {audioUrl && <audio controls autoPlay src={audioUrl} style={{ width: '100%' }} />}
        <p style={{ color: '#999', fontSize: 12, marginBottom: 0 }}>
          录音为盲人触发 SOS 时自动采集的现场声音，供事后存证回放。
        </p>
      </Modal>
    </div>
  );
}
