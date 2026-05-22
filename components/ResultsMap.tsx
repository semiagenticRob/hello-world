import React, { useRef, useCallback, useMemo, useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { SearchResult } from '../types';
import { colors, fonts, fontSize, spacing, radii } from '../lib/theme';
import { formatDateRange } from '../lib/dates';

interface ResultsMapProps {
  results: SearchResult[];
  centerLat: number;
  centerLng: number;
  radius: number;
  onSalePress: (saleId: string) => void;
  isSaved: (saleId: string) => boolean;
  onToggleSave: (saleId: string) => void;
  onSwitchToList?: () => void;
}

type LocatedResult = SearchResult & { latitude: number; longitude: number };

function buildMapHtml(
  results: SearchResult[],
  centerLat: number,
  centerLng: number,
  initialSavedIds: string[],
): string {
  const markers = JSON.stringify(
    results
      .filter((r): r is LocatedResult => r.latitude != null && r.longitude != null)
      .slice(0, 150)
      .map((r) => ({
        id: r.id,
        lat: r.latitude,
        lng: r.longitude,
        title: r.title || 'Estate Sale',
        city: r.city || '',
        state: r.state || '',
        distance: r.distanceMiles,
        company: r.companyName || '',
        imageUrl: r.headerImageUrl || r.images?.[0]?.imageUrl || '',
        startDate: r.startDate,
        endDate: r.endDate,
        dateRange: formatDateRange(r.startDate, r.endDate),
      }))
  );

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body, #map { width: 100%; height: 100%; }
  .sale-marker {
    display: flex; align-items: center; justify-content: center;
    width: 32px; height: 32px;
    background: ${colors.accentPrimary};
    border: 2.5px solid #fff;
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    box-shadow: 0 2px 6px rgba(0,0,0,0.3);
  }
  .sale-marker.active {
    background: ${colors.statusActive};
  }
  .sale-marker-inner {
    transform: rotate(45deg);
    color: #fff; font-size: 14px; font-weight: bold;
    font-family: -apple-system, sans-serif;
  }
  .sale-popup .leaflet-popup-content-wrapper {
    border-radius: 10px; padding: 0; overflow: hidden;
    box-shadow: 0 2px 12px rgba(0,0,0,0.15);
  }
  .sale-popup .leaflet-popup-content { margin: 0; min-width: 200px; }
  .sale-popup .leaflet-popup-tip { border-top-color: #fff; }
  .popup-wrapper { position: relative; }
  .popup-image {
    width: 100%; height: 130px; object-fit: cover; display: block;
  }
  .popup-save {
    position: absolute; top: 8px; left: 8px;
    width: 30px; height: 30px;
    background: rgba(255,255,255,0.92); border: none; border-radius: 50%;
    font-size: 17px; line-height: 30px; text-align: center;
    cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.25);
    z-index: 500; color: ${colors.textSecondary};
  }
  .popup-save.saved { color: ${colors.accentPrimary}; }
  .popup-body {
    padding: 12px 14px; font-family: -apple-system, sans-serif;
  }
  .popup-title {
    font-size: 15px; font-weight: 600; color: ${colors.textPrimary};
    margin-bottom: 2px; line-height: 1.3;
  }
  .popup-sub {
    font-size: 12px; color: ${colors.textSecondary}; margin-bottom: 4px;
  }
  .popup-dates {
    font-size: 12px; color: ${colors.textSecondary}; margin-bottom: 8px;
  }
  .popup-btn {
    display: block; width: 100%; padding: 10px;
    background: ${colors.accentPrimary}; color: #fff;
    border: none; border-radius: 8px; font-size: 14px;
    font-weight: 600; font-family: -apple-system, sans-serif;
    cursor: pointer; text-align: center;
  }
</style>
</head>
<body>
<div id="map"></div>
<script>
  window.__savedIds = new Set(${JSON.stringify(initialSavedIds)});
  window.__toggleSavedFromMap = function(id) {
    var s = window.__savedIds;
    if (s.has(id)) s.delete(id); else s.add(id);
    var btn = document.getElementById('save-' + id);
    if (btn) {
      var nowSaved = s.has(id);
      if (nowSaved) { btn.classList.add('saved'); btn.textContent = '★'; }
      else { btn.classList.remove('saved'); btn.textContent = '☆'; }
    }
    try { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'save', id: id })); } catch (e) {}
  };
  window.__mapLibsTimer = null;
  function __postMapError(reason) {
    try {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapError', reason: String(reason || 'unknown') }));
    } catch (e) {}
  }
  window.addEventListener('error', function(e) {
    var src = e && e.target && (e.target.src || e.target.href);
    if (src) __postMapError('resource:' + src);
  }, true);
  window.__mapLibsTimer = setTimeout(function() {
    if (typeof L === 'undefined' || !L.markerClusterGroup) __postMapError('libs-missing');
  }, 8000);
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<script>
(function() {
  try {
  if (window.__mapLibsTimer) { clearTimeout(window.__mapLibsTimer); window.__mapLibsTimer = null; }
  var map = L.map('map', {
    zoomControl: false,
    attributionControl: true
  }).setView([${centerLat}, ${centerLng}], 11);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  var markers = ${markers};
  var cluster = L.markerClusterGroup({
    maxClusterRadius: 45,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    iconCreateFunction: function(cluster) {
      var total = cluster.getAllChildMarkers().length;
      var size = total < 10 ? 40 : total < 100 ? 50 : 60;
      var fontSize = size * 0.35;
      var html = '<div style="width:'+size+'px;height:'+size+'px;border-radius:50%;background:${colors.accentPrimary};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-family:-apple-system,sans-serif;font-weight:600;color:#fff;font-size:'+fontSize+'px">'+total+'</div>';
      return L.divIcon({ html: html, className: '', iconSize: [size, size], iconAnchor: [size/2, size/2] });
    }
  });

  var bounds = [];

  markers.forEach(function(m) {
    var s = 32;
    var icon = L.divIcon({
      className: '',
      html: '<div class="sale-marker"><span class="sale-marker-inner">★</span></div>',
      iconSize: [s, s],
      iconAnchor: [s/2, s],
      popupAnchor: [0, -s - 2]
    });

    var loc = (m.city || '') + ', ' + (m.state || '') + (m.distance > 0 ? ' · ' + m.distance + ' mi' : '');
    var sub = m.company ? m.company + ' · ' + loc : loc;
    var imgHtml = m.imageUrl ? '<img class="popup-image" src="' + m.imageUrl + '" />' : '';
    var titleHtml = (m.title || 'Estate Sale').replace(/</g, '&lt;');
    var subHtml = (sub || '').replace(/</g, '&lt;');
    var datesHtml = (m.dateRange || '');

    var marker = L.marker([m.lat, m.lng], { icon: icon }).bindPopup(function() {
      var saved = window.__savedIds.has(m.id);
      return '<div class="popup-wrapper">' +
          imgHtml +
          '<button id="save-' + m.id + '" class="popup-save' + (saved ? ' saved' : '') + '" onclick="__toggleSavedFromMap(\\'' + m.id + '\\')">' + (saved ? '★' : '☆') + '</button>' +
          '<div class="popup-body">' +
            '<div class="popup-title">' + titleHtml + '</div>' +
            '<div class="popup-sub">' + subHtml + '</div>' +
            '<div class="popup-dates">' + datesHtml + '</div>' +
            '<button class="popup-btn" onclick="window.ReactNativeWebView.postMessage(JSON.stringify({type:\\'navigate\\',id:\\'' + m.id + '\\'}))">View Details</button>' +
          '</div>' +
        '</div>';
    }, { className: 'sale-popup', closeButton: true });
    cluster.addLayer(marker);
    bounds.push([m.lat, m.lng]);
  });

  map.addLayer(cluster);

  if (bounds.length > 0) {
    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }
  } catch (err) {
    __postMapError(err && err.message ? err.message : err);
  }
})();
</script>
</body>
</html>`;
}

export function ResultsMap({
  results,
  centerLat,
  centerLng,
  radius,
  onSalePress,
  isSaved,
  onToggleSave,
  onSwitchToList,
}: ResultsMapProps) {
  const webViewRef = useRef<WebView>(null);
  const [hasError, setHasError] = useState(false);

  const initialSavedIds = useMemo(
    () => results.filter((r) => isSaved(r.id)).map((r) => r.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [results]
  );

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data.type === 'navigate' && data.id) {
          onSalePress(data.id);
        } else if (data.type === 'save' && data.id) {
          onToggleSave(data.id);
        } else if (data.type === 'mapError') {
          console.warn('[ResultsMap] map error:', data.reason);
          setHasError(true);
        }
      } catch {
        // ignore malformed messages
      }
    },
    [onSalePress, onToggleSave]
  );

  const html = useMemo(
    () => buildMapHtml(results, centerLat, centerLng, initialSavedIds),
    [results, centerLat, centerLng, initialSavedIds]
  );

  // Re-sync the in-WebView saved set when external save state changes
  // (e.g. user saves from list view, returns from sale detail).
  const savedSignature = results.map((r) => (isSaved(r.id) ? '1' : '0')).join('');
  useEffect(() => {
    const ids = results.filter((r) => isSaved(r.id)).map((r) => r.id);
    webViewRef.current?.injectJavaScript(
      `if (window.__savedIds) { window.__savedIds = new Set(${JSON.stringify(ids)}); } true;`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedSignature]);

  useEffect(() => {
    setHasError(false);
  }, [html]);

  if (hasError) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="map-outline" size={48} color={colors.textSecondary} style={{ marginBottom: spacing.base }} />
        <Text style={styles.errorTitle}>Map unavailable</Text>
        <Text style={styles.errorHint}>
          We couldn't load the map. Check your connection or switch to list view.
        </Text>
        <View style={styles.errorActions}>
          <Pressable style={styles.errorButton} onPress={() => setHasError(false)}>
            <Text style={styles.errorButtonText}>Try Again</Text>
          </Pressable>
          {onSwitchToList && (
            <Pressable style={[styles.errorButton, styles.errorButtonSecondary]} onPress={onSwitchToList}>
              <Text style={[styles.errorButtonText, styles.errorButtonTextSecondary]}>Switch to List</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.webview}
        originWhitelist={['*']}
        onMessage={handleMessage}
        onError={() => setHasError(true)}
        onHttpError={() => setHasError(true)}
        onRenderProcessGone={() => setHasError(true)}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.accentPrimary} />
          </View>
        )}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.backgroundPrimary,
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.backgroundPrimary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.backgroundPrimary,
    padding: spacing.xl,
  },
  errorTitle: {
    fontSize: 18,
    fontFamily: fonts.bodySerif,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorHint: {
    fontSize: fontSize.uiButton,
    color: colors.textSecondary,
    fontFamily: fonts.uiSans,
    textAlign: 'center',
    marginBottom: spacing.base,
  },
  errorActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  errorButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.accentPrimary,
    borderRadius: radii.button,
  },
  errorButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.accentSecondary,
  },
  errorButtonText: {
    color: colors.white,
    fontFamily: fonts.uiSansMedium,
    fontWeight: '500',
    fontSize: fontSize.uiButton,
  },
  errorButtonTextSecondary: {
    color: colors.accentSecondary,
  },
});
