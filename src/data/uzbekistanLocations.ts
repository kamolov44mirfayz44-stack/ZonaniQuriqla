export interface RegionDistricts {
  regionId: string;
  districts: string[];
  sampleMahallas: string[];
}

export const UZ_DISTRICTS_BY_REGION: Record<string, { districts: string[]; sampleMahallas: string[] }> = {
  tashkent: {
    districts: [
      'Bektemir tumani',
      'Chilonzor tumani',
      'Mirobod tumani',
      'Mirzo Ulug‘bek tumani',
      'Olmazor tumani',
      'Sergeli tumani',
      'Shayxontohur tumani',
      'Uchtepa tumani',
      'Yakkasaroy tumani',
      'Yangihayot tumani',
      'Yashnobod tumani',
      'Yunusobod tumani',
    ],
    sampleMahallas: ['Do‘stlik MFY', 'Mustaqillik MFY', 'Navro‘z MFY', 'Yangiobod MFY', 'Qoraqamish MFY'],
  },
  tashkent_region: {
    districts: [
      'Nurafshon shahri',
      'Angren shahri',
      'Bekobod shahri',
      'Chirchiq shahri',
      'Olmaliq shahri',
      'Ohangaron shahri',
      'Yangiyo‘l shahri',
      'Bekobod tumani',
      'Bo‘ka tumani',
      'Bo‘stonliq tumani',
      'Chinoz tumani',
      'Qibray tumani',
      'Parkent tumani',
      'Piskent tumani',
      'O‘rta Chirchiq tumani',
      'Quyi Chirchiq tumani',
      'Toshkent tumani',
      'Yangiyo‘l tumani',
      'Yuqori Chirchiq tumani',
      'Zangiota tumani',
      'Oqqo‘rg‘on tumani',
    ],
    sampleMahallas: ['Bunyodkor MFY', 'G‘azalkent MFY', 'Bahor MFY', 'Uchtepa MFY'],
  },
  andijan: {
    districts: [
      'Andijon shahri',
      'Xonobod shahri',
      'Andijon tumani',
      'Asaka tumani',
      'Baliqchi tumani',
      'Bo‘ston tumani',
      'Buloqboshi tumani',
      'Izboskan tumani',
      'Jalaquduq tumani',
      'Marhamat tumani',
      'Oltinko‘l tumani',
      'Paxtaobod tumani',
      'Qo‘rg‘ontepa tumani',
      'Shahrixon tumani',
      'Ulug‘nor tumani',
      'Xo‘jaobod tumani',
    ],
    sampleMahallas: ['Bobur MFY', 'Chorbog‘ MFY', 'Istiqlol MFY', 'Oqoltin MFY'],
  },
  bukhara: {
    districts: [
      'Buxoro shahri',
      'Kogon shahri',
      'Buxoro tumani',
      'G‘ijduvon tumani',
      'Jondor tumani',
      'Kogon tumani',
      'Olot tumani',
      'Peshku tumani',
      'Qorako‘l tumani',
      'Qorovulbozor tumani',
      'Romitan tumani',
      'Shofirkon tumani',
      'Vobkent tumani',
    ],
    sampleMahallas: ['Ark MFY', 'Labihovuz MFY', 'Bog‘ikalon MFY', 'Zarqishloq MFY'],
  },
  fergana: {
    districts: [
      'Farg‘ona shahri',
      'Marg‘ilon shahri',
      'Qo‘qon shahri',
      'Quvasoy shahri',
      'Bag‘dod tumani',
      'Beshariq tumani',
      'Buvayda tumani',
      'Dang‘ara tumani',
      'Farg‘ona tumani',
      'Furqat tumani',
      'Oltiariq tumani',
      'Qo‘shtepa tumani',
      'Quva tumani',
      'Rishton tumani',
      'So‘x tumani',
      'Toshloq tumani',
      'Uchko‘prik tumani',
      'O‘zbekiston tumani',
      'Yozyovon tumani',
    ],
    sampleMahallas: ['Al-Farg‘oniy MFY', 'Guliston MFY', 'Chashma MFY', 'Yangi hayot MFY'],
  },
  jizzakh: {
    districts: [
      'Jizzax shahri',
      'Arnasoy tumani',
      'Baxmal tumani',
      'Do‘stlik tumani',
      'Forish tumani',
      'G‘allaorol tumani',
      'Mirzacho‘l tumani',
      'Paxtakor tumani',
      'Sharof Rashidov tumani',
      'Yangiobod tumani',
      'Zafarobod tumani',
      'Zarbdor tumani',
      'Zomin tumani',
    ],
    sampleMahallas: ['Hamid Olimjon MFY', 'Uchtepa MFY', 'Tinchlik MFY', 'Zilol MFY'],
  },
  khorezm: {
    districts: [
      'Urganch shahri',
      'Xiva shahri',
      'Bog‘ot tumani',
      'Gurlan tumani',
      'Hazorasp tumani',
      'Xiva tumani',
      'Xonqa tumani',
      'Qo‘shko‘pir tumani',
      'Shovot tumani',
      'Tuproqqal’a tumani',
      'Urganch tumani',
      'Yangiariq tumani',
      'Yangibozor tumani',
    ],
    sampleMahallas: ['Jaloliddin Manguberdi MFY', 'Ichanqal’a MFY', 'Al-Xorazmiy MFY', 'Navbahor MFY'],
  },
  namangan: {
    districts: [
      'Namangan shahri',
      'Chortoq tumani',
      'Chust tumani',
      'Davlatobod tumani',
      'Kosonsoy tumani',
      'Mingbuloq tumani',
      'Namangan tumani',
      'Norin tumani',
      'Pop tumani',
      'To‘raqo‘rg‘on tumani',
      'Uchqo‘rg‘on tumani',
      'Uychi tumani',
      'Yangi Namangan tumani',
      'Yangiqo‘rg‘on tumani',
    ],
    sampleMahallas: ['Boburshoh MFY', 'G‘irvonsoy MFY', 'Lola MFY', 'Yuksalish MFY'],
  },
  navoiy: {
    districts: [
      'Navoiy shahri',
      'Zarafshon shahri',
      'G‘ozg‘on shahri',
      'Karmana tumani',
      'Konimex tumani',
      'Navbahor tumani',
      'Nurota tumani',
      'Qiziltepa tumani',
      'Tomdi tumani',
      'Uchquduq tumani',
      'Xatirchi tumani',
    ],
    sampleMahallas: ['Alisher Navoiy MFY', 'Farhod MFY', 'Yoshlik MFY', 'Me’mor MFY'],
  },
  qashqadaryo: {
    districts: [
      'Qarshi shahri',
      'Shahrisabz shahri',
      'Chiroqchi tumani',
      'Dehqonobod tumani',
      'G‘uzor tumani',
      'Kasbi tumani',
      'Kitob tumani',
      'Ko‘kdala tumani',
      'Koson tumani',
      'Mirishkor tumani',
      'Muborak tumani',
      'Nishon tumani',
      'Qamashi tumani',
      'Qarshi tumani',
      'Shahrisabz tumani',
      'Yakkabog‘ tumani',
    ],
    sampleMahallas: ['Nasaf MFY', 'Oqsaroy MFY', 'Beshkent MFY', 'Nuriston MFY'],
  },
  nukus: {
    districts: [
      'Nukus shahri',
      'Amudaryo tumani',
      'Beruniy tumani',
      'Bo‘zatov tumani',
      'Chimboy tumani',
      'Ellikqal’a tumani',
      'Kegeyli tumani',
      'Mo‘ynoq tumani',
      'Nukus tumani',
      'Qanliko‘l tumani',
      'Qorao‘zak tumani',
      'Qo‘ng‘irot tumani',
      'Shumanay tumani',
      'Taxiatosh tumani',
      'Taxtako‘pir tumani',
      'To‘rtko‘l tumani',
      'Xo‘jayli tumani',
    ],
    sampleMahallas: ['Berdaq MFY', 'Aydin jol MFY', 'Dostlik MFY', 'Jipek joli MFY'],
  },
  samarkand: {
    districts: [
      'Samarqand shahri',
      'Kattaqo‘rg‘on shahri',
      'Bulung‘ur tumani',
      'Ishtixon tumani',
      'Jomboy tumani',
      'Kattaqo‘rg‘on tumani',
      'Narpay tumani',
      'Nurobod tumani',
      'Oqdaryo tumani',
      'Pastdarg‘om tumani',
      'Paxtachi tumani',
      'Payariq tumani',
      'Qo‘shrabot tumani',
      'Samarqand tumani',
      'Toyloq tumani',
      'Urgut tumani',
    ],
    sampleMahallas: ['Registon MFY', 'Mirzo Ulug‘bek MFY', 'So‘g‘diyona MFY', 'Bog‘ishamol MFY'],
  },
  syrdarya: {
    districts: [
      'Guliston shahri',
      'Shirin shahri',
      'Yangiyer shahri',
      'Boyovut tumani',
      'Guliston tumani',
      'Mirzaobod tumani',
      'Oqoltin tumani',
      'Sardoba tumani',
      'Sayxunobod tumani',
      'Sirdaryo tumani',
      'Xovos tumani',
    ],
    sampleMahallas: ['Taraqqiyot MFY', 'Sayqal MFY', 'Ulug‘bek MFY', 'Navro‘z MFY'],
  },
  surkhandarya: {
    districts: [
      'Termiz shahri',
      'Angor tumani',
      'Bandixon tumani',
      'Boysun tumani',
      'Denov tumani',
      'Jarqo‘rg‘on tumani',
      'Muzrabot tumani',
      'Oltinsoy tumani',
      'Qiziriq tumani',
      'Qumqo‘rg‘on tumani',
      'Sariosiyo tumani',
      'Sherobod tumani',
      'Sho‘rchi tumani',
      'Termiz tumani',
      'Uzun tumani',
    ],
    sampleMahallas: ['Al-Hakim at-Termiziy MFY', 'Amudaryo MFY', 'Pattakesar MFY', 'Shifokorlar MFY'],
  },
};

