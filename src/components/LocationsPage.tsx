import React, { useState, useMemo, useEffect } from 'react';
import { MapPin, Phone, Bookmark, Search, ShieldCheck, Globe, ExternalLink, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import { getGoogleEarthUrl } from '../data/uzbekistanLocations';
import { addSavedLocation } from '../lib/firestoreService';
import type { SafeLocation, SafeLocationType } from '../types';

const LOC_TYPES: ('all' | SafeLocationType)[] = [
  'all',
  'shelter',
  'hospital',
  'fire_station',
  'police_station',
  'assistance_point',
];

export function LocationsPage() {
  const {
    lang,
    locations,
    selectedRegion,
    setSelectedRegion,
    focusOnMap,
    user,
    handleSignIn,
    refreshUserCollections,
    onboardingProfile,
  } = useApp();
  const t = getT(lang);

  const [typeFilter, setTypeFilter] = useState<'all' | SafeLocationType>('all');
  const [search, setSearch] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [liveLocations, setLiveLocations] = useState<SafeLocation[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);

  // Fetch real OpenStreetMap facilities for the selected region / query
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingLive(true);
      try {
        const params = new URLSearchParams({
          region: selectedRegion,
          type: typeFilter,
          q: search.trim() || (selectedRegion === onboardingProfile?.region ? onboardingProfile.district : ''),
        });
        const res = await fetch(`/api/locations/search?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as { locations?: SafeLocation[] };
        if (!cancelled && Array.isArray(data.locations)) {
          setLiveLocations(data.locations);
        }
      } catch {
        if (!cancelled) setLiveLocations([]);
      } finally {
        if (!cancelled) setSearchingLive(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedRegion, typeFilter, search, onboardingProfile?.region, onboardingProfile?.district]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const localPlatform = locations.filter((l) => {
      if (selectedRegion !== 'all' && l.region !== selectedRegion) return false;
      if (typeFilter !== 'all' && l.type !== typeFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.address.toLowerCase().includes(q) ||
        l.services.some((s) => s.toLowerCase().includes(q))
      );
    });

    const combined: SafeLocation[] = [...localPlatform];
    const seen = new Set(localPlatform.map((l) => `${l.name.toLowerCase()}|${l.lat.toFixed(3)}`));
    for (const loc of liveLocations) {
      const k = `${loc.name.toLowerCase()}|${loc.lat.toFixed(3)}`;
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(loc);
      }
    }
    return combined;
  }, [locations, liveLocations, selectedRegion, typeFilter, search]);

  const handleSave = async (loc: SafeLocation) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    try {
      await addSavedLocation({
        label: loc.name,
        region: loc.region,
        lat: loc.lat,
        lng: loc.lng,
        locationRefId: loc.id,
      });
      await refreshUserCollections();
      setSavedId(loc.id);
      setTimeout(() => setSavedId(null), 2500);
    } catch (err) {
      console.error('Could not save location:', err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.locationsPage.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          {t.locationsPage.subtitle}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'uz'
                  ? 'Shahar, tuman yoki joy nomi (masalan: Qarshi, G‘uzor...)'
                  : lang === 'ru'
                  ? 'Город, район или название (например: Карши...)'
                  : t.map.searchPlaceholder
              }
              className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {searchingLive && (
              <Loader2 className="w-4 h-4 text-sky-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
            )}
          </div>
          <div className="md:col-span-4">
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">{t.map.allRegions}</option>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {LOC_TYPES.map((lt) => (
              <button
                key={lt}
                onClick={() => setTypeFilter(lt)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === lt
                    ? 'bg-slate-900 dark:bg-sky-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.locationTypes[lt]}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Jonli manba: OpenStreetMap'
              : lang === 'ru'
              ? 'Источник: OpenStreetMap'
              : 'Live source: OpenStreetMap'}
          </span>
        </div>
      </div>

      {/* Locations Grid */}
      {searchingLive && filtered.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
          <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.locationsPage.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((loc) => (
            <article
              key={loc.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t.locationTypes[loc.type]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {loc.isDemo
                      ? 'DEMO'
                      : loc.sourceOrg === 'OpenStreetMap'
                      ? 'OpenStreetMap'
                      : t.verification[loc.verificationStatus]}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {loc.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{loc.address}</p>
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                </p>
                {loc.services.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {t.locationsPage.services}:{' '}
                    </span>
                    {loc.services.join(' · ')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {loc.phone && (
                  <a
                    href={`tel:${loc.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {loc.phone}
                  </a>
                )}
                <button
                  onClick={() => focusOnMap(loc.lat, loc.lng, loc.name)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t.locationsPage.viewOnMap}
                </button>
                <a
                  href={getGoogleEarthUrl(loc.lat, loc.lng, 1200)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Google Earth"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <button
                  onClick={() => handleSave(loc)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 ml-auto"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {savedId === loc.id ? t.map.saved : t.map.saveLocation}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
