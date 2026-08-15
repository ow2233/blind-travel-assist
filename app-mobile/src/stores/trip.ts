/**
 * 当前行程状态：供盲人端语音流程/SOS/导航共享。
 * 只放跨页面共享的"当前行程"，列表页数据各自本地管理。
 */
import { create } from 'zustand';
import type { Trip } from '@/types/api';

interface TripState {
  currentTrip: Trip | null;
  setCurrentTrip: (trip: Trip | null) => void;
}

export const useTripStore = create<TripState>((set) => ({
  currentTrip: null,
  setCurrentTrip: (trip) => set({ currentTrip: trip }),
}));
