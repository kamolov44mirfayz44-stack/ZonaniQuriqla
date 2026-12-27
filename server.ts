import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// In-memory rate limit for SafeZone AI requests (basic spam defense)
const aiRateLimit = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = aiRateLimit.get(key);
  if (!entry || now > entry.resetAt) {
    aiRateLimit.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'safezone-api',
    timestamp: new Date().toISOString(),
  });
});

interface OsmLocationResult {
  id: string;
  name: string;
  type: 'shelter' | 'hospital' | 'fire_station' | 'police_station' | 'assistance_point';
  region: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  services: string[];
  verificationStatus: 'unverified';
  sourceOrg: string;
  isDemo: false;
  createdAt: string;
  updatedAt: string;
}

const REGION_BBOX_CENTERS: Record<string, { lat: number; lng: number; nameEn: string; radius: number }> = {
  tashkent: { lat: 41.2995, lng: 69.2401, nameEn: 'Tashkent', radius: 0.25 },
  tashkent_region: { lat: 41.1066, lng: 69.3422, nameEn: 'Tashkent Region', radius: 0.9 },
  andijan: { lat: 40.7821, lng: 72.3442, nameEn: 'Andijan', radius: 0.6 },
  bukhara: { lat: 39.7747, lng: 64.4286, nameEn: 'Bukhara', radius: 0.9 },
  fergana: { lat: 40.3842, lng: 71.7843, nameEn: 'Fergana', radius: 0.7 },
  jizzakh: { lat: 40.1158, lng: 67.8422, nameEn: 'Jizzakh', radius: 0.8 },
  khorezm: { lat: 41.55, lng: 60.6333, nameEn: 'Khorezm', radius: 0.7 },
  namangan: { lat: 40.9983, lng: 71.6726, nameEn: 'Namangan', radius: 0.65 },
  navoiy: { lat: 40.1039, lng: 65.3792, nameEn: 'Navoiy', radius: 1.1 },
  qashqadaryo: { lat: 38.8606, lng: 65.7891, nameEn: 'Qashqadaryo', radius: 0.95 },
  nukus: { lat: 42.4531, lng: 59.6103, nameEn: 'Nukus', radius: 1.1 },
  samarkand: { lat: 39.6542, lng: 66.9597, nameEn: 'Samarkand', radius: 0.85 },
  syrdarya: { lat: 40.4897, lng: 68.7842, nameEn: 'Syrdarya', radius: 0.6 },
  surkhandarya: { lat: 37.2242, lng: 67.2783, nameEn: 'Surkhandarya', radius: 0.9 },
};

const locSearchCache = new Map<string, { data: OsmLocationResult[]; expiresAt: number }>();

