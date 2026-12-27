import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  MapPin,
  Info,
  Globe,
  PhoneCall,
  Wind,
  Droplets,
  Thermometer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import type { AlertCategory } from '../types';

interface UrlSource {
  url: string;
  title?: string;
}

interface LocalSafetyItem {
  title: string;
  category: AlertCategory;
  riskLevel: 'high' | 'warning' | 'unknown';
  scope: 'mahalla' | 'district' | 'region';
  locationName: string;
  description: string;
  sourceName: string;
  sourceUrl?: string;
}

interface LocalSafetyData {
  summary: string;
  restrictedZonesNote: string;
  weatherNow?: {
    tempC: number;
    windKmh: number;
    gustKmh: number;
    precipMm: number;
    humidity: number;
    label: string;
  };
  nearbyCount?: number;
  items: LocalSafetyItem[];
  sources: UrlSource[];
  checkedAt: string;
  cached?: boolean;
}

const RISK_TEXT: Record<'high' | 'warning' | 'unknown', string> = {
  high: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  unknown: 'text-sky-700 dark:text-sky-400',
};

const COPY = {
  uz: {
    heading: 'mahallangiz bo‘yicha holat va cheklovlar',
    refresh: 'Yangilash',
    checking: 'Ob-havo, seysmik holat va yo‘l cheklovlari tekshirilmoqda...',
    restrictedTitle: 'Borish taqiqlangan va yopiq joylar',
    noItems:
      'Ochiq manbalarda bu mahalla va tuman bo‘yicha hozircha tasdiqlangan favqulodda holat yoki yo‘l yopilishi topilmadi. Bu hudud mutlaqo xavfsiz degani emas — FVV va hokimiyat xabarlarini ham tekshiring.',
    sourcesLabel: 'Manbalar',
    openSource: 'Manba',
    updated: 'Tekshirildi',
    retry: 'Qayta urinish',
    wind: 'Shamol',
    rain: 'Yog‘in',
    humidity: 'Namlik',
    servicesNearby: 'yaqin yordam nuqtasi',
    scopeLabels: {
      mahalla: 'Mahalla',
      district: 'Tuman',
      region: 'Viloyat',
    },
    sourceBadge: 'Jonli monitoring',
  },
  ru: {
    heading: 'обстановка и ограничения по вашему району',
    refresh: 'Обновить',
    checking: 'Проверяем погоду, сейсмику и дорожные ограничения...',
    restrictedTitle: 'Закрытые и запретные зоны',
    noItems:
      'В открытых источниках по вашей махалле и району сейчас не найдено подтверждённых ограничений или ЧС. Это не гарантирует полную безопасность — сверяйтесь с МЧС и хокимиятом.',
    sourcesLabel: 'Источники',
    openSource: 'Источник',
    updated: 'Проверено',
    retry: 'Повторить',
    wind: 'Ветер',
    rain: 'Осадки',
    humidity: 'Влажность',
    servicesNearby: 'объектов помощи рядом',
    scopeLabels: {
      mahalla: 'Махалля',
      district: 'Район',
      region: 'Область',
    },
    sourceBadge: 'Живой мониторинг',
  },
  en: {
    heading: 'local status & restricted zones',
    refresh: 'Refresh',
    checking: 'Checking live weather, seismic events, and road restrictions...',
    restrictedTitle: 'Restricted & Prohibited Areas',
    noItems:
      'No confirmed active restrictions or emergency notices were found in public sources for your mahalla and district. Never assume an area is guaranteed safe — check official authorities.',
    sourcesLabel: 'Sources',
    openSource: 'Source',
    updated: 'Checked',
    retry: 'Retry',
    wind: 'Wind',
    rain: 'Precip',
    humidity: 'Humidity',
    servicesNearby: 'emergency points nearby',
    scopeLabels: {
      mahalla: 'Mahalla',
      district: 'District',
      region: 'Region',
    },
    sourceBadge: 'Live monitoring',
  },
} as const;

const SESSION_TTL_MS = 15 * 60_000;

function readSessionCache(key: string): LocalSafetyData | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: LocalSafetyData; expiresAt: number };
    if (!parsed || Date.now() > parsed.expiresAt) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(key: string, data: LocalSafetyData): void {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ data, expiresAt: Date.now() + SESSION_TTL_MS }),
    );
  } catch {
    // ignore storage errors
  }
}

