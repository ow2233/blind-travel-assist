import { useEffect, useState } from 'react';
import { Table, Tag, Drawer, Descriptions, Space, Tabs, Select, Button, Modal, Input, message } from 'antd';
import { getActiveTrips, getAllTrips, getTripDetail, cancelTrip, reassignVolunteer, updateTripSegment } from '../api/trips';
import { getUsers } from '../api/users';

const STATUS_MAP: Record<string, string> = {
  PENDING: '待接单', MATCHED: '已匹配', IN_PROGRESS: '进行中', COMPLETED: '已完成', CANCELLED: '已取消',
};

const PURPOSE_MAP: Record<string, string> = {
  ERRAND: '办事', LEISURE: '休闲', COMMUTE: '通勤',
};

const TRANSPORT_MAP: Record<string, string> = {
  TAXI: '打车', BUS: '公交', SUBWAY: '地铁', WALK: '步行',
};

// 四段进度：key、名称、字段、可选进度
const SEGMENTS = [
  { key: 'DEPARTURE', label: '出发段', field: 'segmentDeparture' },
  { key: 'TRANSIT', label: '路程段', field: 'segmentTransit' },
  { key: 'ARRIVAL', label: '到达段', field: 'segmentArrival' },
  { key: 'SERVICE', label: '办事段', field: 'segmentService' },
];

const SEGMENT_PROGRESS_OPTIONS = [
  { value: 0, label: '未开始' },
  { value: 1, label: '进行中' },
  { value: 2, label: '已完成' },
];

// 任务监控：进行中 / 全部行程 + 详情 + 管理员干预
export default function TripsPage() {
  const [tab, setTab] = useState('active');

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>任务监控</h2>
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: 'active', label: '进行中', children: <TripTable activeOnly /> },
        { key: 'all', label: '全部行程', children: <TripTable /> },
      ]} />
    </div>
  );
}

