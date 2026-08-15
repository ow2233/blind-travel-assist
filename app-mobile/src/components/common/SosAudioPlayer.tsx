/**
 * SOS 录音播放器（亲友/志愿者/管理员端回放存证录音）。
 * - 挂载时 GET /trips/{id}/sos/audio/meta 查是否有录音
 * - 有录音 → 下载到本地缓存（带 JWT header）→ expo-audio 播放
 * - 无录音 → 渲染不可用提示（保持布局稳定）
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { downloadSosAudio, getSosAudioMeta } from '@/api/sos';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import type { SosAudioMeta } from '@/types/api';

interface Props {
  tripId: number;
}

/** 秒 → mm:ss */
function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function SosAudioPlayer({ tripId }: Props) {
  const player = useAudioPlayer(null);
  const [meta, setMeta] = useState<SosAudioMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  // 组件卸载后播放器会被 useAudioPlayer 自动释放，
  // 用 alive 标记拦截异步下载回调里的 replace/play，避免对已释放播放器操作导致闪退
  const aliveRef = useRef(true);

  // 拉录音元信息
  useEffect(() => {
    let mounted = true;
    getSosAudioMeta(tripId)
      .then((m) => {
        if (!mounted) return;
        setMeta(m);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [tripId]);

  // 跟踪播放进度/状态
  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      setIsPlaying(status.playing);
      setProgress({ current: status.currentTime, duration: status.duration });
    });
    return () => sub.remove();
  }, [player]);

  // 卸载时仅标记 alive=false，不再手动 remove()：
  // useAudioPlayer 会在组件卸载时自动释放播放器，再 remove 会导致双重释放闪退
  useEffect(() => {
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const togglePlay = useCallback(async () => {
    if (!localUri) {
      // 首次点击：下载后播放
      setDownloading(true);
      try {
        const uri = await downloadSosAudio(tripId);
        if (!aliveRef.current) return; // 已返回上一页，播放器已释放
        setLocalUri(uri);
        player.replace(uri);
        player.play();
      } catch {
        if (aliveRef.current) {
          Alert.alert('播放失败', '求助录音下载失败，请稍后重试');
        }
      } finally {
        if (aliveRef.current) setDownloading(false);
      }
      return;
    }
    if (!aliveRef.current) return;
    if (isPlaying) {
      player.pause();
    } else {
      if (player.currentTime >= player.duration - 0.5) {
        player.seekTo(0).catch(() => {});
      }
      player.play();
    }
  }, [localUri, isPlaying, player, tripId]);

  if (loading) {
    return (
      <View style={styles.box}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.loadingText}>录音检查中…</Text>
      </View>
    );
  }

  if (!meta?.hasAudio) {
    return (
      <View style={styles.box}>
        <Text style={styles.naText}>🎙️ 该求助暂无录音存证</Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Pressable
        onPress={togglePlay}
        disabled={downloading}
        style={styles.playBtn}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? '停止播放录音' : '播放录音'}
      >
        {downloading ? (
          <ActivityIndicator size="small" color={Colors.primary} />
        ) : (
          <Text style={styles.playIcon}>{isPlaying ? '⏸' : '▶️'}</Text>
        )}
        <View style={styles.playInfo}>
          <Text style={styles.playTitle}>{isPlaying ? '正在播放录音…' : '播放求助录音'}</Text>
          {meta.audioDuration ? (
            <Text style={styles.playMeta}>时长 {fmt(meta.audioDuration / 1000)}</Text>
          ) : null}
        </View>
      </Pressable>
      {/* 播放进度条 */}
      {progress.duration > 0 && (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.min(100, (progress.current / progress.duration) * 100)}%`,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  loadingText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  naText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minHeight: 44,
    paddingHorizontal: Spacing.sm,
  },
  playIcon: {
    fontSize: 22,
  },
  playInfo: {
    flex: 1,
  },
  playTitle: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.text,
  },
  playMeta: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
});