export function LocalSafetyFeed() {
  const { lang, onboardingProfile, setOnboardingOpen } = useApp();
  const t = getT(lang);
  const c = COPY[lang];

  const [data, setData] = useState<LocalSafetyData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const regionObj = onboardingProfile
    ? REGIONS.find((r) => r.id === onboardingProfile.region)
    : undefined;
  const regionLabel = regionObj
    ? lang === 'uz'
      ? regionObj.nameUz
      : lang === 'ru'
      ? regionObj.nameRu
      : regionObj.nameEn
    : onboardingProfile?.region || '';

  const fetchLocalSafety = useCallback(
    async (forceRefresh = false) => {
      if (!onboardingProfile) return;
      const cacheKey = `safezone_local_safety_${onboardingProfile.region}_${onboardingProfile.district.toLowerCase()}_${onboardingProfile.mahalla.toLowerCase()}_${lang}`;

      if (!forceRefresh) {
        const hit = readSessionCache(cacheKey);
        if (hit) {
          setData(hit);
          setError(null);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/local-safety', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            region: onboardingProfile.region,
            regionLabel,
            district: onboardingProfile.district,
            mahalla: onboardingProfile.mahalla,
            language: lang,
            forceRefresh,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || 'Unable to load local safety information.');
        }
        setData(payload as LocalSafetyData);
        writeSessionCache(cacheKey, payload as LocalSafetyData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load local safety updates.');
      } finally {
        setLoading(false);
      }
    },
    [onboardingProfile, regionLabel, lang],
  );

  useEffect(() => {
    fetchLocalSafety(false);
  }, [fetchLocalSafety]);

  if (!onboardingProfile) return null;

  return (
    <div className="space-y-4">
      {/* Header bar with selected mahalla/district and refresh button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-sky-700 dark:text-sky-400 font-semibold mb-1">
            <Globe className="w-3.5 h-3.5" />
            <span>{c.sourceBadge}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="hover:underline"
            >
              {regionLabel} · {onboardingProfile.district}
            </button>
          </div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
            {onboardingProfile.mahalla} — {c.heading}
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchLocalSafety(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {c.refresh}
        </button>
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">{c.checking}</p>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-5 space-y-3">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fetchLocalSafety(true)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
            >
              {c.retry}
            </button>
            <a
              href="tel:112"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-red-700 dark:text-red-300 hover:underline"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              112
            </a>
          </div>
        </div>
      )}

      {/* Loaded live monitoring results */}
      {!loading && !error && data && (
        <div className="space-y-3">
          {/* Live weather summary strip */}
          {data.weatherNow && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Thermometer className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span className="truncate">{data.weatherNow.label}</span>
                </div>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {data.weatherNow.tempC}°C
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Wind className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{c.wind}</span>
                </div>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {data.weatherNow.windKmh} <span className="text-xs font-normal text-slate-500">km/h</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{c.rain}</span>
                </div>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {data.weatherNow.precipMm} <span className="text-xs font-normal text-slate-500">mm</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {data.nearbyCount ? c.servicesNearby : c.humidity}
                </div>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {data.nearbyCount ? data.nearbyCount : `${data.weatherNow.humidity}%`}
                </p>
              </div>
            </div>
          )}

          {/* Summary + Restricted Zones Note */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-4 sm:p-5 space-y-2">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  {data.summary}
                </p>
              </div>
              <div className="flex items-start gap-2.5 pt-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-900 dark:text-white mr-1.5">
                    {c.restrictedTitle}:
                  </span>
                  {data.restrictedZonesNote}
                </div>
              </div>
            </div>

            {/* Individual grounded items */}
            {data.items.length > 0 ? (
              data.items.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="p-4 sm:p-5 space-y-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className={`inline-flex items-center gap-1 font-semibold ${RISK_TEXT[item.riskLevel]}`}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {t.risk[item.riskLevel]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.categories[item.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {c.scopeLabels[item.scope]}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {item.locationName} · {item.sourceName}
                      </span>
                    </span>
                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-sans font-semibold hover:underline shrink-0"
                      >
                        {c.openSource}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {c.noItems}
              </div>
            )}
          </div>

          {/* Grounded citations + checked timestamp */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400 px-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {data.sources.length > 0 && (
                <>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {c.sourcesLabel}:
                  </span>
                  {data.sources.slice(0, 5).map((src, i) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline max-w-[200px] truncate"
                    >
                      <span className="truncate">
                        {src.title || `Source ${i + 1}`}
                      </span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  ))}
                </>
              )}
            </div>
            <span className="font-mono tabular-nums shrink-0">
              {c.updated}: {new Date(data.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