function TripTable({ activeOnly }: { activeOnly?: boolean }) {
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<any>(null);

  // 改派
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignTrip, setReassignTrip] = useState<any>(null);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState<number | undefined>();
  const [reassigning, setReassigning] = useState(false);

  // 段进度修改
  const [segmentUpdating, setSegmentUpdating] = useState<string | undefined>();

  const fetchTrips = () => {
    setLoading(true);
    const p = { page, size: 10 };
    const req = activeOnly ? getActiveTrips(p) : getAllTrips({ ...p, status: statusFilter });
    req
      .then((res) => { setTrips(res.data.data.rows ?? []); setTotal(res.data.data.total ?? 0); })
      .catch(() => setTrips([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTrips(); }, [page, statusFilter, activeOnly]);

  const showDetail = (tripId: number) => {
    getTripDetail(tripId).then((res) => { setDetail(res.data.data); setDetailOpen(true); });
  };

  const handleCancel = (trip: any) => {
    let reason = '管理员操作';
    Modal.confirm({
      title: `确认取消行程 ${trip.tripNo}？`,
      content: <Input placeholder="取消原因（可选）" onChange={(e) => { reason = e.target.value || '管理员操作'; }} />,
      onOk: () => cancelTrip(trip.id, reason).then(() => { message.success('已取消'); fetchTrips(); }),
    });
  };

  const openReassign = (trip: any) => {
    setReassignTrip(trip);
    setSelectedVolunteer(undefined);
    getUsers({ role: 'VOLUNTEER', size: 100 }).then((res) => setVolunteers(res.data.data.rows ?? []));
    setReassignOpen(true);
  };

  const confirmReassign = () => {
    if (!reassignTrip || !selectedVolunteer) return;
    setReassigning(true);
    reassignVolunteer(reassignTrip.id, selectedVolunteer)
      .then(() => { message.success('已改派'); setReassignOpen(false); fetchTrips(); })
      .finally(() => setReassigning(false));
  };

  // 修改段进度：DEPARTURE/TRANSIT/ARRIVAL/SERVICE
  const handleSegmentChange = (tripId: number, segmentType: string, progress: number) => {
    setSegmentUpdating(segmentType);
    updateTripSegment(tripId, segmentType, progress)
      .then(() => {
        message.success(`${SEGMENTS.find(s => s.key === segmentType)?.label ?? segmentType}已更新`);
        fetchTrips();
        return getTripDetail(tripId);
      })
      .then((res) => setDetail(res.data.data))
      .catch(() => message.error('更新失败'))
      .finally(() => setSegmentUpdating(undefined));
  };

  const columns = [
    { title: '任务编号', dataIndex: 'tripNo', width: 140 },
    { title: '盲人', dataIndex: 'blindUserName', width: 80, render: (v: string) => v ?? '—' },
    { title: '起点', dataIndex: 'originName', ellipsis: true },
    { title: '目的地', dataIndex: 'destName', ellipsis: true },
    { title: '目的', dataIndex: 'purpose', width: 60, render: (v: string) => PURPOSE_MAP[v] ?? v },
    { title: '方式', dataIndex: 'transportType', width: 60, render: (v: string) => TRANSPORT_MAP[v] ?? v },
    { title: '状态', dataIndex: 'status', width: 80, render: (v: string) => <Tag>{STATUS_MAP[v] ?? v}</Tag> },
    { title: '计划时间', dataIndex: 'scheduledTime', width: 160 },
    {
      title: '操作', width: 210,
      render: (_: any, r: any) => (
        <Space size="small" wrap>
          <a onClick={() => showDetail(r.id)}>详情</a>
          {(r.status === 'PENDING' || r.status === 'MATCHED' || r.status === 'IN_PROGRESS') && (
            <Button size="small" danger onClick={() => handleCancel(r)}>取消</Button>
          )}
          {(r.status === 'MATCHED' || r.status === 'IN_PROGRESS') && (
            <Button size="small" onClick={() => openReassign(r)}>改派</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      {!activeOnly && (
        <Select placeholder="状态筛选" allowClear style={{ width: 130, marginBottom: 16 }} onChange={(v) => { setStatusFilter(v); setPage(1); }}
          options={Object.entries(STATUS_MAP).map(([k, label]) => ({ value: k, label }))} />
      )}

      <Table dataSource={trips} columns={columns} rowKey="id" loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage }} />

      <Drawer title="任务详情" open={detailOpen} onClose={() => setDetailOpen(false)} width={480}>
        {detail && (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="任务编号">{detail.tripNo}</Descriptions.Item>
            <Descriptions.Item label="盲人用户">{detail.blindUserName ?? detail.blindUserId}</Descriptions.Item>
            <Descriptions.Item label="志愿者">{detail.volunteerName ?? detail.volunteerId ?? '未分配'}</Descriptions.Item>
            <Descriptions.Item label="起点">{detail.originName}</Descriptions.Item>
            <Descriptions.Item label="目的地">{detail.destName}</Descriptions.Item>
            <Descriptions.Item label="目的">{PURPOSE_MAP[detail.purpose] ?? detail.purpose}</Descriptions.Item>
            <Descriptions.Item label="出行方式">{TRANSPORT_MAP[detail.transportType] ?? detail.transportType}</Descriptions.Item>
            <Descriptions.Item label="状态"><Tag>{STATUS_MAP[detail.status] ?? detail.status}</Tag></Descriptions.Item>
            {SEGMENTS.map((s) => (
              <Descriptions.Item label={s.label} key={s.key}>
                <Space size="small">
                  <Select
                    size="small"
                    style={{ width: 110 }}
                    value={detail[s.field]}
                    loading={segmentUpdating === s.key}
                    disabled={detail.status === 'CANCELLED' || detail.status === 'COMPLETED'}
                    options={SEGMENT_PROGRESS_OPTIONS}
                    onChange={(v) => handleSegmentChange(detail.id, s.key, v)}
                  />
                  <span style={{ color: '#60646c', fontSize: 12 }}>修改后盲人端约20秒内自动播报</span>
                </Space>
              </Descriptions.Item>
            ))}
            <Descriptions.Item label="计划时间">{detail.scheduledTime}</Descriptions.Item>
            <Descriptions.Item label="开始时间">{detail.startTime ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="取消原因">{detail.cancelReason ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="SOS">{detail.sosTriggered ? <Tag color="red">已触发</Tag> : '—'}</Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>

      <Modal title="改派志愿者" open={reassignOpen} onOk={confirmReassign} onCancel={() => setReassignOpen(false)} confirmLoading={reassigning}>
        {reassignTrip && <p>行程 {reassignTrip.tripNo} → 选择新志愿者：</p>}
        <Select style={{ width: '100%' }} placeholder="选择志愿者" value={selectedVolunteer} onChange={setSelectedVolunteer}
          options={volunteers.map((v: any) => ({ value: v.id, label: `${v.realName} (${v.phone})` }))} showSearch optionFilterProp="label" />
      </Modal>
    </div>
  );
}

