/**
 * 旧「语音叫车」向导已取消，统一走语音管家。
 * 保留本路由以免收藏/旧入口 404，带入的地点名交给管家搜索。
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function RequestVoiceRedirect() {
  const { place } = useLocalSearchParams<{ place?: string }>();
  const q = typeof place === 'string' ? place.trim() : '';
  return <Redirect href={q ? `/blind/agent?q=${encodeURIComponent(q)}` : '/blind/agent'} />;
}