app.get('/api/locations/search', async (req, res) => {
  const region = typeof req.query.region === 'string' ? req.query.region.trim() : 'all';
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : 'all';

  const cacheKey = `${region}|${typeFilter}|${rawQ.toLowerCase()}`;
  const cached = locSearchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    res.json({ locations: cached.data, cached: true });
    return;
  }

  const headers = {
    Accept: 'application/json',
    'User-Agent': 'SafeZonePublicSafetyApp/1.0',
  };

  const regionCenter = REGION_BBOX_CENTERS[region];
  let centerLat = regionCenter?.lat ?? 41.2995;
  let centerLng = regionCenter?.lng ?? 69.2401;
  let radius = regionCenter?.radius ?? 0.6;
  let bounded = Boolean(regionCenter);

  // If user typed a place name (e.g. "qarshi", "g'uzor", "urgut"), center the viewbox on it
  let matchedPlace = false;
  if (rawQ.length >= 2) {
    try {
      const geoUrl = new URL('https://nominatim.openstreetmap.org/search');
      geoUrl.searchParams.set('format', 'json');
      geoUrl.searchParams.set('limit', '1');
      geoUrl.searchParams.set('countrycodes', 'uz');
      geoUrl.searchParams.set('q', regionCenter ? `${rawQ}, ${regionCenter.nameEn}` : rawQ);
      const geoRes = await fetch(geoUrl.toString(), { headers });
      if (geoRes.ok) {
        const geoData = (await geoRes.json()) as Array<{ lat?: string; lon?: string; class?: string }>;
        if (geoData[0] && (geoData[0].class === 'place' || geoData[0].class === 'boundary')) {
          const glat = Number(geoData[0].lat);
          const glng = Number(geoData[0].lon);
          if (Number.isFinite(glat) && Number.isFinite(glng)) {
            centerLat = glat;
            centerLng = glng;
            radius = 0.25;
            bounded = true;
            matchedPlace = true;
          }
        }
      }
    } catch {
      // keep region center fallback
    }
  }

  const viewbox = `${(centerLng - radius).toFixed(4)},${(centerLat + radius).toFixed(4)},${(centerLng + radius).toFixed(4)},${(centerLat - radius).toFixed(4)}`;
  const targetGroups: Array<{
    key: OsmLocationResult['type'];
    query: string;
    fallbackTitle: string;
    phone: string;
    services: string[];
  }> = [
    { key: 'hospital', query: 'hospital', fallbackTitle: 'Shifoxona', phone: '103', services: ['Tibbiy yordam', 'Shifoxona (OSM)'] },
    { key: 'fire_station', query: 'fire station', fallbackTitle: 'Yong‘in xizmati bo‘limi', phone: '101', services: ['Yong‘in xizmati (OSM)'] },
    { key: 'police_station', query: 'police', fallbackTitle: 'Ichki ishlar bo‘limi (IIO)', phone: '102', services: ['Ichki ishlar / IIO (OSM)'] },
    { key: 'assistance_point', query: 'clinic', fallbackTitle: 'Poliklinika / yordam punkti', phone: '103', services: ['Poliklinika / yordam (OSM)'] },
  ];

  const activeGroups =
    typeFilter === 'all'
      ? targetGroups
      : typeFilter === 'shelter'
      ? [{ key: 'shelter' as const, query: 'shelter', fallbackTitle: 'Favqulodda boshpana / markaz', phone: '112', services: ['Boshpana / markaz (OSM)'] }]
      : targetGroups.filter((g) => g.key === typeFilter);

  const inferOsmType = (
    row: { name?: string; display_name?: string; type?: string; class?: string },
  ): OsmLocationResult['type'] | null => {
    const t = String(row.type || '').toLowerCase();
    const label = `${row.name || ''} ${row.display_name || ''}`.toLowerCase();
    if (['kindergarten', 'school', 'university', 'college', 'shop', 'cafe', 'restaurant'].includes(t)) {
      return null;
    }
    if (t === 'fire_station' || label.includes('yong') || label.includes('пожар')) return 'fire_station';
    if (t === 'police' || label.includes('iio') || label.includes('iib') || label.includes('ровд') || label.includes('ииб')) return 'police_station';
    if (t === 'hospital' || label.includes('shifoxona') || label.includes('больниц') || label.includes('kasalxona')) return 'hospital';
    if (t === 'clinic' || t === 'doctors' || label.includes('poliklinika') || label.includes('klinika') || label.includes('клиника')) return 'assistance_point';
    if (t === 'shelter' || t === 'community_centre' || label.includes('boshpana') || label.includes('fvv') || label.includes('мчс')) return 'shelter';
    return null;
  };

  const searchPlace = async (
    queryText: string,
    fallbackType: OsmLocationResult['type'],
    fallbackTitle: string,
    defaultPhone: string,
    defaultServices: string[],
    limit = 6,
    allowTypeInfer = false,
  ): Promise<OsmLocationResult[]> => {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('countrycodes', 'uz');
      url.searchParams.set('extratags', '1');
      url.searchParams.set('addressdetails', '1');
      if (bounded) {
        url.searchParams.set('viewbox', viewbox);
        url.searchParams.set('bounded', '1');
      }
      url.searchParams.set('q', queryText);

      const resp = await fetch(url.toString(), { headers });
      if (!resp.ok) return [];
      const rows = (await resp.json()) as Array<{
        place_id?: number;
        name?: string;
        display_name?: string;
        lat?: string;
        lon?: string;
        type?: string;
        class?: string;
        extratags?: { phone?: string; 'contact:phone'?: string };
      }>;
      if (!Array.isArray(rows)) return [];
      const nowIso = new Date().toISOString();
      const out: OsmLocationResult[] = [];
      for (const row of rows) {
        const lat = Number(row.lat);
        const lng = Number(row.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        // Skip bare roads and non-safety entities when doing direct name search
        if (allowTypeInfer && row.class === 'highway') continue;
        const resolvedType = allowTypeInfer ? inferOsmType(row) : fallbackType;
        if (!resolvedType) continue;
        const rawName = (row.name || '').trim();
        const isGenericRoadRef = !rawName;
        const name = rawName || fallbackTitle;
        const addrParts = String(row.display_name || '')
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p && p !== rawName && p !== 'Oʻzbekiston' && p !== 'Uzbekistan');
        const typeDefaults = targetGroups.find((g) => g.key === resolvedType);
        const osmPhone =
          row.extratags?.phone || row.extratags?.['contact:phone'] || typeDefaults?.phone || defaultPhone;
        out.push({
          id: `osm-${row.place_id ?? `${lat.toFixed(4)}-${lng.toFixed(4)}`}`,
          name: (isGenericRoadRef && addrParts[0] ? `${fallbackTitle} — ${addrParts[0]}` : name).slice(0, 140),
          type: resolvedType,
          region: region !== 'all' ? region : 'uzbekistan',
          address: addrParts.slice(0, 4).join(', ') || name,
          lat,
          lng,
          phone: String(osmPhone).slice(0, 40),
          services: typeDefaults?.services || defaultServices,
          verificationStatus: 'unverified',
          sourceOrg: 'OpenStreetMap',
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
      return out;
    } catch {
      return [];
    }
  };

  try {
    const tasks: Array<Promise<OsmLocationResult[]>> = [];

    // If user typed a specific facility name (not a place/district), search it directly first
    if (rawQ.length >= 2 && !matchedPlace) {
      const firstGroup = activeGroups[0] ?? targetGroups[0];
      tasks.push(
        searchPlace(
          rawQ,
          firstGroup.key,
          firstGroup.fallbackTitle,
          firstGroup.phone,
          firstGroup.services,
          10,
          true,
        ),
      );
    }

    // Search clean category terms strictly inside the bounded viewbox (avoids missing local names
    // and avoids matching the Uzbek word "qarshi" inside unrelated city names)
    if (!rawQ || matchedPlace) {
      for (const g of activeGroups) {
        tasks.push(
          searchPlace(
            g.query,
            g.key,
            g.fallbackTitle,
            g.phone,
            g.services,
            typeFilter === 'all' ? 5 : 12,
          ),
        );
      }
    }

    const settled = await Promise.all(tasks);
    const merged: OsmLocationResult[] = [];
    const seen = new Set<string>();
    for (const batch of settled) {
      for (const loc of batch) {
        const key = `${loc.name.toLowerCase()}|${loc.lat.toFixed(3)}|${loc.lng.toFixed(3)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(loc);
      }
    }

    // If a non-place facility query returned nothing, fall back to category results in the region
    if (merged.length === 0 && rawQ) {
      const retrySettled = await Promise.all(
        activeGroups.map((g) =>
          searchPlace(g.query, g.key, g.fallbackTitle, g.phone, g.services, 5),
        ),
      );
      for (const batch of retrySettled) {
        for (const loc of batch) {
          const key = `${loc.name.toLowerCase()}|${loc.lat.toFixed(3)}|${loc.lng.toFixed(3)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(loc);
        }
      }
    }

    locSearchCache.set(cacheKey, { data: merged, expiresAt: Date.now() + 15 * 60_000 });
    res.json({ locations: merged, cached: false });
  } catch (err) {
    console.error('Locations search error:', err);
    res.json({ locations: [], cached: false });
  }
});

interface UrlSource {
  url: string;
  title?: string;
}

interface LocalSafetyItem {
  title: string;
  category: 'road_closure' | 'severe_weather' | 'flood' | 'fire' | 'earthquake' | 'other';
  riskLevel: 'high' | 'warning' | 'unknown';
  scope: 'mahalla' | 'district' | 'region';
  locationName: string;
  description: string;
  sourceName: string;
  sourceUrl?: string;
}

interface LocalSafetyResponse {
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
  cached: boolean;
}

interface SafetyAdviceResponse {
  headline: string;
  steps: string[];
  avoid: string[];
  emergencyNumber: string;
  sourceNote: string;
  generatedByAi: boolean;
}

const REGION_FALLBACK_COORDS: Record<string, { lat: number; lng: number }> = {
  tashkent: { lat: 41.2995, lng: 69.2401 },
  tashkent_region: { lat: 41.1066, lng: 69.3422 },
  andijan: { lat: 40.7821, lng: 72.3442 },
  bukhara: { lat: 39.7747, lng: 64.4286 },
  fergana: { lat: 40.3842, lng: 71.7843 },
  jizzakh: { lat: 40.1158, lng: 67.8422 },
  khorezm: { lat: 41.55, lng: 60.6333 },
  namangan: { lat: 40.9983, lng: 71.6726 },
  navoiy: { lat: 40.1039, lng: 65.3792 },
  qashqadaryo: { lat: 38.8606, lng: 65.7891 },
  nukus: { lat: 42.4531, lng: 59.6103 },
  samarkand: { lat: 39.6542, lng: 66.9597 },
  syrdarya: { lat: 40.4897, lng: 68.7842 },
  surkhandarya: { lat: 37.2242, lng: 67.2783 },
};

const VALID_CATEGORIES = new Set(['road_closure', 'severe_weather', 'flood', 'fire', 'earthquake', 'other']);
const localSafetyCache = new Map<string, { data: LocalSafetyResponse; expiresAt: number }>();
const adviceCache = new Map<string, { data: SafetyAdviceResponse; expiresAt: number }>();
const LOCAL_CACHE_TTL_MS = 10 * 60_000;
const ADVICE_CACHE_TTL_MS = 60 * 60_000;

function cleanPlace(s: string): string {
  return s
    .replace(/\b(MFY|MSG|tumani|shahri|viloyati|район|город|область)\b/gi, '')
    .replace(/[‘’`]/g, "'")
    .trim();
}

function describeWmoCode(code: number, lang: string): string {
  const uz: Record<number, string> = {
    0: 'Ochiq osmon',
    1: 'Asosan ochiq',
    2: 'Qisman bulutli',
    3: 'Bulutli',
    45: 'Tuman',
    48: 'Qalin tuman / qirov',
    51: 'Yengil shig‘ir yomg‘ir',
    53: 'O‘rtacha shig‘ir yomg‘ir',
    55: 'Kuchli shig‘ir yomg‘ir',
    61: 'Yengil yomg‘ir',
    63: 'O‘rtacha yomg‘ir',
    65: 'Kuchli yomg‘ir',
    71: 'Yengil qor',
    73: 'O‘rtacha qor',
    75: 'Kuchli qor',
    80: 'Yomg‘irli jala',
    81: 'Kuchli jala',
    82: 'Juda kuchli jala',
    95: 'Momaqaldiroq',
    96: 'Do‘l aralash momaqaldiroq',
    99: 'Kuchli do‘l va momaqaldiroq',
  };
  const ru: Record<number, string> = {
    0: 'Ясно',
    1: 'Преимущественно ясно',
    2: 'Переменная облачность',
    3: 'Пасмурно',
    45: 'Туман',
    48: 'Изморозь и туман',
    51: 'Слабая морось',
    53: 'Умеренная морось',
    55: 'Сильная морось',
    61: 'Слабый дождь',
    63: 'Умеренный дождь',
    65: 'Сильный дождь',
    71: 'Слабый снег',
    73: 'Умеренный снег',
    75: 'Сильный снег',
    80: 'Ливень',
    81: 'Сильный ливень',
    82: 'Очень сильный ливень',
    95: 'Гроза',
    96: 'Гроза с градом',
    99: 'Сильная гроза с градом',
  };
  const en: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Light rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Light snow',
    73: 'Moderate snow',
    75: 'Heavy snow',
    80: 'Rain showers',
    81: 'Heavy showers',
    82: 'Violent showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with hail',
    99: 'Severe thunderstorm',
  };
  const map = lang === 'ru' ? ru : lang === 'en' ? en : uz;
  return map[code] || (lang === 'ru' ? 'Переменная погода' : lang === 'en' ? 'Variable weather' : 'O‘zgaruvchan ob-havo');
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveCoordsServer(
  regionId: string,
  district: string,
  mahalla: string,
): Promise<{ lat: number; lng: number; precision: 'mahalla' | 'district' | 'region' }> {
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'SafeZonePublicSafetyApp/1.0',
  };
  const cMahalla = cleanPlace(mahalla);
  const cDistrict = cleanPlace(district);

  const tryQuery = async (q: string) => {
    const data = await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=uz&q=${encodeURIComponent(q)}`,
      { headers },
      4000,
    );
    if (Array.isArray(data) && data[0]) {
      const lat = Number((data[0] as { lat?: string }).lat);
      const lng = Number((data[0] as { lon?: string }).lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
    return null;
  };

  if (cMahalla.length >= 2 && cDistrict.length >= 2) {
    const hit = await tryQuery(`${cMahalla}, ${cDistrict}, Uzbekistan`);
    if (hit) return { ...hit, precision: 'mahalla' };
  }
  if (cDistrict.length >= 2) {
    const hit = await tryQuery(`${cDistrict}, Uzbekistan`);
    if (hit) return { ...hit, precision: 'district' };
  }
  const fb = REGION_FALLBACK_COORDS[regionId] || REGION_FALLBACK_COORDS.tashkent;
  return { ...fb, precision: 'region' };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchLiveSignals(
  lat: number,
  lng: number,
  district: string,
  regionLabel: string,
  mahalla: string,
  language: string,
) {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,weather_code&daily=temperature_2m_max,temperature_2m_min,wind_gusts_10m_max,precipitation_sum,weather_code&timezone=Asia%2FTashkent&forecast_days=2`;
  const quakeSince = new Date(Date.now() - 14 * 24 * 60 * 60_000).toISOString().slice(0, 10);
  const quakeUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${quakeSince}&minmagnitude=2.8&minlatitude=36&maxlatitude=46&minlongitude=55&maxlongitude=75&limit=5&orderby=time`;
  const overpassQuery = `[out:json][timeout:4];(node["amenity"~"hospital|fire_station|police"](around:10000,${lat.toFixed(4)},${lng.toFixed(4)});way["highway"="construction"](around:8000,${lat.toFixed(4)},${lng.toFixed(4)});way["access"="no"]["highway"](around:6000,${lat.toFixed(4)},${lng.toFixed(4)}););out center 10;`;

  const [weatherRaw, quakeRaw, osmRaw] = await Promise.all([
    fetchJsonWithTimeout(weatherUrl, { headers: { Accept: 'application/json' } }, 4500),
    fetchJsonWithTimeout(quakeUrl, { headers: { Accept: 'application/json' } }, 4500),
    fetchJsonWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'SafeZonePublicSafetyApp/1.0',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      },
      4500,
    ),
  ]);

  const items: LocalSafetyItem[] = [];
  const sources: UrlSource[] = [
    { url: 'https://fvv.uz', title: language === 'uz' ? 'FVV (Favqulodda vaziyatlar vazirligi)' : language === 'ru' ? 'МЧС Узбекистана (fvv.uz)' : 'Ministry of Emergency Situations (fvv.uz)' },
    { url: 'https://hydromet.uz', title: language === 'uz' ? 'O‘zgidromet (hydromet.uz)' : language === 'ru' ? 'Узгидромет (hydromet.uz)' : 'Uzhydromet (hydromet.uz)' },
  ];

  let weatherNow: LocalSafetyResponse['weatherNow'];
  const w = weatherRaw as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      wind_speed_10m?: number;
      wind_gusts_10m?: number;
      precipitation?: number;
      weather_code?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      wind_gusts_10m_max?: number[];
      precipitation_sum?: number[];
      weather_code?: number[];
    };
  } | null;

  if (w?.current) {
    const tempC = Math.round(Number(w.current.temperature_2m ?? 0));
    const windKmh = Math.round(Number(w.current.wind_speed_10m ?? 0));
    const gustKmh = Math.round(Number(w.current.wind_gusts_10m ?? windKmh));
    const precipMm = Number(Number(w.current.precipitation ?? 0).toFixed(1));
    const humidity = Math.round(Number(w.current.relative_humidity_2m ?? 0));
    const code = Number(w.current.weather_code ?? 0);
    const label = describeWmoCode(code, language);
    weatherNow = { tempC, windKmh, gustKmh, precipMm, humidity, label };
    sources.push({ url: 'https://open-meteo.com/', title: 'Open-Meteo Live Weather' });

    const maxGust = Math.max(gustKmh, Math.round(Number(w.daily?.wind_gusts_10m_max?.[0] ?? 0)));
    const dailyPrecip = Number(Number(w.daily?.precipitation_sum?.[0] ?? 0).toFixed(1));
    const maxTemp = Math.round(Number(w.daily?.temperature_2m_max?.[0] ?? tempC));
    const minTemp = Math.round(Number(w.daily?.temperature_2m_min?.[0] ?? tempC));

    if (maxGust >= 45 || dailyPrecip >= 10 || maxTemp >= 40 || minTemp <= -8 || code >= 95) {
      const isHigh = maxGust >= 70 || dailyPrecip >= 25 || code >= 96;
      items.push({
        title:
          language === 'uz'
            ? `${district}: noqulay ob-havo ogohlantirishi`
            : language === 'ru'
            ? `${district}: неблагоприятные погодные условия`
            : `${district}: weather advisory`,
        category: dailyPrecip >= 18 ? 'flood' : 'severe_weather',
        riskLevel: isHigh ? 'high' : 'warning',
        scope: 'district',
        locationName: `${mahalla}, ${district}`,
        description:
          language === 'uz'
            ? `Hozir ${tempC}°C (${label}), shamol tezligi ${windKmh} km/soat (kuchayishi ${maxGust} km/soat gacha), sutkalik yog‘ingarchilik ${dailyPrecip} mm.`
            : language === 'ru'
            ? `Сейчас ${tempC}°C (${label}), ветер ${windKmh} км/ч (порывы до ${maxGust} км/ч), осадки за сутки ${dailyPrecip} мм.`
            : `Currently ${tempC}°C (${label}), wind ${windKmh} km/h (gusts up to ${maxGust} km/h), daily precipitation ${dailyPrecip} mm.`,
        sourceName: 'Open-Meteo Live',
        sourceUrl: 'https://open-meteo.com/',
      });
    } else {
      items.push({
        title:
          language === 'uz'
            ? `${district}: hozirgi ob-havo — ${tempC}°C, ${label}`
            : language === 'ru'
            ? `${district}: текущая погода — ${tempC}°C, ${label}`
            : `${district}: current weather — ${tempC}°C, ${label}`,
        category: 'severe_weather',
        riskLevel: 'unknown',
        scope: 'district',
        locationName: `${mahalla}, ${district}`,
        description:
          language === 'uz'
            ? `Havo namligi ${humidity}%, shamol ${windKmh} km/soat (kuchayishi ${maxGust} km/soat), kutilayotgan yog‘ingarchilik ${dailyPrecip} mm. Bugungi harorat ${minTemp}°C .. ${maxTemp}°C.`
            : language === 'ru'
            ? `Влажность ${humidity}%, ветер ${windKmh} км/ч (порывы ${maxGust} км/ч), осадки ${dailyPrecip} мм. Сегодня ${minTemp}°C .. ${maxTemp}°C.`
            : `Humidity ${humidity}%, wind ${windKmh} km/h (gusts ${maxGust} km/h), precipitation ${dailyPrecip} mm. Today ${minTemp}°C to ${maxTemp}°C.`,
        sourceName: 'Open-Meteo Live',
        sourceUrl: 'https://open-meteo.com/',
      });
    }
  }

  // Real recent earthquakes in/near Uzbekistan (USGS)
  const qData = quakeRaw as {
    features?: Array<{
      properties?: { mag?: number; place?: string; time?: number; url?: string };
      geometry?: { coordinates?: [number, number, number] };
    }>;
  } | null;

  if (Array.isArray(qData?.features) && qData.features.length > 0) {
    sources.push({ url: 'https://earthquake.usgs.gov/', title: 'USGS Earthquake Monitor' });
    const sorted = qData.features
      .map((f) => {
        const coords = f.geometry?.coordinates;
        const distKm = coords ? Math.round(haversineKm(lat, lng, coords[1], coords[0])) : 9999;
        return { f, distKm };
      })
      .sort((a, b) => a.distKm - b.distKm);

    const closest = sorted[0];
    if (closest && closest.distKm <= 500) {
      const mag = Number(closest.f.properties?.mag ?? 0).toFixed(1);
      const place = String(closest.f.properties?.place || regionLabel);
      const timeStr = closest.f.properties?.time
        ? new Date(closest.f.properties.time).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'uz-UZ')
        : '';
      items.push({
        title:
          language === 'uz'
            ? `Seysmik holat: M${mag} — hududdan ~${closest.distKm} km uzoqlikda`
            : language === 'ru'
            ? `Сейсмическая сводка: M${mag} — около ${closest.distKm} км от вас`
            : `Seismic activity: M${mag} — approx. ${closest.distKm} km away`,
        category: 'earthquake',
        riskLevel: Number(mag) >= 5.0 && closest.distKm <= 200 ? 'high' : Number(mag) >= 4.0 && closest.distKm <= 250 ? 'warning' : 'unknown',
        scope: 'region',
        locationName: place,
        description:
          language === 'uz'
            ? `So‘nggi 14 kun ichida qayd etilgan eng yaqin yer silkinishi (${timeStr}): ${place}. Manba: USGS seysmik monitoring.`
            : language === 'ru'
            ? `Ближайшее зафиксированное за 14 дней землетрясение (${timeStr}): ${place}. Источник: USGS.`
            : `Closest recorded seismic event in the last 14 days (${timeStr}): ${place}. Source: USGS.`,
        sourceName: 'USGS Seismic Feed',
        sourceUrl: closest.f.properties?.url || 'https://earthquake.usgs.gov/',
      });
    }
  }

  // Real OpenStreetMap nearby services & road construction/closures
  let nearbyCount = 0;
  let restrictedFound = 0;
  const osm = osmRaw as {
    elements?: Array<{
      tags?: Record<string, string>;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
    }>;
  } | null;

  if (Array.isArray(osm?.elements) && osm.elements.length > 0) {
    sources.push({ url: 'https://www.openstreetmap.org/', title: 'OpenStreetMap Data' });
    for (const el of osm.elements) {
      const tags = el.tags || {};
      if (tags.highway === 'construction' || tags.access === 'no') {
        restrictedFound += 1;
        if (restrictedFound <= 2) {
          const roadName = tags.name || (language === 'uz' ? 'Ta’mirlanayotgan / yopiq yo‘l' : language === 'ru' ? 'Закрытый / ремонтируемый участок' : 'Road construction / closed segment');
          items.push({
            title:
              language === 'uz'
                ? `Yo‘l cheklovi: ${roadName}`
                : language === 'ru'
                ? `Ограничение дороги: ${roadName}`
                : `Road restriction: ${roadName}`,
            category: 'road_closure',
            riskLevel: 'warning',
            scope: 'district',
            locationName: `${district}, ${regionLabel}`,
            description:
              language === 'uz'
                ? 'OpenStreetMap ma’lumotlariga ko‘ra ushbu uchastkada ta’mirlash ishlari yoki kirish cheklovi belgilangan. Harakatdan oldin aylanma yo‘lni tekshiring.'
                : language === 'ru'
                ? 'По данным OpenStreetMap на этом участке отмечены ремонтные работы или ограничение доступа. Проверьте объездной маршрут.'
                : 'OpenStreetMap marks this segment under construction or restricted access. Check detour routes before traveling.',
            sourceName: 'OpenStreetMap',
            sourceUrl: `https://www.openstreetmap.org/?mlat=${(el.lat ?? el.center?.lat ?? lat).toFixed(5)}&mlon=${(el.lon ?? el.center?.lon ?? lng).toFixed(5)}#map=15/${(el.lat ?? el.center?.lat ?? lat).toFixed(5)}/${(el.lon ?? el.center?.lon ?? lng).toFixed(5)}`,
          });
        }
      } else if (tags.amenity === 'hospital' || tags.amenity === 'fire_station' || tags.amenity === 'police') {
        nearbyCount += 1;
      }
    }
  }

  return { items, sources, weatherNow, nearbyCount, restrictedFound };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(unfenced);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(unfenced.slice(start, end + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

app.post('/api/ai/local-safety', async (req, res) => {
  const body = req.body ?? {};
  const regionId = typeof body.region === 'string' ? body.region.trim().slice(0, 60) : '';
  const regionLabel = typeof body.regionLabel === 'string' ? body.regionLabel.trim().slice(0, 80) : regionId;
  const district = typeof body.district === 'string' ? body.district.trim().slice(0, 100) : '';
  const mahalla = typeof body.mahalla === 'string' ? body.mahalla.trim().slice(0, 120) : '';
  const language = ['uz', 'ru', 'en'].includes(body.language) ? body.language : 'uz';
  const forceRefresh = body.forceRefresh === true;

  if (!regionId || !district || !mahalla) {
    res.status(400).json({ error: 'Region, district, and mahalla are required.' });
    return;
  }

  const cacheKey = `${regionId}|${district.toLowerCase()}|${mahalla.toLowerCase()}|${language}`;
  const cached = localSafetyCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
    res.json({ ...cached.data, cached: true });
    return;
  }

  try {
    const coords = await resolveCoordsServer(regionId, district, mahalla);
    const live = await fetchLiveSignals(coords.lat, coords.lng, district, regionLabel, mahalla, language);

    // Deterministic honest fallback summary (always works even if AI quota is tight)
    let summary =
      language === 'uz'
        ? `${mahalla} (${district}, ${regionLabel}) bo‘yicha jonli ob-havo va seysmik monitoring ma’lumotlari yuklandi.${live.weatherNow ? ` Hozir ${live.weatherNow.tempC}°C (${live.weatherNow.label}), shamol ${live.weatherNow.windKmh} km/soat.` : ''}`
        : language === 'ru'
        ? `Загружены актуальные погодные и сейсмические данные для ${mahalla} (${district}, ${regionLabel}).${live.weatherNow ? ` Сейчас ${live.weatherNow.tempC}°C (${live.weatherNow.label}), ветер ${live.weatherNow.windKmh} км/ч.` : ''}`
        : `Live weather and seismic monitoring data loaded for ${mahalla} (${district}, ${regionLabel}).${live.weatherNow ? ` Currently ${live.weatherNow.tempC}°C (${live.weatherNow.label}), wind ${live.weatherNow.windKmh} km/h.` : ''}`;

    let restrictedZonesNote =
      live.restrictedFound > 0
        ? language === 'uz'
          ? `OpenStreetMap xarita ma’lumotlarida ${district} yaqinida ${live.restrictedFound} ta ta’mirlanayotgan yoki kirish cheklangan yo‘l uchastkasi belgilangan. Yo‘lga chiqishdan oldin rasmiy FVV va YHXX xabarlarini tekshiring.`
          : language === 'ru'
          ? `В OpenStreetMap рядом с ${district} отмечено ${live.restrictedFound} ремонтируемых или закрытых участков. Проверяйте официальные сообщения МЧС и ГСБДД.`
          : `OpenStreetMap marks ${live.restrictedFound} construction or restricted-access road segments near ${district}. Check official authority updates.`
        : language === 'uz'
        ? 'Ochiq xarita ma’lumotlarida (OpenStreetMap) bu mahalla yaqinida yopiq yoki borish taqiqlangan yo‘l belgilanmagan. Shunday bo‘lsa-da, vaqtinchalik cheklovlar bo‘yicha mahalliy hokimiyat va FVV (112) ma’lumotlariga tayaning.'
        : language === 'ru'
        ? 'В открытых данных OpenStreetMap поблизости нет отмеченных закрытых или запретных дорог. Всегда проверяйте временные ограничения через МЧС (112) и хокимият.'
        : 'OpenStreetMap currently shows no mapped closed or prohibited roads nearby. Always check official authorities and 112 for temporary restrictions.';

    // Enhance summary concisely via Gemini (no google_search tool, so no 429 quota block!)
    const ai = getGeminiClient();
    if (ai && live.items.length > 0) {
      try {
        const langLabel =
          language === 'uz' ? 'Uzbek (Latin script)' : language === 'ru' ? 'Russian' : 'English';
        const factsBlock = live.items
          .map((i) => `- [${i.category}/${i.riskLevel}] ${i.title}: ${i.description}`)
          .join('\n');
        const aiRes = await withTimeout(
          ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            system_instruction: `You are SafeZone AI. Summarize ONLY the verified live facts provided below strictly in ${langLabel}. NEVER invent alerts, closures, addresses, or phone numbers. Output a single JSON object: {"summary":"1-2 calm sentences","restrictedZonesNote":"1-2 sentences on closures/restrictions based ONLY on the facts and advising official FVV/112 checks"}.`,
            input: `Location: ${mahalla}, ${district}, ${regionLabel}, Uzbekistan.\nLive data facts:\n${factsBlock}\nRoad construction/restricted segments found: ${live.restrictedFound}\nNearby emergency facilities mapped: ${live.nearbyCount}`,
            generation_config: { thinking_level: 'minimal' },
            store: false,
          }),
          6000,
        );
        const parsed = extractJsonObject(aiRes.output_text || '');
        if (parsed && typeof parsed.summary === 'string' && parsed.summary.trim()) {
          summary = parsed.summary.trim().slice(0, 500);
        }
        if (parsed && typeof parsed.restrictedZonesNote === 'string' && parsed.restrictedZonesNote.trim()) {
          restrictedZonesNote = parsed.restrictedZonesNote.trim().slice(0, 450);
        }
      } catch (aiErr) {
        console.warn('Gemini summary fallback used:', aiErr instanceof Error ? aiErr.message : aiErr);
      }
    }

    const responseData: LocalSafetyResponse = {
      summary,
      restrictedZonesNote,
      weatherNow: live.weatherNow,
      nearbyCount: live.nearbyCount,
      items: live.items,
      sources: live.sources,
      checkedAt: new Date().toISOString(),
      cached: false,
    };

    localSafetyCache.set(cacheKey, {
      data: responseData,
      expiresAt: Date.now() + LOCAL_CACHE_TTL_MS,
    });

    res.json(responseData);
  } catch (error: unknown) {
    console.error('Local safety lookup error:', error);
    res.status(502).json({
      error:
        language === 'uz'
          ? 'Mahalliy ma’lumotlarni yuklab bo‘lmadi. Shoshilinch holatda 112 ga qo‘ng‘iroq qiling.'
          : language === 'ru'
          ? 'Не удалось загрузить местные данные. В экстренной ситуации звоните 112.'
          : 'Unable to load live local safety data. In immediate danger, call 112.',
    });
  }
});

