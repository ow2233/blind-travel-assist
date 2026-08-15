import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Spin } from 'antd';
import { UserOutlined, EnvironmentOutlined, CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid,
} from 'recharts';
import { getDashboard } from '../api/dashboard';

const PIE_COLORS = ['#1677ff', '#52c41a', '#fa8c16'];
const BAR_COLOR = '#1677ff';

// 数据总览：核心指标卡片 + 分布图表
export default function DashboardPage() {
  const [data, setData] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboard().then((res) => setData(res.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const cards = [
    { title: '总用户数', value: data?.totalUsers ?? 0, icon: <UserOutlined />, color: '#1677ff' },
    { title: '今日出行', value: data?.todayTrips ?? 0, icon: <EnvironmentOutlined />, color: '#52c41a' },
    { title: '已完成', value: data?.completedTrips ?? 0, icon: <CheckCircleOutlined />, color: '#13c2c2' },
    { title: '待审核志愿者', value: data?.pendingAudits ?? 0, icon: <WarningOutlined />, color: '#fa8c16' },
  ];

  // 用户角色分布（管理员+亲友合并为"其他"）
  const others = (data?.totalUsers ?? 0) - (data?.blindCount ?? 0) - (data?.volunteerCount ?? 0);
  const roleData = [
    { name: '视障用户', value: data?.blindCount ?? 0 },
    { name: '志愿者', value: data?.volunteerCount ?? 0 },
    { name: '管理员/亲友', value: Math.max(others, 0) },
  ];

  // 任务状态分布
  const tripData = [
    { name: '今日出行', value: data?.todayTrips ?? 0 },
    { name: '进行中', value: data?.activeTrips ?? 0 },
    { name: '已完成', value: data?.completedTrips ?? 0 },
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>数据总览</h2>
      <Row gutter={[24, 24]}>
        {cards.map((c) => (
          <Col xs={24} sm={12} lg={6} key={c.title}>
            <Card>
              <Statistic title={c.title} value={c.value} prefix={<span style={{ color: c.color }}>{c.icon}</span>} />
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="用户角色分布">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={roleData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {roleData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="任务状态分布">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={tripData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" name="数量" fill={BAR_COLOR} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
        <Col span={24}>
          <Card title="快速统计">
            <Row gutter={48}>
              <Col><Statistic title="视障用户" value={data?.blindCount ?? 0} /></Col>
              <Col><Statistic title="志愿者" value={data?.volunteerCount ?? 0} /></Col>
              <Col><Statistic title="进行中任务" value={data?.activeTrips ?? 0} /></Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
