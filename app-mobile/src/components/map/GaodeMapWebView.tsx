/**
 * 高德地图 WebView 封装（亲友端实时位置/盲人端路线展示）。
 * - 挂载时拉 /map/config 拿 js-key + security-js-code（Key 不出客户端由后端注入）
 * - 通过 ref 暴露 updateLocation / drawRoute / setView（内部排队等待页面加载完成）
 * - 坐标必须为 GCJ-02（调用方负责 wgs84→gcj02）
 * - 降级：未配置 Key 或加载失败时显示文字占位
 */
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { WebView, type WebView as WebViewRef } from 'react-native-webview';
import { getMapConfig } from '@/api/map';
import { buildGaodeMapHtml } from './gaodeMapTemplate';
import { Colors, Radius, Spacing } from '@/constants/theme';

export interface GaodeMapHandle {
  /** 更新/移动实时位置 marker（GCJ-02） */
  updateLocation: (lng: number, lat: number, label?: string) => void;
  /** 画路线 + 起终点（polyline 为 "lng,lat;lng,lat"） */
  drawRoute: (polyline: string, origin?: [number, number], dest?: [number, number]) => void;
  /** 设视野 */
  setView: (lng: number, lat: number, zoom?: number) => void;
}

interface Props {
  style?: ViewStyle;
  /** 初始视野中心（GCJ-02），未配置时默认北京 */
  initialCenter?: { lng: number; lat: number };
}

export const GaodeMapWebView = forwardRef<GaodeMapHandle, Props>(function GaodeMapWebView(
  { style, initialCenter },
  ref
) {
  const webRef = useRef<WebViewRef | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const queueRef = useRef<string[]>([]);

  const inject = useCallback((script: string) => {
    if (ready && webRef.current) {
      webRef.current.injectJavaScript(script);
    } else {
      queueRef.current.push(script);
    }
  }, [ready]);

  useImperativeHandle(ref, () => ({
    updateLocation: (lng, lat, label) => {
      inject(`window.__btUpdateLocation(${lng}, ${lat}, ${label ? `'${label}'` : ''}); true;`);
    },
    drawRoute: (polyline, origin, dest) => {
      const o = origin ? `[${origin[0]}, ${origin[1]}]` : 'null';
      const d = dest ? `[${dest[0]}, ${dest[1]}]` : 'null';
      inject(`window.__btDrawRoute('${polyline}', ${o}, ${d}); true;`);
    },
    setView: (lng, lat, zoom) => {
      inject(`window.__btSetView(${lng}, ${lat}, ${zoom ?? 15}); true;`);
    },
  }), [inject]);

  // 初始视野
  const initial = initialCenter
    ? `[${initialCenter.lng}, ${initialCenter.lat}]`
    : null;

  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const cfg = await getMapConfig();
        if (!mounted) return;
        if (!cfg.jsKey) {
          setFailed(true);
          return;
        }
        setHtml(buildGaodeMapHtml(cfg.jsKey, cfg.securityJsCode ?? ''));
      } catch {
        if (mounted) setFailed(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (failed) {
    return (
      <View style={[styles.fallback, style]}>
        <Text style={styles.fallbackText}>🗺️ 地图暂不可用（未配置高德 JS Key）</Text>
      </View>
    );
  }
  if (!html) {
    return (
      <View style={[styles.fallback, style]}>
        <ActivityIndicator color={Colors.primary} />
        <Text style={styles.fallbackText}>地图加载中…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]}>
      <WebView
        ref={webRef}
        source={{ html }}
        originWhitelist={['*']}
        mixedContentMode="always"
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled={false}
        onLoadEnd={() => {
          setReady(true);
          // 初始视野（若传入）
          if (initial) {
            queueRef.current.unshift(`window.__btSetView(${initial}, 15); true;`);
          }
          // 冲刷排队命令
          for (const s of queueRef.current) webRef.current?.injectJavaScript(s);
          queueRef.current = [];
        }}
        onError={() => setFailed(true)}
        style={styles.webview}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  fallback: {
    height: 180,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  fallbackText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
});