export function getGoogleEarthUrl(lat: number, lng: number, distanceMeters = 3500): string {
  return `https://earth.google.com/web/@${lat.toFixed(5)},${lng.toFixed(5)},500a,${distanceMeters}d,35y,0h,45t,0r`;
}

export function getGoogleEarthSearchUrl(query: string): string {
  return `https://earth.google.com/web/search/${encodeURIComponent(query)}`;
}

export interface ResolvedLocation {
  lat: number;
  lng: number;
  zoom: number;
  precision: 'mahalla' | 'district' | 'region';
  displayName?: string;
}

const GEOCODE_CACHE_KEY = 'safezone_geocode_cache_v1';

function readGeocodeCache(): Record<string, ResolvedLocation> {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ResolvedLocation>) : {};
  } catch {
    return {};
  }
}

function writeGeocodeCache(cache: Record<string, ResolvedLocation>): void {
  try {
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

function cleanUzPlaceName(name: string): string {
  return name
    .replace(/\b(MFY|MSG|tumani|shahri|viloyati|район|город|область)\b/gi, '')
    .replace(/[‘’`]/g, "'")
    .trim();
}

async function queryNominatim(query: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=uz&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    if (!Array.isArray(data) || data.length === 0) return null;
    const lat = Number(data[0].lat);
    const lng = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, displayName: String(data[0].display_name || '') };
  } catch {
    return null;
  }
}

export async function resolveUserLocationCoords(
  regionId: string,
  regionNameEn: string,
  district: string,
  mahalla: string,
): Promise<ResolvedLocation | null> {
  const cacheKey = `${regionId}|${district.trim().toLowerCase()}|${mahalla.trim().toLowerCase()}`;
  const cache = readGeocodeCache();
  if (cache[cacheKey]) {
    return cache[cacheKey];
  }

  const cleanMahalla = cleanUzPlaceName(mahalla);
  const cleanDistrict = cleanUzPlaceName(district);
  const cleanRegion = cleanUzPlaceName(regionNameEn);

  // 1) Try exact mahalla + district + region
  if (cleanMahalla.length >= 2) {
    const hit = await queryNominatim(`${cleanMahalla}, ${cleanDistrict}, ${cleanRegion}, Uzbekistan`);
    if (hit) {
      const result: ResolvedLocation = {
        lat: hit.lat,
        lng: hit.lng,
        zoom: 14,
        precision: 'mahalla',
        displayName: hit.displayName,
      };
      cache[cacheKey] = result;
      writeGeocodeCache(cache);
      return result;
    }
  }

  // 2) Fallback to district + region
  if (cleanDistrict.length >= 2) {
    const hit = await queryNominatim(`${cleanDistrict}, ${cleanRegion}, Uzbekistan`);
    if (hit) {
      const result: ResolvedLocation = {
        lat: hit.lat,
        lng: hit.lng,
        zoom: 12,
        precision: 'district',
        displayName: hit.displayName,
      };
      cache[cacheKey] = result;
      writeGeocodeCache(cache);
      return result;
    }
  }

  return null;
}

