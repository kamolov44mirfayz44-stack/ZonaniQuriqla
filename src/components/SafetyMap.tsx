import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import {
  Search,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Route as RouteIcon,
  Bookmark,
  Layers,
  Crosshair,
  Globe,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import {
  getGoogleEarthUrl,
  getGoogleEarthSearchUrl,
  resolveUserLocationCoords,
  type ResolvedLocation,
} from '../data/uzbekistanLocations';
import { addSavedLocation } from '../lib/firestoreService';
import type { EmergencyAlert, SafeLocation, RiskLevel } from '../types';

interface SafetyMapProps {
  compact?: boolean;
  pickerMode?: boolean;
  pickerCoords?: { lat: number; lng: number };
  onPickCoords?: (lat: number, lng: number) => void;
}

const RISK_HEX: Record<RiskLevel, string> = {
  high: '#DC2626',
  warning: '#D97706',
  safe: '#16A34A',
  unknown: '#64748B',
};

const TYPE_COLOR: Record<SafeLocation['type'], string> = {
  shelter: '#16A34A',
  hospital: '#0284C7',
  fire_station: '#DC2626',
  police_station: '#1E40AF',
  assistance_point: '#059669',
};

export function SafetyMap({
  compact = false,
  pickerMode = false,
  pickerCoords,
  onPickCoords,
}: SafetyMapProps) {
  const {
    lang,
    theme,
    alerts,
    locations,
    routes,
    selectedRegion,
    setSelectedRegion,
    focusedCoords,
    clearFocusedCoords,
    user,
    refreshUserCollections,
    handleSignIn,
    onboardingProfile,
    setOnboardingOpen,
  } = useApp();
  const t = getT(lang);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const userLocationGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.CircleMarker | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showDanger, setShowDanger] = useState(true);
  const [showSafe, setShowSafe] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [schematicMode, setSchematicMode] = useState(false);
  const [satelliteMode, setSatelliteMode] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [userCoords, setUserCoords] = useState<ResolvedLocation | null>(null);
  const [selectedItem, setSelectedItem] = useState<
    | { kind: 'alert'; data: EmergencyAlert }
    | { kind: 'location'; data: SafeLocation }
    | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const userRegionObj = useMemo(
    () => (onboardingProfile ? REGIONS.find((r) => r.id === onboardingProfile.region) : undefined),
    [onboardingProfile],
  );
  const userRegionLabel = userRegionObj
    ? lang === 'uz'
      ? userRegionObj.nameUz
      : lang === 'ru'
      ? userRegionObj.nameRu
      : userRegionObj.nameEn
    : '';

  // Resolve exact coordinates for the user's entered Viloyat / Tuman / Mahalla
  useEffect(() => {
    if (!onboardingProfile) {
      setUserCoords(null);
      return;
    }
    const reg = REGIONS.find((r) => r.id === onboardingProfile.region);
    if (!reg) return;

    let cancelled = false;
    // Set immediate fallback to the selected region coordinates so the map centers accurately right away
    setUserCoords({ lat: reg.lat, lng: reg.lng, zoom: reg.zoom, precision: 'region' });

    resolveUserLocationCoords(
      onboardingProfile.region,
      reg.nameEn,
      onboardingProfile.district,
      onboardingProfile.mahalla,
    ).then((resolved) => {
      if (cancelled) return;
      if (resolved) {
        setUserCoords(resolved);
      } else {
        setUserCoords({ lat: reg.lat, lng: reg.lng, zoom: reg.zoom, precision: 'region' });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [onboardingProfile?.region, onboardingProfile?.district, onboardingProfile?.mahalla]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((a) => {
      if (selectedRegion !== 'all' && a.region !== selectedRegion) return false;
      if (riskFilter !== 'all' && a.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.locationName.toLowerCase().includes(q) ||
        a.region.toLowerCase().includes(q)
      );
    });
  }, [alerts, selectedRegion, riskFilter, searchQuery]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((l) => {
      if (selectedRegion !== 'all' && l.region !== selectedRegion) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.address.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q)
      );
    });
  }, [locations, selectedRegion, searchQuery]);

  const filteredRoutes = useMemo(
    () => routes.filter((r) => selectedRegion === 'all' || r.region === selectedRegion),
    [routes, selectedRegion],
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (schematicMode || !mapContainerRef.current || mapRef.current) return;

    const initReg = selectedRegion !== 'all' ? REGIONS.find((r) => r.id === selectedRegion) : undefined;
    const initialCenter: [number, number] = pickerCoords
      ? [pickerCoords.lat, pickerCoords.lng]
      : focusedCoords
      ? [focusedCoords.lat, focusedCoords.lng]
      : initReg
      ? [initReg.lat, initReg.lng]
      : [41.2995, 69.2401];
    const initialZoom = initReg && !pickerCoords && !focusedCoords
      ? Math.max(compact ? initReg.zoom - 1 : initReg.zoom, 7)
      : compact ? 11 : 12;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: !compact,
      zoomControl: true,
    });

    const overlayGroup = L.layerGroup().addTo(map);
    const userLocationGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;
    userLocationGroupRef.current = userLocationGroup;

    if (pickerMode && onPickCoords) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickCoords(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelsLayerRef.current = null;
      overlayGroupRef.current = null;
      userLocationGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, [schematicMode, compact, pickerMode]);

  // Update tiles when theme or satellite mode changes (keyless OpenStreetMap & Esri imagery)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || schematicMode) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    const tileUrl = satelliteMode
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const layer = L.tileLayer(tileUrl, {
      attribution: satelliteMode
        ? 'Tiles &copy; Esri World Imagery'
        : '&copy; OpenStreetMap contributors',
      className: satelliteMode ? '' : 'safezone-street-tiles',
      maxZoom: 19,
    });

    let errCount = 0;
    layer.on('tileerror', () => {
      errCount += 1;
      if (errCount >= 4) setTileError(true);
    });
    layer.on('tileload', () => {
      setTileError(false);
    });

    layer.addTo(map);
    tileLayerRef.current = layer;

    // Overlay place & district names when viewing satellite imagery
    if (satelliteMode) {
      const labels = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.9 },
      );
      labels.addTo(map);
      labelsLayerRef.current = labels;
    }
  }, [theme, schematicMode, satelliteMode]);

  // Render user's entered Viloyat / Tuman / Mahalla marker on Leaflet map
  useEffect(() => {
    const group = userLocationGroupRef.current;
    if (!group || schematicMode) return;
    group.clearLayers();
    if (!onboardingProfile || !userCoords || pickerMode) return;

    const haloRadius = userCoords.precision === 'mahalla' ? 600 : userCoords.precision === 'district' ? 2500 : 6000;
    L.circle([userCoords.lat, userCoords.lng], {
      radius: haloRadius,
      color: '#0284C7',
      fillColor: '#0EA5E9',
      fillOpacity: 0.14,
      weight: 2,
      dashArray: '5, 5',
    }).addTo(group);

    const userPin = L.circleMarker([userCoords.lat, userCoords.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0284C7',
      fillOpacity: 1,
    }).addTo(group);

    const tooltipEl = document.createElement('div');
    tooltipEl.style.fontFamily = 'inherit';
    tooltipEl.style.lineHeight = '1.25';
    const titleEl = document.createElement('strong');
    titleEl.textContent = onboardingProfile.mahalla;
    const brEl = document.createElement('br');
    const subEl = document.createElement('span');
    subEl.style.fontSize = '11px';
    subEl.style.opacity = '0.85';
    subEl.textContent = `${onboardingProfile.district} · ${userRegionLabel}`;
    tooltipEl.appendChild(titleEl);
    tooltipEl.appendChild(brEl);
    tooltipEl.appendChild(subEl);

    userPin.bindTooltip(tooltipEl, { direction: 'top', offset: [0, -8], permanent: false });
  }, [onboardingProfile, userCoords, userRegionLabel, schematicMode, pickerMode]);

  // Focus map when region, user's resolved location, or focusedCoords changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || schematicMode) return;

    if (focusedCoords) {
      map.setView([focusedCoords.lat, focusedCoords.lng], 13, { animate: true });
      clearFocusedCoords();
      return;
    }

    if (pickerMode && pickerCoords) return;

    if (onboardingProfile && userCoords && selectedRegion === onboardingProfile.region) {
      const targetZoom = compact ? Math.max(userCoords.zoom - 1, 9) : userCoords.zoom;
      map.setView([userCoords.lat, userCoords.lng], targetZoom, { animate: true });
      return;
    }

    if (selectedRegion !== 'all') {
      const reg = REGIONS.find((r) => r.id === selectedRegion);
      if (reg) {
        map.setView([reg.lat, reg.lng], reg.zoom, { animate: true });
      }
    }
  }, [selectedRegion, focusedCoords, clearFocusedCoords, schematicMode, onboardingProfile, userCoords, compact, pickerMode]);

  // Render overlays (danger circles, evacuation routes, safe markers)
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group || schematicMode) return;
    group.clearLayers();

    if (showRoutes) {
      filteredRoutes.forEach((route) => {
        if (route.waypoints.length < 2) return;
        const coords = route.waypoints.map((w) => [w.lat, w.lng] as [number, number]);
        L.polyline(coords, {
          color: '#16A34A',
          weight: 5,
          opacity: 0.85,
          dashArray: route.isDemo ? '8, 8' : undefined,
        })
          .bindTooltip(`${route.name} (${route.authorityName})`, { sticky: true })
          .addTo(group);
      });
    }

    if (showDanger) {
      filteredAlerts.forEach((alert) => {
        const color = RISK_HEX[alert.riskLevel] || '#64748B';
        const circle = L.circle([alert.lat, alert.lng], {
          radius: Math.max(alert.radiusMeters, 500),
          color,
          fillColor: color,
          fillOpacity: alert.riskLevel === 'high' ? 0.24 : 0.18,
          weight: 2,
        }).addTo(group);

        circle.on('click', () => {
          setSelectedItem({ kind: 'alert', data: alert });
        });

        const dot = L.circleMarker([alert.lat, alert.lng], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: color,
          fillOpacity: 1,
        }).addTo(group);

        dot.bindTooltip(
          `${alert.isDemo ? '[DEMO] ' : ''}${alert.title}`,
          { direction: 'top' },
        );
        dot.on('click', () => {
          setSelectedItem({ kind: 'alert', data: alert });
        });
      });
    }

    if (showSafe) {
      filteredLocations.forEach((loc) => {
        const color = TYPE_COLOR[loc.type] || '#16A34A';
        const marker = L.circleMarker([loc.lat, loc.lng], {
          radius: 8,
          color: '#ffffff',
          weight: 2.5,
          fillColor: color,
          fillOpacity: 0.95,
        }).addTo(group);

        marker.bindTooltip(`${loc.isDemo ? '[DEMO] ' : ''}${loc.name}`, { direction: 'top' });
        marker.on('click', () => {
          setSelectedItem({ kind: 'location', data: loc });
        });
      });
    }
  }, [filteredAlerts, filteredLocations, filteredRoutes, showDanger, showSafe, showRoutes, schematicMode]);

  // Render picker pin when in report picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !pickerCoords || schematicMode) return;
    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.setLatLng([pickerCoords.lat, pickerCoords.lng]);
    } else {
      pickerMarkerRef.current = L.circleMarker([pickerCoords.lat, pickerCoords.lng], {
        radius: 10,
        color: '#0EA5E9',
        weight: 3,
        fillColor: '#0284C7',
        fillOpacity: 0.9,
      }).addTo(map);
    }
  }, [pickerMode, pickerCoords, schematicMode]);

  const handleSaveSelected = async () => {
    if (!selectedItem) return;
    if (!user) {
      await handleSignIn();
      return;
    }
    setSaving(true);
    try {
      const label =
        selectedItem.kind === 'alert' ? selectedItem.data.locationName : selectedItem.data.name;
      await addSavedLocation({
        label,
        region: selectedItem.data.region,
        lat: selectedItem.data.lat,
        lng: selectedItem.data.lng,
        locationRefId: selectedItem.data.id,
      });
      await refreshUserCollections();
      setSaveToast(t.map.saved);
      setTimeout(() => setSaveToast(null), 2500);
    } catch (err) {
      console.error('Save location failed:', err);
    } finally {
      setSaving(false);
    }
  };

  // Schematic coordinate canvas fallback (guarantees usability offline or if map tiles are blocked)
  const schematicBounds = { minLat: 36.6, maxLat: 43.8, minLng: 58.2, maxLng: 74.2 };
  const project = (lat: number, lng: number) => ({
    x: ((lng - schematicBounds.minLng) / (schematicBounds.maxLng - schematicBounds.minLng)) * 100,
    y: 100 - ((lat - schematicBounds.minLat) / (schematicBounds.maxLat - schematicBounds.minLat)) * 100,
  });

  const activeRegionObj = REGIONS.find((r) => r.id === selectedRegion);
  const earthUrl = selectedItem
    ? getGoogleEarthUrl(selectedItem.data.lat, selectedItem.data.lng, 1800)
    : onboardingProfile && userCoords && selectedRegion === onboardingProfile.region
    ? getGoogleEarthUrl(
        userCoords.lat,
        userCoords.lng,
        userCoords.precision === 'mahalla' ? 2200 : userCoords.precision === 'district' ? 8500 : 18000,
      )
    : onboardingProfile && selectedRegion === onboardingProfile.region
    ? getGoogleEarthSearchUrl(`${onboardingProfile.mahalla}, ${onboardingProfile.district}, Uzbekistan`)
    : activeRegionObj
    ? getGoogleEarthUrl(activeRegionObj.lat, activeRegionObj.lng, 18000)
    : getGoogleEarthUrl(41.2995, 69.2401, 450000);

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {compact && !pickerMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSatelliteMode((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition-colors ${
                satelliteMode
                  ? 'bg-slate-900 dark:bg-sky-500 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              {satelliteMode ? t.map.streetLayer : t.map.satelliteLayer}
            </button>
          </div>
          <a
            href={earthUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white font-semibold hover:bg-sky-500 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            {t.map.openGoogleEarth}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
      {!compact && !pickerMode && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.map.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">{t.map.allRegions}</option>
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as 'all' | RiskLevel)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">{t.categories.all}</option>
                <option value="high">{t.risk.high}</option>
                <option value="warning">{t.risk.warning}</option>
                <option value="safe">{t.risk.safe}</option>
                <option value="unknown">{t.risk.unknown}</option>
              </select>
            </div>

            <div className="md:col-span-2 flex">
              <button
                onClick={() => setSchematicMode((m) => !m)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                {schematicMode ? t.map.tilesToggle : t.map.fallbackToggle}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDanger}
                  onChange={(e) => setShowDanger(e.target.checked)}
                  className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                />
                <span>{t.map.showDanger}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSafe}
                  onChange={(e) => setShowSafe(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>{t.map.showSafe}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRoutes}
                  onChange={(e) => setShowRoutes(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>{t.map.showRoutes}</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSchematicMode(false);
                  setSatelliteMode((s) => !s);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  satelliteMode && !schematicMode
                    ? 'bg-slate-900 dark:bg-sky-500 text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {satelliteMode && !schematicMode ? t.map.streetLayer : t.map.satelliteLayer}
              </button>
              <a
                href={earthUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                {t.map.openGoogleEarth}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> {t.risk.high}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> {t.risk.warning}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> {t.risk.safe}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> {t.risk.unknown}
              </span>
            </div>
          </div>
        </div>
      )}

      {tileError && !schematicMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
          <span>Map tiles are unavailable on this connection. Switch to Schematic View to keep inspecting all coordinates.</span>
          <button
            onClick={() => setSchematicMode(true)}
            className="font-semibold underline whitespace-nowrap"
          >
            {t.map.fallbackToggle}
          </button>
        </div>
      )}

      <div className={`grid gap-4 ${compact || pickerMode ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Map Canvas */}
        <div className={compact || pickerMode ? '' : 'lg:col-span-8'}>
          <div
            className={`relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 ${
              compact ? 'h-[340px]' : pickerMode ? 'h-[280px]' : 'h-[520px]'
            }`}
          >
            {!schematicMode ? (
              <div ref={mapContainerRef} className="w-full h-full" />
            ) : (
              <div
                className="w-full h-full bg-slate-100 dark:bg-[#0B1426] relative p-4 select-none cursor-crosshair"
                onClick={(e) => {
                  if (!pickerMode || !onPickCoords) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rx = (e.clientX - rect.left) / rect.width;
                  const ry = (e.clientY - rect.top) / rect.height;
                  const lng = schematicBounds.minLng + rx * (schematicBounds.maxLng - schematicBounds.minLng);
                  const lat = schematicBounds.minLat + (1 - ry) * (schematicBounds.maxLat - schematicBounds.minLat);
                  onPickCoords(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
                }}
              >
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {[20, 40, 60, 80].map((v) => (
                    <g key={v}>
                      <line x1={v} y1={0} x2={v} y2={100} stroke="currentColor" className="text-slate-300/40 dark:text-slate-700/50" strokeWidth="0.2" />
                      <line x1={0} y1={v} x2={100} y2={v} stroke="currentColor" className="text-slate-300/40 dark:text-slate-700/50" strokeWidth="0.2" />
                    </g>
                  ))}
                  {REGIONS.map((reg) => {
                    const p = project(reg.lat, reg.lng);
                    return (
                      <g key={reg.id}>
                        <circle cx={p.x} cy={p.y} r="0.8" fill="currentColor" className="text-slate-400" />
                        <text
                          x={p.x + 1.4}
                          y={p.y + 0.6}
                          fontSize="2.4"
                          fill="currentColor"
                          className="text-slate-600 dark:text-slate-300"
                        >
                          {lang === 'uz' ? reg.nameUz : lang === 'ru' ? reg.nameRu : reg.nameEn}
                        </text>
                      </g>
                    );
                  })}
                  {showRoutes &&
                    filteredRoutes.map((route) => {
                      const d = route.waypoints
                        .map((w, i) => {
                          const p = project(w.lat, w.lng);
                          return `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`;
                        })
                        .join(' ');
                      return <path key={route.id} d={d} fill="none" stroke="#16A34A" strokeWidth="0.8" strokeDasharray="1.5,1.2" />;
                    })}
                  {showDanger &&
                    filteredAlerts.map((a) => {
                      const p = project(a.lat, a.lng);
                      return (
                        <g
                          key={a.id}
                          className="cursor-pointer"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setSelectedItem({ kind: 'alert', data: a });
                          }}
                        >
                          <circle cx={p.x} cy={p.y} r="3.4" fill={RISK_HEX[a.riskLevel]} fillOpacity="0.28" stroke={RISK_HEX[a.riskLevel]} strokeWidth="0.4" />
                          <circle cx={p.x} cy={p.y} r="1.2" fill={RISK_HEX[a.riskLevel]} />
                        </g>
                      );
                    })}
                  {showSafe &&
                    filteredLocations.map((l) => {
                      const p = project(l.lat, l.lng);
                      return (
                        <circle
                          key={l.id}
                          cx={p.x}
                          cy={p.y}
                          r="1.4"
                          fill={TYPE_COLOR[l.type]}
                          stroke="#ffffff"
                          strokeWidth="0.4"
                          className="cursor-pointer"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setSelectedItem({ kind: 'location', data: l });
                          }}
                        />
                      );
                    })}
                  {onboardingProfile && userCoords && !pickerMode && (() => {
                    const p = project(userCoords.lat, userCoords.lng);
                    return (
                      <g>
                        <circle cx={p.x} cy={p.y} r="3.2" fill="#0EA5E9" fillOpacity="0.22" stroke="#0284C7" strokeWidth="0.45" />
                        <circle cx={p.x} cy={p.y} r="1.4" fill="#0284C7" stroke="#ffffff" strokeWidth="0.45" />
                      </g>
                    );
                  })()}
                  {pickerMode && pickerCoords && (() => {
                    const p = project(pickerCoords.lat, pickerCoords.lng);
                    return <circle cx={p.x} cy={p.y} r="1.9" fill="#0284C7" stroke="#ffffff" strokeWidth="0.5" />;
                  })()}
                </svg>
                {!onboardingProfile && (
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-white/90 dark:bg-slate-900/90 text-[11px] font-mono text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    Uzbekistan Schematic Coordinate Fallback
                  </div>
                )}
              </div>
            )}

            {/* Entered Region / District / Mahalla overlay card */}
            {onboardingProfile && !pickerMode && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm z-[400] rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (mapRef.current && userCoords && !schematicMode) {
                      mapRef.current.setView(
                        [userCoords.lat, userCoords.lng],
                        Math.max(userCoords.zoom, 12),
                        { animate: true },
                      );
                    } else {
                      setSelectedRegion(onboardingProfile.region);
                    }
                  }}
                  className="flex items-start gap-2.5 min-w-0 text-left"
                >
                  <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {onboardingProfile.mahalla}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {onboardingProfile.district} · {userRegionLabel}
                    </p>
                    {userCoords && (
                      <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {userCoords.lat.toFixed(4)}, {userCoords.lng.toFixed(4)}
                      </p>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingOpen(true)}
                  aria-label={t.common.edit}
                  title={t.common.edit}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {pickerMode && (
              <div className="absolute top-3 left-3 z-[400] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-medium pointer-events-none">
                <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                {t.reportPage.pickHint}
              </div>
            )}
          </div>
        </div>

        {/* Details & List Panel (full map page only) */}
        {!compact && !pickerMode && (
          <div className="lg:col-span-4 flex flex-col gap-3 max-h-[520px] overflow-y-auto pr-1">
            {selectedItem ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide mb-1 flex items-center gap-1.5">
                      {selectedItem.kind === 'alert' ? (
                        <span style={{ color: RISK_HEX[selectedItem.data.riskLevel] }}>
                          {t.risk[selectedItem.data.riskLevel]}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t.locationTypes[selectedItem.data.type]}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {selectedItem.data.isDemo ? 'DEMO' : t.verification[selectedItem.data.verificationStatus]}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {selectedItem.kind === 'alert' ? selectedItem.data.title : selectedItem.data.name}
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedItem(null)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    {t.common.close}
                  </button>
                </div>

                {selectedItem.kind === 'alert' ? (
                  <>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {selectedItem.data.description}
                    </p>
                    <div className="text-xs space-y-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <p>{t.map.source}: {selectedItem.data.sourceOrg}</p>
                      <p>{t.map.coordinates}: {selectedItem.data.lat.toFixed(4)}, {selectedItem.data.lng.toFixed(4)}</p>
                    </div>
                    {selectedItem.data.recommendedActions.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-xs font-semibold mb-2 text-slate-800 dark:text-slate-200">
                          {t.alertsPage.recommendedActions}
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                          {selectedItem.data.recommendedActions.map((act, idx) => (
                            <li key={idx}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{selectedItem.data.address}</p>
                    <div className="text-xs space-y-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <p>{t.map.coordinates}: {selectedItem.data.lat.toFixed(4)}, {selectedItem.data.lng.toFixed(4)}</p>
                      {selectedItem.data.phone && (
                        <p>
                          {t.locationsPage.contact}:{' '}
                          <a href={`tel:${selectedItem.data.phone}`} className="text-sky-600 dark:text-sky-400 hover:underline font-semibold">
                            {selectedItem.data.phone}
                          </a>
                        </p>
                      )}
                      {selectedItem.data.sourceOrg && <p>{t.map.source}: {selectedItem.data.sourceOrg}</p>}
                    </div>
                    {selectedItem.data.services.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-xs font-semibold mb-1.5">{t.locationsPage.services}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {selectedItem.data.services.join(' · ')}
                        </p>
                      </div>
                    )}
                  </>
                )}

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveSelected}
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {saveToast || t.map.saveLocation}
                  </button>
                  <a
                    href={getGoogleEarthUrl(selectedItem.data.lat, selectedItem.data.lng, 1800)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={t.map.openGoogleEarth}
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    Earth
                  </a>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.map.unknownPolicy}
                </p>
                <div className="space-y-2">
                  {filteredAlerts.slice(0, 4).map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedItem({ kind: 'alert', data: a })}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1" style={{ color: RISK_HEX[a.riskLevel] }}>
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{t.risk[a.riskLevel]}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">{a.isDemo ? 'DEMO' : a.region}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{a.title}</p>
                    </button>
                  ))}
                  {filteredLocations.slice(0, 4).map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setSelectedItem({ kind: 'location', data: l })}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{t.locationTypes[l.type]}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">{l.isDemo ? 'DEMO' : l.region}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{l.name}</p>
                    </button>
                  ))}
                  {filteredRoutes.length > 0 && showRoutes && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      {filteredRoutes.map((rt) => (
                        <div key={rt.id} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
                          <RouteIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{rt.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {filteredAlerts.length === 0 && filteredLocations.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                      <MapPin className="w-5 h-5" />
                      <span>{t.map.noResults}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