const FALLBACK_ADVICE: Record<string, Record<'uz' | 'ru' | 'en', SafetyAdviceResponse>> = {
  earthquake: {
    uz: {
      headline: 'Bunday vaziyatda (zilzila paytida)',
      steps: [
        'Tinchlikni saqlang va darhol yerga cho‘kib, mustahkam stol ostiga yoki deraza, oyna va og‘ir shkaflardan uzoqdagi ichki asosiy devor cheti (burchagi)ga yashirining.',
        'Boshingiz va bo‘yningizni qo‘llaringiz bilan yopib, silkinish to‘liq to‘xtaguncha joyingizda turing.',
        'Liftdan aslo foydalanmang — silkinish tugagach, zinadan ehtiyotkorlik bilan ochiq maydonga chiqing.',
        'Ko‘chada bo‘lsangiz, binolar, elektr simlari va daraxtlardan uzoqroq ochiq joyda turing.',
      ],
      avoid: ['Deraza va oynalar yonida turmang', 'Liftdan foydalanmang', 'Silkinish paytida zinadan yugurmang'],
      emergencyNumber: '112',
      sourceNote: 'FVV va IFRC xalqaro xavfsizlik yo‘riqnomasi asosida',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать при землетрясении',
      steps: [
        'Сохраняйте спокойствие: пригнитесь и укройтесь под прочным столом или у внутреннего несущего угла стены подальше от окон и тяжёлой мебели.',
        'Закройте голову и шею руками и оставайтесь на месте до полной остановки толчков.',
        'Не пользуйтесь лифтом — после окончания толчков аккуратно спуститесь по лестнице на открытое место.',
        'На улице отойдите подальше от зданий, линий электропередач и деревьев.',
      ],
      avoid: ['Не стойте у окон и стеклянных дверей', 'Не пользуйтесь лифтом', 'Не выбегайте на лестницу во время толчков'],
      emergencyNumber: '112',
      sourceNote: 'На основе рекомендаций МЧС и IFRC',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do during an earthquake',
      steps: [
        'Drop to the floor, take cover under a sturdy table or crouch beside an interior load-bearing wall corner away from windows and heavy furniture.',
        'Protect your head and neck with your arms and hold on until shaking completely stops.',
        'Never use elevators — once shaking stops, carefully take the stairs to an open area.',
        'If outdoors, move to an open space away from buildings, power lines, and trees.',
      ],
      avoid: ['Stay away from windows and glass', 'Do not use elevators', 'Do not run down stairs while shaking'],
      emergencyNumber: '112',
      sourceNote: 'Based on IFRC / Ready.gov guidance',
      generatedByAi: false,
    },
  },
  fire: {
    uz: {
      headline: 'Bunday vaziyatda (yong‘in paytida)',
      steps: [
        'Tutun ko‘p bo‘lsa, egilib yoki emaklab yuring — toza havo pastda bo‘ladi.',
        'Darhol 101 yoki 112 ga qo‘ng‘iroq qiling va aniq manzilni ayting.',
        'Liftdan foydalanmang; evakuatsiya zinapoyasi orqali chiqing va chiqqanda eshiklarni yopib keting.',
      ],
      avoid: ['Liftdan foydalanmang', 'Yopiq xonaga qaytib kirmang', 'Elektr yong‘iniga suv sepmang'],
      emergencyNumber: '101',
      sourceNote: 'FVV yong‘in xavfsizligi qoidalari asosida',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать при пожаре',
      steps: [
        'При задымлении передвигайтесь пригнувшись или ползком — внизу больше чистого воздуха.',
        'Немедленно позвоните 101 или 112 и сообщите точный адрес.',
        'Не пользуйтесь лифтом — эвакуируйтесь по лестнице и закрывайте за собой двери.',
      ],
      avoid: ['Не пользуйтесь лифтом', 'Не возвращайтесь в горящее помещение', 'Не тушите электроприборы водой'],
      emergencyNumber: '101',
      sourceNote: 'На основе правил пожарной безопасности МЧС',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do during a fire',
      steps: [
        'Stay low below smoke while moving toward the nearest exit.',
        'Call 101 or 112 immediately and give your exact location.',
        'Never use elevators; use stairs and close doors behind you to slow the fire.',
      ],
      avoid: ['Do not use elevators', 'Never re-enter a burning building', 'Do not pour water on electrical fires'],
      emergencyNumber: '101',
      sourceNote: 'Based on standard fire safety guidance',
      generatedByAi: false,
    },
  },
  flood: {
    uz: {
      headline: 'Bunday vaziyatda (sel va toshqin paytida)',
      steps: [
        'Darhol balandroq joyga yoki binoning yuqori qavatiga chiqing.',
        'Gaz, elektr va suvni imkon bo‘lsa o‘chiring; hujjat va zarur dori-darmonlarni oling.',
        'Tez oqayotgan suvdan piyoda ham, mashinada ham kesib o‘tmang.',
      ],
      avoid: ['Suv bosgan yo‘ldan yurib yoki haydab o‘tmang', 'Soy va ariq bo‘ylarida qolmang'],
      emergencyNumber: '112',
      sourceNote: 'FVV sel va toshqin xavfsizligi yo‘riqnomasi asosida',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать при селе и наводнении',
      steps: [
        'Немедленно поднимитесь на возвышенность или верхний этаж здания.',
        'При возможности отключите газ, электричество и воду, возьмите документы и аптечку.',
        'Не переходите и не переезжайте потоки воды.',
      ],
      avoid: ['Не пересекайте затопленные дороги', 'Не оставайтесь в руслах рек и саев'],
      emergencyNumber: '112',
      sourceNote: 'На основе рекомендаций МЧС',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do during a flood',
      steps: [
        'Move immediately to higher ground or upper floors.',
        'Turn off utilities if safe, and carry essential documents and medicines.',
        'Never walk or drive through moving floodwater.',
      ],
      avoid: ['Do not cross flooded roads', 'Stay away from riverbanks and drainage channels'],
      emergencyNumber: '112',
      sourceNote: 'Based on flood preparedness guidance',
      generatedByAi: false,
    },
  },
  severe_weather: {
    uz: {
      headline: 'Bunday vaziyatda (noqulay ob-havo va kuchli shamolda)',
      steps: [
        'Deraza va eshiklarni mahkam yoping, balkon va hovlidagi yengil narsalarni ichkariga oling.',
        'Daraxtlar, reklama taxtalari va elektr simlari ostida turmang va mashina qoldirmang.',
        'Momaqaldiroq paytida ochiq maydondan yopiq binoga kiring.',
      ],
      avoid: ['Eski devor va daraxt tagida turmang', 'Shamol paytida tomga yoki baland joyga chiqmang'],
      emergencyNumber: '112',
      sourceNote: 'O‘zgidromet va FVV xavfsizlik tavsiyalari',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать при непогоде и сильном ветре',
      steps: [
        'Плотно закройте окна и двери, уберите с балконов лёгкие предметы.',
        'Не стойте и не паркуйтесь под деревьями, рекламными щитами и ЛЭП.',
        'При грозе перейдите с открытой местности в здание.',
      ],
      avoid: ['Не стойте рядом со старыми стенами и деревьями', 'Не выходите на крыши'],
      emergencyNumber: '112',
      sourceNote: 'На основе рекомендаций Узгидромет и МЧС',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do in severe weather',
      steps: [
        'Secure windows, doors, and loose outdoor objects immediately.',
        'Stay away from trees, billboards, and overhead power lines.',
        'Seek indoor shelter during thunderstorms or high gusts.',
      ],
      avoid: ['Do not shelter under trees or unstable structures'],
      emergencyNumber: '112',
      sourceNote: 'Based on weather preparedness guidance',
      generatedByAi: false,
    },
  },
  road_closure: {
    uz: {
      headline: 'Bunday vaziyatda (yo‘l yopilishi yoki avariya holatida)',
      steps: [
        'Aylanma yo‘ldan foydalaning va vaqtinchalik yo‘l belgilariga amal qiling.',
        'Avariya bo‘lgan bo‘lsa, avtomobilni chetga oling, avariya chiroqlarini yoqing va ogohlantiruvchi belgi qo‘ying.',
        'Jabrlanganlar bo‘lsa, darhol 103 (tez yordam) va 102 (militsiya/YHXX) ga qo‘ng‘iroq qiling.',
      ],
      avoid: ['To‘siq va cheklangan hududlarga kirmang', 'Jabrlanganlarni zarurat bo‘lmasa qimirlatmang'],
      emergencyNumber: '102',
      sourceNote: 'YHXX va FVV yo‘l xavfsizligi qoidalari',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать при перекрытии дороги или ДТП',
      steps: [
        'Используйте объездной маршрут и соблюдайте временные знаки.',
        'При ДТП включите аварийную сигнализацию и установите знак аварийной остановки.',
        'Если есть пострадавшие, сразу звоните 103 и 102.',
      ],
      avoid: ['Не въезжайте на перекрытые участки', 'Не перемещайте пострадавших без крайней необходимости'],
      emergencyNumber: '102',
      sourceNote: 'На основе правил дорожной безопасности',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do for road closures or accidents',
      steps: [
        'Take marked detour routes and obey temporary traffic controls.',
        'Turn on hazard lights and set a warning triangle if stopped.',
        'If anyone is injured, call 103 (ambulance) and 102 (police) immediately.',
      ],
      avoid: ['Do not bypass roadblocks', 'Do not move injured persons unless in immediate danger'],
      emergencyNumber: '102',
      sourceNote: 'Based on road safety guidance',
      generatedByAi: false,
    },
  },
  other: {
    uz: {
      headline: 'Bunday vaziyatda (favqulodda holatda)',
      steps: [
        'Xotirjamlikni saqlang, vaziyatni baholang va xavfsiz masofaga chiqing.',
        'Darhol 112 yagona favqulodda xizmatiga qo‘ng‘iroq qilib, aniq manzilingizni ayting.',
        'Rasmiy idoralar ko‘rsatmalarini kuting va mish-mishlarga ishonmang.',
      ],
      avoid: ['Xavfli hududga yaqinlashmang', 'Tekshirilmagan xabarlarni tarqatmang'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone xavfsizlik yo‘riqnomasi',
      generatedByAi: false,
    },
    ru: {
      headline: 'Что делать в чрезвычайной ситуации',
      steps: [
        'Сохраняйте спокойствие, оцените обстановку и отойдите на безопасное расстояние.',
        'Позвоните по единому номеру 112 и назовите точный адрес.',
        'Следуйте указаниям официальных служб.',
      ],
      avoid: ['Не приближайтесь к опасной зоне', 'Не распространяйте непроверенную информацию'],
      emergencyNumber: '112',
      sourceNote: 'Инструкция безопасности SafeZone',
      generatedByAi: false,
    },
    en: {
      headline: 'What to do in an emergency',
      steps: [
        'Stay calm, assess the situation, and move to a safe distance.',
        'Call 112 and clearly share your exact location.',
        'Follow official emergency instructions only.',
      ],
      avoid: ['Do not approach the hazard zone', 'Do not spread unverified rumors'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone safety guidance',
      generatedByAi: false,
    },
  },
};

app.post('/api/ai/safety-advice', async (req, res) => {
  const body = req.body ?? {};
  const category = VALID_CATEGORIES.has(body.category) ? String(body.category) : 'other';
  const language: 'uz' | 'ru' | 'en' = ['uz', 'ru', 'en'].includes(body.language) ? body.language : 'uz';
  const regionLabel = typeof body.regionLabel === 'string' ? body.regionLabel.trim().slice(0, 120) : 'Uzbekistan';

  const cacheKey = `${category}|${language}`;
  const cached = adviceCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    res.json(cached.data);
    return;
  }

  const fallback = FALLBACK_ADVICE[category]?.[language] || FALLBACK_ADVICE.other[language];
  const ai = getGeminiClient();
  if (!ai) {
    res.json(fallback);
    return;
  }

  const langLabel =
    language === 'uz' ? 'Uzbek (Latin script)' : language === 'ru' ? 'Russian' : 'English';
  const earthquakeExtra =
    category === 'earthquake'
      ? ' For earthquake, clearly advise dropping down, taking cover under a sturdy table or crouching beside an interior load-bearing wall corner away from windows/glass, protecting head/neck, and avoiding elevators.'
      : '';

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: `You are SafeZone AI providing life-saving emergency guidance in ${langLabel}.
Keep it ultra-clear, calm, accurate, and compliant with international IFRC / Ready.gov / Uzbekistan FVV rules.${earthquakeExtra}
Respond ONLY as a valid JSON object:
{
  "headline": "Short title starting with 'Bunday vaziyatda...' (for uz), 'Что делать...' (ru), or 'What to do...' (en)",
  "steps": ["3 to 4 crisp actionable sentences"],
  "avoid": ["2 to 3 short things NOT to do"],
  "emergencyNumber": "112" (or "101" for fire, "102" for road_closure)
}`,
        input: `Emergency category: ${category}. Region context: ${regionLabel}. Provide clear immediate safety advice in ${langLabel}.`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      6000,
    );

    const parsed = extractJsonObject(interaction.output_text || '');
    if (
      parsed &&
      typeof parsed.headline === 'string' &&
      Array.isArray(parsed.steps) &&
      parsed.steps.length >= 2
    ) {
      const responseData: SafetyAdviceResponse = {
        headline: parsed.headline.trim().slice(0, 140),
        steps: parsed.steps.slice(0, 5).map((s) => String(s).trim().slice(0, 260)).filter(Boolean),
        avoid: Array.isArray(parsed.avoid)
          ? parsed.avoid.slice(0, 4).map((s) => String(s).trim().slice(0, 160)).filter(Boolean)
          : fallback.avoid,
        emergencyNumber:
          typeof parsed.emergencyNumber === 'string' && /^\d{3}$/.test(parsed.emergencyNumber.trim())
            ? parsed.emergencyNumber.trim()
            : fallback.emergencyNumber,
        sourceNote:
          language === 'uz'
            ? 'SafeZone AI · FVV / IFRC tavsiyalari asosida'
            : language === 'ru'
            ? 'SafeZone AI · На основе рекомендаций МЧС / IFRC'
            : 'SafeZone AI · Based on IFRC / Ready.gov guidance',
        generatedByAi: true,
      };
      adviceCache.set(cacheKey, {
        data: responseData,
        expiresAt: Date.now() + ADVICE_CACHE_TTL_MS,
      });
      res.json(responseData);
      return;
    }
  } catch (err) {
    console.warn('Safety advice AI fallback used:', err instanceof Error ? err.message : err);
  }

  res.json(fallback);
});

