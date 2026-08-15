import { useEffect, useState } from 'react';
import { Table, Tag, Button, Select, Space, Modal, Form, Input, Switch, InputNumber, message } from 'antd';
import { getPlaces, createPlace, updatePlace, togglePlaceStatus } from '../api/places';

const CATEGORY_MAP: Record<string, string> = {
  HOSPITAL: '医院', BANK: '银行', PHARMACY: '药房', SUPERMARKET: '超市',
  CIVIL_AFFAIRS: '民政局', COMMUNITY: '社区中心', POST: '邮政', TELECOM: '电信',
  STATION: '车站', PARK: '公园',
};

const PRIORITY_MAP: Record<number, { label: string; color: string }> = {
  0: { label: 'P0', color: 'red' },
  1: { label: 'P1', color: 'orange' },
  2: { label: 'P2', color: 'default' },
};

// 场所管理：CRUD + 类别筛选 + 启禁用
export default function PlacesPage() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchList = () => {
    setLoading(true);
    getPlaces({ page, size: 10, category: categoryFilter })
      .then((res) => { setList(res.data.data.rows ?? []); setTotal(res.data.data.total ?? 0); })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchList(); }, [page, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ category: 'HOSPITAL', priority: 1, status: 1, guideDogFriendly: false, wheelchairAccessible: false });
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
      const body = { ...values, guideDogFriendly: !!values.guideDogFriendly, wheelchairAccessible: !!values.wheelchairAccessible };
      const action = editing ? updatePlace(editing.id, body) : createPlace(body);
      action.then(() => {
        message.success(editing ? '已更新' : '已创建');
        setModalOpen(false);
        fetchList();
      }).finally(() => setSaving(false));
    });
  };

  const handleToggle = (record: any) => {
    const newStatus = record.status === 1 ? 0 : 1;
    Modal.confirm({
      title: newStatus === 1 ? '确认启用？' : '确认禁用？',
      onOk: () => togglePlaceStatus(record.id, newStatus).then(() => {
        message.success(newStatus === 1 ? '已启用' : '已禁用');
        fetchList();
      }),
    });
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', width: 160 },
    { title: '类别', dataIndex: 'category', width: 90, render: (v: string) => <Tag color="blue">{CATEGORY_MAP[v] ?? v}</Tag> },
    { title: '地址', dataIndex: 'address', ellipsis: true },
    { title: '电话', dataIndex: 'phone', width: 120 },
    { title: '优先级', dataIndex: 'priority', width: 70, render: (v: number) => <Tag color={PRIORITY_MAP[v]?.color}>{PRIORITY_MAP[v]?.label ?? v}</Tag> },
    { title: '导盲犬', dataIndex: 'guideDogFriendly', width: 70, render: (v: boolean) => v ? <Tag color="success">是</Tag> : <Tag>否</Tag> },
    { title: '轮椅', dataIndex: 'wheelchairAccessible', width: 70, render: (v: boolean) => v ? <Tag color="success">是</Tag> : <Tag>否</Tag> },
    { title: '状态', dataIndex: 'status', width: 70, render: (s: number) => s === 1 ? <Tag color="success">启用</Tag> : <Tag color="error">禁用</Tag> },
    {
      title: '操作', width: 150,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" onClick={() => openEdit(r)}>编辑</Button>
          <Button size="small" danger={r.status === 1} onClick={() => handleToggle(r)}>{r.status === 1 ? '禁用' : '启用'}</Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>场所管理</h2>

      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="类别筛选" allowClear style={{ width: 120 }} onChange={(v) => { setCategoryFilter(v); setPage(1); }}
          options={Object.entries(CATEGORY_MAP).map(([k, label]) => ({ value: k, label }))} />
        <Button type="primary" onClick={openCreate}>新增场所</Button>
      </Space>

      <Table dataSource={list} columns={columns} rowKey="id" loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage }} />

      <Modal title={editing ? '编辑场所' : '新增场所'} open={modalOpen} onOk={handleSubmit} onCancel={() => setModalOpen(false)} confirmLoading={saving}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="category" label="类别" rules={[{ required: true }]}>
            <Select options={Object.entries(CATEGORY_MAP).map(([k, label]) => ({ value: k, label }))} />
          </Form.Item>
          <Form.Item name="address" label="地址" rules={[{ required: true, message: '请输入地址' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="电话">
            <Input />
          </Form.Item>
          <Form.Item name="openingHours" label="营业时间">
            <Input placeholder="09:00-18:00" />
          </Form.Item>
          <Form.Item name="bleUuid" label="蓝牙 Beacon UUID">
            <Input placeholder="可选" />
          </Form.Item>
          <Form.Item name="priority" label="优先级">
            <Select options={[{ value: 0, label: 'P0 最高' }, { value: 1, label: 'P1 中等' }, { value: 2, label: 'P2 普通' }]} />
          </Form.Item>
          <Form.Item name="guideDogFriendly" label="导盲犬友好" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="wheelchairAccessible" label="轮椅可通行" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="status" label="状态" hidden>
            <InputNumber />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
