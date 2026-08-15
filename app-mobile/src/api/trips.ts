/**
 * 行程接口：盲人建单/查询/状态/四段进度 + 志愿者接单 + 轨迹回放。
 */
import { client, unwrap } from './client';
import type {
  PageResult,
  SegmentType,
  Trip,
  TripCreateRequest,
  TripStatus,
  TripTrackResponse,
} from '@/types/api';

export async function createTrip(req: TripCreateRequest): Promise<Trip> {
  return unwrap(await client.post('/trips', req));
}

export async function myTrips(page = 1, size = 20): Promise<PageResult<Trip>> {
  return unwrap(await client.get('/trips/my', { params: { page, size } }));
}

export async function tripDetail(tripId: number): Promise<Trip> {
  return unwrap(await client.get(`/trips/${tripId}`));
}

export async function updateTripStatus(
  tripId: number,
  status: TripStatus,
  cancelReason?: string
): Promise<Trip> {
  return unwrap(
    await client.put(`/trips/${tripId}/status`, { status, cancelReason })
  );
}

/** 更新四段进度：progress 0/1/2 */
export async function updateSegment(
  tripId: number,
  segmentType: SegmentType,
  progress: number
): Promise<void> {
  return unwrap(
    await client.put(`/trips/${tripId}/segments/${segmentType}`, null, {
      params: { progress },
    })
  );
}

/** 志愿者：可接任务列表 */
export async function availableTrips(page = 1, size = 20): Promise<PageResult<Trip>> {
  return unwrap(await client.get('/trips/available', { params: { page, size } }));
}

/** 志愿者：接单 */
export async function acceptTrip(tripId: number): Promise<Trip> {
  return unwrap(await client.post(`/trips/${tripId}/accept`));
}

/** 志愿者：门口接到人（到达完成，开始办事） */
export async function confirmMeetup(tripId: number): Promise<Trip> {
  return unwrap(await client.post(`/trips/${tripId}/meet`));
}

/** 志愿者：我接过的任务（进行中优先） */
export async function volunteerMine(page = 1, size = 20): Promise<PageResult<Trip>> {
  return unwrap(await client.get('/trips/volunteer/mine', { params: { page, size } }));
}

/** 行程轨迹回放（盲人本人/绑定亲友/志愿者/ADMIN） */
export async function getTripTrack(tripId: number): Promise<TripTrackResponse> {
  return unwrap(await client.get(`/trips/${tripId}/track`));
}