interface ChatContextItem {
  title?: string;
  category?: string;
  region?: string;
  riskLevel?: string;
  verificationStatus?: string;
  sourceOrg?: string;
  isDemo?: boolean;
  name?: string;
  type?: string;
  address?: string;
  phone?: string;
}

app.post('/api/ai/chat', async (req, res) => {
  const clientIp =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.socket.remoteAddress) || 'unknown';

  if (!checkRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }

  const body = req.body ?? {};
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1200) : '';
  const language = ['uz', 'ru', 'en'].includes(body.language) ? body.language : 'uz';
  const region = typeof body.region === 'string' ? body.region.trim().slice(0, 160) : 'Uzbekistan';
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const alerts: ChatContextItem[] = Array.isArray(body.alerts) ? body.alerts.slice(0, 12) : [];
  const locations: ChatContextItem[] = Array.isArray(body.locations) ? body.locations.slice(0, 12) : [];

  if (!message) {
    res.status(400).json({ error: 'Message is required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'SafeZone AI is currently unavailable because GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const langLabel =
    language === 'uz' ? 'Uzbek (Latin script)' : language === 'ru' ? 'Russian' : 'English';

  const alertsBlock =
    alerts.length > 0
      ? alerts
          .map(
            (a) =>
              `- [${a.isDemo ? 'DEMO' : (a.verificationStatus || 'unverified').toUpperCase()}] ${a.title} | Category: ${a.category} | Region: ${a.region} | Risk: ${a.riskLevel} | Source: ${a.sourceOrg}`,
          )
          .join('\n')
      : '- No alerts currently available in the platform feed for this selection.';

  const locationsBlock =
    locations.length > 0
      ? locations
          .map(
            (l) =>
              `- [${l.isDemo ? 'DEMO' : (l.verificationStatus || 'unverified').toUpperCase()}] ${l.name} (${l.type}) | Region: ${l.region} | Address: ${l.address}${l.phone ? ` | Phone: ${l.phone}` : ''}`,
          )
          .join('\n')
      : '- No verified shelter records currently loaded for this selection.';

  const conversationBlock = history
    .filter((h: unknown) => h && typeof h === 'object' && 'role' in h && 'text' in h)
    .map((h: { role: string; text: string }) => `${h.role === 'user' ? 'User' : 'SafeZone AI'}: ${String(h.text).slice(0, 600)}`)
    .join('\n');

  // Attach live weather & seismic facts for the user's region (free, zero quota issues)
  const regionKey = Object.keys(REGION_FALLBACK_COORDS).find((k) =>
    region.toLowerCase().includes(k.replace('_', ' ')),
  ) || 'tashkent';
  const rCoords = REGION_FALLBACK_COORDS[regionKey];
  const liveSnap = await fetchLiveSignals(rCoords.lat, rCoords.lng, region, region, region, language).catch(() => null);
  const liveBlock =
    liveSnap && liveSnap.items.length > 0
      ? liveSnap.items.map((i) => `- [LIVE ${i.sourceName}] ${i.title}: ${i.description}`).join('\n')
      : '- No live hazard notices loaded right now.';

  const systemInstruction = `You are SafeZone AI, the public safety information assistant for the SafeZone platform.

CRITICAL SAFETY & TRUTHFULNESS RULES:
1. Respond strictly in ${langLabel}.
2. Keep language calm, clear, practical, and easy to follow under stress.
3. ALWAYS clearly distinguish between:
   - "Live monitoring data" (Open-Meteo weather, USGS seismic, OpenStreetMap listed below)
   - "Educational guidance" (general preparedness advice, e.g., earthquake Drop/Cover/Hold On or crouching by an interior load-bearing wall corner away from windows, fire evacuation basics, first aid)
   - "Platform DEMO records" (never claim DEMO entries are live official emergency alerts).
4. NEVER invent emergency alerts, shelter addresses, phone numbers, road closures, or restricted zones.
5. NEVER claim to replace professional emergency services. For immediate danger in Uzbekistan, remind the user to call:
   - 112 (Unified Emergency Service)
   - 101 (Fire Service)
   - 102 (Police)
   - 103 (Ambulance)
6. Do not use markdown code blocks or raw JSON in your reply. Keep answers concise and structured with short numbered steps where helpful.`;

  const promptInput = `User's Selected Location: ${region}

Live Public Monitoring Facts:
${liveBlock}

Current Platform Alert Records:
${alertsBlock}

Current Platform Safe Location Records:
${locationsBlock}

${conversationBlock ? `Recent Conversation:\n${conversationBlock}\n` : ''}User Question: ${message}`;

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      }),
      12000,
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response received from SafeZone AI.' });
      return;
    }

    res.json({
      reply: text,
      sources: liveSnap?.sources || [],
      model: 'gemini-3.5-flash-lite',
      generatedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error('SafeZone AI error:', error);
    const errMsg = error instanceof Error ? error.message : 'SafeZone AI request failed.';
    if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
      res.status(502).json({ error: 'Gemini API key invalid or missing permissions in Settings > Secrets.' });
      return;
    }
    res.status(502).json({ error: 'Unable to reach SafeZone AI right now. If in immediate danger, call 112.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeZone server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SafeZone server:', err);
  process.exit(1);
});
