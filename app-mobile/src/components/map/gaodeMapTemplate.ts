/**
 * 高德 JS API 2.0 地图页面模板（内嵌字符串，避免 Metro 打包 assets/html 在 Expo Go 的兼容问题）。
 * React Native 通过 injectJavaScript 调用 window.__bt* 方法：
 * - __btUpdateLocation(lng, lat, label)  更新实时位置 marker（亲友端跟随）
 * - __btDrawRoute(polyline, origin, dest) 画路线 + 起终点（导航展示）
 * - __btSetView(lng, lat, zoom)          手动设视野
 * 坐标约定：传入的必须是 GCJ-02（高德系），调用方负责 wgs84→gcj02。
 */
export function buildGaodeMapHtml(jsKey: string, securityJsCode: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>实时位置</title>
<style>
  html, body, #map { height: 100%; margin: 0; padding: 0; }
</style>
<script>
  window._AMapSecurityConfig = { securityJsCode: '${securityJsCode}' };
</script>
<script src="https://webapi.amap.com/maps?v=2.0&key=${jsKey}&plugin=AMap.Scale"></script>
</head>
<body>
<div id="map"></div>
<script>
  var map = null;
  var liveMarker = null;

  function initMap(center) {
    map = new AMap.Map('map', {
      center: center || [116.397, 39.909],
      zoom: 15,
      viewMode: '2D'
    });
    if (AMap.Scale) {
      map.plugin(['AMap.Scale'], function () { map.addControl(new AMap.Scale()); });
    }
  }

  function clearOverlays() {
    if (!map) return;
    map.clearMap();
    liveMarker = null;
  }

  window.__btUpdateLocation = function (lng, lat, label) {
    if (!map) initMap([lng, lat]);
    if (liveMarker) {
      liveMarker.setPosition([lng, lat]);
    } else {
      liveMarker = new AMap.Marker({ position: [lng, lat], offset: new AMap.Pixel(-10, -34) });
      if (label) liveMarker.setLabel({ content: label, direction: 'top' });
      map.add(liveMarker);
    }
    map.setZoomAndCenter(16, [lng, lat]);
  };

  window.__btDrawRoute = function (polyline, origin, dest) {
    if (!map) initMap(origin);
    clearOverlays();
    var pts = String(polyline || '').split(';')
      .map(function (s) { var p = s.split(','); return [parseFloat(p[0]), parseFloat(p[1])]; })
      .filter(function (p) { return isFinite(p[0]) && isFinite(p[1]); });
    if (pts.length >= 2) {
      var line = new AMap.Polyline({
        path: pts,
        strokeColor: '#1677ff', strokeWeight: 6, strokeOpacity: 0.8,
        lineJoin: 'round', lineCap: 'round'
      });
      map.add(line);
      map.setFitView([line], false, [40, 40, 40, 40]);
    }
    if (origin) {
      var o = new AMap.Marker({ position: origin, offset: new AMap.Pixel(-10, -34) });
      map.add(o);
    }
    if (dest) {
      var d = new AMap.Marker({
        position: dest,
        offset: new AMap.Pixel(-12, -38),
        icon: 'https://webapi.amap.com/theme/v1.3/markers/n/mark_r.png'
      });
      map.add(d);
    }
  };

  window.__btSetView = function (lng, lat, zoom) {
    if (!map) initMap([lng, lat]);
    map.setZoomAndCenter(zoom || 15, [lng, lat]);
  };
</script>
</body>
</html>`;
}
