import { useEffect, useState } from 'react';
import { Table, Tag, Button, message, Select, Space, Modal, Drawer, Descriptions } from 'antd';
import { getUsers, toggleUserStatus, getUserDetail } from '../api/users';
import { getPendingVolunteers, auditVolunteer } from '../api/volunteers';

const ROLE_MAP: Record<string, { color: string; label: string }> = {
  BLIND: { color: 'blue', label: '盲人' },
  VOLUNTEER: { color: 'green', label: '志愿者' },
  ADMIN: { color: 'red', label: '管理员' },
  FAMILY: { color: 'purple', label: '亲友' },
};

// 用户管理：用户列表 + 志愿者审核
export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [roleFilter, setRoleFilter] = useState<string | undefined>();

  // 待审核志愿者
  const [pending, setPending] = useState<any[]>([]);
  const [pendingTotal, setPendingTotal] = useState(0);

  // 用户详情
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<any>(null);

  const fetchUsers = () => {
    setLoading(true);
    getUsers({ page, size: 10, role: roleFilter })
      .then((res) => {
        setUsers(res.data.data.rows);
        setTotal(res.data.data.total);
      })
      .finally(() => setLoading(false));
  };

  const fetchPending = () => {
    getPendingVolunteers({ page: 1, size: 20 }).then((res) => {
      setPending(res.data.data.rows);
      setPendingTotal(res.data.data.total);
    });
  };

  useEffect(() => { fetchUsers(); }, [page, roleFilter]);
  useEffect(() => { fetchPending(); }, []);

  const handleToggle = (userId: number, current: number) => {
    const newStatus = current === 1 ? 0 : 1;
    toggleUserStatus(userId, newStatus).then(() => {
      message.success(newStatus === 1 ? '已解冻' : '已冻结');
      fetchUsers();
    });
  };

  const showDetail = (userId: number) => {
    getUserDetail(userId).then((res) => {
      setDetail(res.data.data);
      setDetailOpen(true);
    });
  };

  const handleAudit = (profileId: number, status: string) => {
    Modal.confirm({
      title: status === 'APPROVED' ? '确认通过？' : '确认拒绝？',
      onOk: () => auditVolunteer(profileId, status, '').then(() => {
        message.success(status === 'APPROVED' ? '已通过' : '已拒绝');
        fetchPending();
      }),
    });
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '姓名', dataIndex: 'realName', width: 100 },
    { title: '手机号', dataIndex: 'phone', width: 130 },
    {
      title: '角色', dataIndex: 'role', width: 90,
      render: (r: string) => <Tag color={ROLE_MAP[r]?.color}>{ROLE_MAP[r]?.label ?? r}</Tag>,
    },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: (s: number) => s === 1 ? <Tag color="success">正常</Tag> : <Tag color="error">冻结</Tag>,
    },
    {
      title: '操作', width: 150,
      render: (_: any, record: any) => (
        <Space>
          <Button size="small" onClick={() => showDetail(record.id)}>详情</Button>
          <Button size="small" danger={record.status === 1} onClick={() => handleToggle(record.id, record.status)}>
            {record.status === 1 ? '冻结' : '解冻'}
          </Button>
        </Space>
      ),
    },
  ];

  const pendingColumns = [
    { title: '志愿者ID', dataIndex: 'userId', width: 90 },
    { title: '姓名', dataIndex: 'realName', width: 100 },
    { title: '等级', dataIndex: 'volunteerLevel', width: 80, render: (v: string) => <Tag>{v}</Tag> },
    { title: '工作场所', dataIndex: 'workplace', ellipsis: true },
    {
      title: '操作', width: 160,
      render: (_: any, record: any) => (
        <Space>
          <Button size="small" type="primary" onClick={() => handleAudit(record.id, 'APPROVED')}>通过</Button>
          <Button size="small" danger onClick={() => handleAudit(record.id, 'REJECTED')}>拒绝</Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>用户管理</h2>

      {pendingTotal > 0 && (
        <>
          <h3>待审核志愿者 ({pendingTotal})</h3>
          <Table dataSource={pending} columns={pendingColumns} rowKey="id" pagination={false} style={{ marginBottom: 32 }} size="small" />
        </>
      )}

      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="角色筛选" allowClear style={{ width: 120 }} onChange={(v) => { setRoleFilter(v); setPage(1); }}
          options={Object.entries(ROLE_MAP).map(([k, v]) => ({ value: k, label: v.label }))} />
      </Space>

      <Table dataSource={users} columns={columns} rowKey="id" loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage }} />

      <Drawer title="用户详情" open={detailOpen} onClose={() => setDetailOpen(false)} width={500}>
        {detail && (
          <>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="ID">{detail.user?.id}</Descriptions.Item>
              <Descriptions.Item label="姓名">{detail.user?.realName}</Descriptions.Item>
              <Descriptions.Item label="手机号">{detail.user?.phone}</Descriptions.Item>
              <Descriptions.Item label="用户名">{detail.user?.username ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="角色">
                <Tag color={ROLE_MAP[detail.user?.role]?.color}>{ROLE_MAP[detail.user?.role]?.label ?? detail.user?.role}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {detail.user?.status === 1 ? <Tag color="success">正常</Tag> : <Tag color="error">冻结</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="性别">
                {detail.user?.gender === 1 ? '男' : detail.user?.gender === 2 ? '女' : '未设置'}
              </Descriptions.Item>
              <Descriptions.Item label="残疾类型">{detail.user?.disabilityType ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="实名认证">
                {detail.user?.verified ? <Tag color="success">已认证</Tag> : <Tag>未认证</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="注册时间">{detail.user?.createdAt ?? '—'}</Descriptions.Item>
            </Descriptions>

            {detail.volunteerProfile && (
              <>
                <h4 style={{ marginTop: 16 }}>志愿者资料</h4>
                <Descriptions column={1} size="small" bordered>
                  <Descriptions.Item label="等级">
                    <Tag color={detail.volunteerProfile?.volunteerLevel === 'GREEN' ? 'success' : detail.volunteerProfile?.volunteerLevel === 'YELLOW' ? 'warning' : 'error'}>
                      {detail.volunteerProfile?.volunteerLevel}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="工作场所">{detail.volunteerProfile?.workplace ?? '—'}</Descriptions.Item>
                  <Descriptions.Item label="信用分">{detail.volunteerProfile?.creditScore ?? 0}</Descriptions.Item>
                  <Descriptions.Item label="总行程">{detail.volunteerProfile?.totalTrips ?? 0}</Descriptions.Item>
                  <Descriptions.Item label="已完成">{detail.volunteerProfile?.completedTrips ?? 0}</Descriptions.Item>
                  <Descriptions.Item label="好评率">
                    {detail.volunteerProfile?.avgRating != null ? `${(detail.volunteerProfile.avgRating * 100).toFixed(0)}%` : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="审核状态">{detail.volunteerProfile?.auditStatus ?? '—'}</Descriptions.Item>
                </Descriptions>
              </>
            )}

            <h4 style={{ marginTop: 16 }}>统计数据</h4>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="出行次数">{detail.tripCount ?? 0}</Descriptions.Item>
              <Descriptions.Item label="SOS 次数">{detail.sosCount ?? 0}</Descriptions.Item>
            </Descriptions>
          </>
        )}
      </Drawer>
    </div>
  );
}
