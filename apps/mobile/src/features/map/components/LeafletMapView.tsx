import React, { useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { MOBILE_MAP_CONFIG } from '../config/map-config';

export interface LeafletMapRef {
  flyTo: (latitude: number, longitude: number, zoom?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
}

export interface MapMarker {
  id: string;
  title: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  category: 'venue' | 'building' | 'room' | 'stop' | 'geofence' | 'facility' | 'amenity' | 'user';
  floorPlanUrl?: string | null;
  indoorX?: number | null;
  indoorY?: number | null;
}

export interface MapPolyline {
  coordinates: Array<[number, number]>; // [lat, lng]
  color?: string;
  weight?: number;
}

export interface MapGeofenceCircle {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  color?: string;
}

interface LeafletMapViewProps {
  initialCenter?: { latitude: number; longitude: number; zoom?: number };
  markers?: MapMarker[];
  polyline?: MapPolyline | null;
  geofenceCircle?: MapGeofenceCircle | null;
  userLocation?: { latitude: number; longitude: number } | null;
  onMarkerPress?: (marker: MapMarker) => void;
  onMapPress?: (coords: { latitude: number; longitude: number }) => void;
}

export const LeafletMapView = forwardRef<LeafletMapRef, LeafletMapViewProps>(({
  initialCenter = { latitude: 28.6139, longitude: 77.209, zoom: 15 },
  markers = [],
  polyline = null,
  geofenceCircle = null,
  userLocation = null,
  onMarkerPress,
  onMapPress,
}, ref) => {
  const webViewRef = useRef<any>(null);
  const WebViewComponent = WebView as any;

  useImperativeHandle(ref, () => ({
    flyTo: (lat: number, lng: number, zoom = 17) => {
      webViewRef.current?.injectJavaScript(`window.flyToLocation && window.flyToLocation(${lat}, ${lng}, ${zoom}); true;`);
    },
    zoomIn: () => {
      webViewRef.current?.injectJavaScript(`window.map && window.map.zoomIn(); true;`);
    },
    zoomOut: () => {
      webViewRef.current?.injectJavaScript(`window.map && window.map.zoomOut(); true;`);
    },
  }));

  const markerColors: Record<string, string> = {
    venue: '#142642',     // Deep Navy
    building: '#2c527a',  // Slate Navy
    room: '#b58846',      // Warm Gold
    stop: '#247347',      // Forest Green
    geofence: '#b42332',  // Crimson
    facility: '#1f3a5c',  // Mid Navy
    amenity: '#b58846',   // Warm Gold
    user: '#2c527a',      // Slate Navy
  };

  const htmlContent = useMemo(() => {
    const markersJson = JSON.stringify(markers);
    const polylineJson = JSON.stringify(polyline ? polyline.coordinates : []);
    const polylineColor = polyline?.color || '#142642';
    const polylineWeight = polyline?.weight || 5;
    const geofenceJson = JSON.stringify(geofenceCircle);
    const userLocJson = JSON.stringify(userLocation);

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="${MOBILE_MAP_CONFIG.leafletCssUrl}" />
  <style>
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      background: #f5f7fa;
    }
    .custom-div-icon {
      background: transparent;
      border: none;
    }
    .marker-pin {
      width: 28px;
      height: 28px;
      border-radius: 50% 50% 50% 0;
      position: absolute;
      transform: rotate(-45deg);
      left: 50%;
      top: 50%;
      margin: -20px 0 0 -14px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      border: 2px solid #ffffff;
    }
    .marker-pin::after {
      content: '';
      width: 10px;
      height: 10px;
      margin: 0;
      background: #ffffff;
      position: absolute;
      border-radius: 50%;
    }
    .user-pulse-marker {
      width: 16px;
      height: 16px;
      background-color: #142642;
      border: 3px solid #ffffff;
      border-radius: 50%;
      box-shadow: 0 0 0 4px rgba(20, 38, 66, 0.3);
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(20, 38, 66, 0.45); }
      70% { box-shadow: 0 0 0 14px rgba(20, 38, 66, 0); }
      100% { box-shadow: 0 0 0 0 rgba(20, 38, 66, 0); }
    }
    .leaflet-popup-content-wrapper {
      border-radius: 10px;
      padding: 4px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }
    .leaflet-popup-content {
      margin: 8px 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .popup-title {
      font-weight: 700;
      font-size: 13px;
      color: #172337;
      margin-bottom: 2px;
    }
    .popup-sub {
      font-size: 11px;
      color: #718096;
    }
  </style>
  <script src="${MOBILE_MAP_CONFIG.leafletJsUrl}"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', {
      center: [${initialCenter.latitude}, ${initialCenter.longitude}],
      zoom: ${initialCenter.zoom || 15},
      zoomControl: false,
      attributionControl: true
    });
    window.map = map;

    L.tileLayer('${MOBILE_MAP_CONFIG.tileUrl}', {
      maxZoom: ${MOBILE_MAP_CONFIG.maxZoom},
      attribution: '${MOBILE_MAP_CONFIG.tileAttribution.replace(/'/g, "\\'")}'
    }).addTo(map);

    var markersData = ${markersJson};
    var markerLayerGroup = L.layerGroup().addTo(map);
    var colorMap = ${JSON.stringify(markerColors)};

    function createPinIcon(category) {
      var color = colorMap[category] || '#2563eb';
      return L.divIcon({
        className: 'custom-div-icon',
        html: '<div class="marker-pin" style="background-color: ' + color + '"></div>',
        iconSize: [28, 42],
        iconAnchor: [14, 42],
        popupAnchor: [0, -36]
      });
    }

    markersData.forEach(function(item) {
      if (item.latitude != null && item.longitude != null) {
        var m = L.marker([item.latitude, item.longitude], {
          icon: createPinIcon(item.category)
        }).addTo(markerLayerGroup);

        var popupHtml = '<div class="popup-title">' + (item.title || '') + '</div>';
        if (item.subtitle) {
          popupHtml += '<div class="popup-sub">' + item.subtitle + '</div>';
        }
        m.bindPopup(popupHtml);

        m.on('click', function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'MARKER_PRESS',
              data: item
            }));
          }
        });
      }
    });

    // Geofence Circle
    var geofence = ${geofenceJson};
    if (geofence && geofence.latitude && geofence.longitude) {
      L.circle([geofence.latitude, geofence.longitude], {
        radius: geofence.radiusMeters || 100,
        color: geofence.color || '#dc2626',
        fillColor: geofence.color || '#dc2626',
        fillOpacity: 0.18,
        weight: 2,
        dashArray: '4, 4'
      }).addTo(map);
    }

    // Polyline Route
    var polylineCoords = ${polylineJson};
    if (polylineCoords && polylineCoords.length > 1) {
      var poly = L.polyline(polylineCoords, {
        color: '${polylineColor}',
        weight: ${polylineWeight},
        opacity: 0.85
      }).addTo(map);
      map.fitBounds(poly.getBounds(), { padding: [40, 40] });
    }

    // User Location
    var userLoc = ${userLocJson};
    if (userLoc && userLoc.latitude && userLoc.longitude) {
      var userIcon = L.divIcon({
        className: 'custom-div-icon',
        html: '<div class="user-pulse-marker"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
      L.marker([userLoc.latitude, userLoc.longitude], { icon: userIcon }).addTo(map);
    }

    map.on('click', function(e) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'MAP_PRESS',
          data: { latitude: e.latlng.lat, longitude: e.latlng.lng }
        }));
      }
    });

    window.flyToLocation = function(lat, lng, zoom) {
      map.flyTo([lat, lng], zoom || 17, { duration: 1.2 });
    };
  </script>
</body>
</html>
    `;
  }, [initialCenter, markers, polyline, geofenceCircle, userLocation]);

  const handleMessage = (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message.type === 'MARKER_PRESS' && onMarkerPress) {
        onMarkerPress(message.data);
      } else if (message.type === 'MAP_PRESS' && onMapPress) {
        onMapPress(message.data);
      }
    } catch {
      // ignore
    }
  };

  return (
    <View style={styles.container}>
      <WebViewComponent
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: htmlContent }}
        style={styles.webview}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        )}
        onMessage={handleMessage}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    ...(StyleSheet.absoluteFill as any),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
});
