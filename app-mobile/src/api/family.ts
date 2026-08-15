/**
 * 亲友绑定接口。
 * 后端对应：/api/v1/family/*（Phase 1.3 新增，V4__family_bindings 表）
 */
import { client, unwrap } from './client';
import type { FamilyBinding, IncomingBinding, PageResult, Trip } from '@/types/api';

export interface BindRequest {
  blindPhone: string;
  relation?: string; // SPOUSE / PARENT / CHILD / FRIEND ...
}

export async function createBinding(req: BindRequest): Promise<FamilyBinding> {
  return unwrap(await client.post('/family/bindings', req));
}

export async function listBindings(): Promise<FamilyBinding[]> {
  const data = await unwrap<FamilyBinding[] | { rows: FamilyBinding[]; total: number }>(
    await client.get('/family/bindings')
  );
  return Array.isArray(data) ? data : (data?.rows ?? []);
}

export async function removeBinding(blindUserId: number): Promise<void> {
  return unwrap(await client.delete(`/family/bindings/${blindUserId}`));
}

/** 查看某盲人的行程列表（仅已确认绑定） */
export async function blindTrips(
  blindUserId: number,
  page = 1,
  size = 20
): Promise<PageResult<Trip>> {
  return unwrap(await client.get(`/family/blind/${blindUserId}/trips`, { params: { page, size } }));
}

/** 盲人：待确认的亲友申请 */
export async function listIncomingBindings(): Promise<IncomingBinding[]> {
  const data = await unwrap<IncomingBinding[]>(await client.get('/family/incoming'));
  return Array.isArray(data) ? data : [];
}

export async function confirmBinding(id: number): Promise<void> {
  return unwrap(await client.put(`/family/incoming/${id}/confirm`));
}

export async function rejectBinding(id: number): Promise<void> {
  return unwrap(await client.put(`/family/incoming/${id}/reject`));
}
