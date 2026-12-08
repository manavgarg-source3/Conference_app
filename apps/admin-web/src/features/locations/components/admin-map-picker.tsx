'use client';

import { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Search,
  Navigation,
  Compass,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { locationApi } from '../location-api';
import { MAP_CONFIG, isValidCoordinatePair } from '../map-config';

export interface StructuredAddressSuggestion {
  displayName: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

interface AdminMapPickerProps {
  latitude: number | null;
  longitude: number | null;
  zoom?: number | null;
  entranceLatitude?: number | null;
  entranceLongitude?: number | null;
  onChange: (coords: {
    latitude: number;
    longitude: number;
    zoom: number;
    entranceLatitude?: number | null;
    entranceLongitude?: number | null;
    addressSuggestion?: string;
    addressDetails?: StructuredAddressSuggestion;
  }) => void;
  onReset?: () => void;
  title?: string;
}

function parseAddressDetails(
  displayName: string,
  addr?: Record<string, string>,
): StructuredAddressSuggestion {
  if (!addr) return { displayName };
  const roadParts = [addr.house_number, addr.road, addr.suburb || addr.neighbourhood].filter(Boolean);
  return {
    displayName,
    streetAddress: roadParts.join(', ') || displayName.split(',').slice(0, 2).join(',').trim(),
    city: addr.city || addr.town || addr.village || addr.county || undefined,
    state: addr.state || undefined,
    country: addr.country || undefined,
    postalCode: addr.postcode || undefined,
  };
}

export function AdminMapPicker({
  latitude,
  longitude,
  zoom = 16,
  entranceLatitude,
  entranceLongitude,
  onChange,
  onReset,
  title = 'Pick Map Location',
}: AdminMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const entranceMarkerRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const customIconRef = useRef<any>(null);

  const [latInput, setLatInput] = useState<string>(latitude != null ? String(latitude) : '');
  const [lngInput, setLngInput] = useState<string>(longitude != null ? String(longitude) : '');
  const [zoomLevel, setZoomLevel] = useState<number>(zoom || 16);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<
    Array<{ place_id: number; lat: string; lon: string; display_name: string; address?: Record<string, string> }>
  >([]);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [addressPreview, setAddressPreview] = useState<string>('');
  const [coordError, setCoordError] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  const hasValidCoords = isValidCoordinatePair(
    latInput ? Number(latInput) : null,
    lngInput ? Number(lngInput) : null,
  );

  // Sync prop changes into inputs
  useEffect(() => {
    setLatInput(latitude != null ? String(latitude) : '');
    setLngInput(longitude != null ? String(longitude) : '');
  }, [latitude, longitude]);

  const attachMarkerHandlers = (marker: any, map: any) => {
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const roundedLat = Number(pos.lat.toFixed(6));
      const roundedLng = Number(pos.lng.toFixed(6));
      setLatInput(String(roundedLat));
      setLngInput(String(roundedLng));
      setCoordError(null);
      onChange({
        latitude: roundedLat,
        longitude: roundedLng,
        zoom: map.getZoom(),
      });
    });
  };

  // Leaflet initialization
  useEffect(() => {
    if (typeof window === 'undefined' || !mapContainerRef.current) return;

    let isMounted = true;

    async function initLeaflet() {
      const L = (await import('leaflet')).default;
      leafletRef.current = L;

      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = MAP_CONFIG.leafletCssUrl;
        document.head.appendChild(link);
      }

      if (!isMounted || !mapContainerRef.current) return;

      const customIcon = L.icon({
        iconUrl: `${MAP_CONFIG.leafletIconBaseUrl}/marker-icon.png`,
        iconRetinaUrl: `${MAP_CONFIG.leafletIconBaseUrl}/marker-icon-2x.png`,
        shadowUrl: `${MAP_CONFIG.leafletIconBaseUrl}/marker-shadow.png`,
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });
      customIconRef.current = customIcon;

      const entranceIcon = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
        shadowUrl: `${MAP_CONFIG.leafletIconBaseUrl}/marker-shadow.png`,
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });

      const hasInitial = isValidCoordinatePair(latitude, longitude);
      const initialLat = hasInitial ? Number(latitude) : MAP_CONFIG.defaultCenter.latitude;
      const initialLng = hasInitial ? Number(longitude) : MAP_CONFIG.defaultCenter.longitude;
      const initialZoom = hasInitial ? (zoom || 16) : MAP_CONFIG.defaultCenter.zoom;

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [initialLat, initialLng],
          zoom: initialZoom,
          zoomControl: true,
        });

        L.tileLayer(MAP_CONFIG.tileUrl, {
          maxZoom: MAP_CONFIG.maxZoom,
          attribution: MAP_CONFIG.tileAttribution,
        }).addTo(map);

        if (hasInitial) {
          const marker = L.marker([Number(latitude), Number(longitude)], {
            draggable: true,
            icon: customIcon,
          }).addTo(map);
          attachMarkerHandlers(marker, map);
          markerRef.current = marker;
        }

        if (isValidCoordinatePair(entranceLatitude, entranceLongitude)) {
          const entMarker = L.marker([Number(entranceLatitude), Number(entranceLongitude)], {
            draggable: true,
            icon: entranceIcon,
          }).addTo(map);
          entMarker.bindPopup('Main Entrance / Gate');
          entranceMarkerRef.current = entMarker;
        }

        map.on('click', (e: any) => {
          const roundedLat = Number(e.latlng.lat.toFixed(6));
          const roundedLng = Number(e.latlng.lng.toFixed(6));

          if (markerRef.current) {
            markerRef.current.setLatLng(e.latlng);
          } else {
            const marker = L.marker(e.latlng, {
              draggable: true,
              icon: customIcon,
            }).addTo(map);
            attachMarkerHandlers(marker, map);
            markerRef.current = marker;
          }

          setLatInput(String(roundedLat));
          setLngInput(String(roundedLng));
          setCoordError(null);
          onChange({
            latitude: roundedLat,
            longitude: roundedLng,
            zoom: map.getZoom(),
          });
        });

        map.on('zoomend', () => {
          setZoomLevel(map.getZoom());
        });

        mapInstanceRef.current = map;
        setMapLoaded(true);
        setTimeout(() => map.invalidateSize(), 100);
      }
    }

    initLeaflet();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        entranceMarkerRef.current = null;
      }
    };
  }, []);

  const ensureMarkerAt = (newLat: number, newLng: number, newZoom = zoomLevel) => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map) return;

    map.setView([newLat, newLng], newZoom);
    if (markerRef.current) {
      markerRef.current.setLatLng([newLat, newLng]);
    } else if (L && customIconRef.current) {
      const marker = L.marker([newLat, newLng], {
        draggable: true,
        icon: customIconRef.current,
      }).addTo(map);
      attachMarkerHandlers(marker, map);
      markerRef.current = marker;
    }
  };

  const applyCoordinates = (
    newLat: number,
    newLng: number,
    newZoom = zoomLevel,
    extra?: { addressSuggestion?: string; addressDetails?: StructuredAddressSuggestion },
  ) => {
    ensureMarkerAt(newLat, newLng, newZoom);
    setCoordError(null);
    onChange({
      latitude: newLat,
      longitude: newLng,
      zoom: newZoom,
      ...extra,
    });
  };

  const handleManualCoordSubmit = () => {
    if (!latInput.trim() && !lngInput.trim()) {
      setCoordError(null);
      return;
    }
    const parsedLat = parseFloat(latInput);
    const parsedLng = parseFloat(lngInput);
    if (!isValidCoordinatePair(parsedLat, parsedLng)) {
      setCoordError('Latitude must be between -90 and 90, and Longitude between -180 and 180.');
      return;
    }
    applyCoordinates(Number(parsedLat.toFixed(6)), Number(parsedLng.toFixed(6)));
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await locationApi.searchNominatim(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No matching places found. Try a broader address or click directly on the map.');
      }
    } catch {
      setSearchResults([]);
      setSearchError('Location search service unavailable. You can still pin the location directly on the map.');
    } finally {
      setIsSearching(false);
    }
  };

  const selectSearchResult = (item: {
    lat: string;
    lon: string;
    display_name: string;
    address?: Record<string, string>;
  }) => {
    const lat = Number(parseFloat(item.lat).toFixed(6));
    const lon = Number(parseFloat(item.lon).toFixed(6));
    const details = parseAddressDetails(item.display_name, item.address);
    setLatInput(String(lat));
    setLngInput(String(lon));
    setAddressPreview(item.display_name);
    setSearchResults([]);
    setSearchQuery('');
    setSearchError(null);
    applyCoordinates(lat, lon, 17, {
      addressSuggestion: item.display_name,
      addressDetails: details,
    });
  };

  const handleReverseGeocode = async () => {
    const parsedLat = parseFloat(latInput);
    const parsedLng = parseFloat(lngInput);
    if (!isValidCoordinatePair(parsedLat, parsedLng)) return;

    setIsReverseGeocoding(true);
    try {
      const result = await locationApi.reverseNominatim(parsedLat, parsedLng);
      if (result?.display_name) {
        const details = parseAddressDetails(result.display_name, result.address);
        setAddressPreview(result.display_name);
        onChange({
          latitude: parsedLat,
          longitude: parsedLng,
          zoom: zoomLevel,
          addressSuggestion: result.display_name,
          addressDetails: details,
        });
      }
    } catch {
      // ignore reverse geocode failure silently
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  const handleReset = () => {
    setLatInput('');
    setLngInput('');
    setAddressPreview('');
    setCoordError(null);
    setSearchResults([]);
    setSearchError(null);
    if (markerRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    onReset?.();
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-4 shadow-sm" data-testid="admin-map-picker">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-zinc-200 pb-3">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#0b192c]" />
          <div>
            <h4 className="font-semibold text-sm text-zinc-900">{title}</h4>
            <p className="text-[11px] text-zinc-500">Search an address or click/drag the pin on OpenStreetMap</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasValidCoords ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Coordinates Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-medium text-amber-700">
              <AlertCircle className="h-3.5 w-3.5" />
              Location Not Pinned
            </span>
          )}
          {(hasValidCoords || onReset) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
              title="Reset selected map location"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Address Search via Nominatim */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              placeholder="Search venue address, landmark, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b192c]/20"
            />
          </div>
          <button
            type="button"
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0b192c] text-white hover:bg-[#132946] disabled:opacity-50 flex items-center gap-1.5"
          >
            {isSearching ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
            Find
          </button>
        </div>

        {searchError && (
          <p className="mt-1.5 text-xs text-amber-700">{searchError}</p>
        )}

        {searchResults.length > 0 && (
          <div className="absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-auto rounded-lg border border-zinc-200 bg-white shadow-lg">
            {searchResults.map((item) => (
              <button
                key={item.place_id}
                type="button"
                onClick={() => selectSearchResult(item)}
                className="w-full text-left px-3 py-2.5 text-xs text-zinc-800 hover:bg-zinc-50 border-b border-zinc-100 last:border-none flex items-start gap-2"
              >
                <MapPin className="h-3.5 w-3.5 text-[#0b192c] mt-0.5 shrink-0" />
                <span>{item.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map Container */}
      <div className="relative rounded-xl overflow-hidden border border-zinc-200">
        <div ref={mapContainerRef} style={{ height: '300px', width: '100%', zIndex: 1 }} />
        {!mapLoaded && (
          <div className="absolute inset-0 bg-zinc-100/80 flex items-center justify-center text-xs text-zinc-500">
            Loading interactive OpenStreetMap...
          </div>
        )}
      </div>

      {/* Coordinate Readout and Manual Override */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Latitude</label>
          <input
            type="number"
            step="any"
            placeholder="e.g. 28.613900"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            onBlur={handleManualCoordSubmit}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-mono"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Longitude</label>
          <input
            type="number"
            step="any"
            placeholder="e.g. 77.209000"
            value={lngInput}
            onChange={(e) => setLngInput(e.target.value)}
            onBlur={handleManualCoordSubmit}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-mono"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleReverseGeocode}
            disabled={isReverseGeocoding || !hasValidCoords}
            className="w-full py-1.5 px-3 text-xs font-medium rounded-lg border border-zinc-300 hover:bg-zinc-50 text-zinc-700 flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {isReverseGeocoding ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5 text-[#0b192c]" />}
            Resolve Address
          </button>
        </div>
      </div>

      {coordError && (
        <p className="text-xs text-rose-600 font-medium">{coordError}</p>
      )}

      {addressPreview && (
        <div className="text-xs text-zinc-700 bg-zinc-50 p-2.5 rounded-lg flex items-start gap-2 border border-zinc-200">
          <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold text-zinc-900">Selected Location: </span>
            {addressPreview}
          </div>
        </div>
      )}

      <div className="text-[11px] text-zinc-400 text-right">
        Map tiles &copy;{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline hover:text-zinc-600">
          OpenStreetMap
        </a>{' '}
        contributors
      </div>
    </div>
  );
}
