import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  MapPin,
  ExternalLink,
  Calendar,
  Building2,
  ShieldCheck,
  PhoneCall,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import { LocalSafetyFeed } from './LocalSafetyFeed';
import type { AlertCategory, RiskLevel } from '../types';

interface CategoryAdvice {
  headline: string;
  steps: string[];
  avoid: string[];
  emergencyNumber: string;
  sourceNote: string;
  generatedByAi?: boolean;
}

const INSTANT_ADVICE: Record<AlertCategory, Record<'uz' | 'ru' | 'en', CategoryAdvice>> = {
  earthquake: {
    uz: {
      headline: 'Bunday vaziyatda (zilzila paytida)',
      steps: [
        'Tinchlikni saqlang va darhol yerga cho‘kib, mustahkam stol ostiga yoki deraza, oyna va og‘ir shkaflardan uzoqdagi ichki asosiy devor cheti (burchagi)ga yashirining.',
        'Boshingiz va bo‘yningizni qo‘llaringiz bilan yopib, silkinish to‘liq to‘xtaguncha joyingizda turing.',
        'Liftdan aslo foydalanmang — silkinish tugagach, zinadan ehtiyotkorlik bilan ochiq maydonga chiqing.',
      ],
      avoid: ['Deraza va oynalar yonida turmang', 'Liftdan foydalanmang'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · FVV / IFRC yo‘riqnomasi asosida',
    },
    ru: {
      headline: 'Что делать при землетрясении',
      steps: [
        'Пригнитесь и укройтесь под прочным столом или у внутреннего несущего угла стены подальше от окон и тяжёлой мебели.',
        'Закройте голову и шею руками и оставайтесь на месте до полной остановки толчков.',
        'Не пользуйтесь лифтом — после окончания толчков спуститесь по лестнице на открытое место.',
      ],
      avoid: ['Не стойте у окон', 'Не пользуйтесь лифтом'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · На основе рекомендаций МЧС / IFRC',
    },
    en: {
      headline: 'What to do during an earthquake',
      steps: [
        'Drop to the floor, take cover under a sturdy table or crouch beside an interior load-bearing wall corner away from windows and glass.',
        'Cover your head and neck with your arms until shaking completely stops.',
        'Never use elevators — take the stairs to an open area after shaking ends.',
      ],
      avoid: ['Stay away from windows', 'Never use elevators'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Based on IFRC / Ready.gov guidance',
    },
  },
  fire: {
    uz: {
      headline: 'Bunday vaziyatda (yong‘in paytida)',
      steps: [
        'Tutun ko‘p bo‘lsa, egilib yoki emaklab yuring — toza havo pastda bo‘ladi.',
        'Darhol 101 yoki 112 ga qo‘ng‘iroq qilib, aniq manzilingizni ayting.',
        'Liftdan foydalanmang — zinapoya orqali chiqing va eshiklarni yopib keting.',
      ],
      avoid: ['Liftdan foydalanmang', 'Yopiq xonaga qaytib kirmang'],
      emergencyNumber: '101',
      sourceNote: 'SafeZone AI · FVV yong‘in xavfsizligi qoidalari',
    },
    ru: {
      headline: 'Что делать при пожаре',
      steps: [
        'При задымлении передвигайтесь пригнувшись или ползком — внизу больше чистого воздуха.',
        'Немедленно позвоните 101 или 112 и назовите точный адрес.',
        'Не пользуйтесь лифтом — выходите по лестнице и закрывайте двери за собой.',
      ],
      avoid: ['Не пользуйтесь лифтом', 'Не возвращайтесь внутрь'],
      emergencyNumber: '101',
      sourceNote: 'SafeZone AI · Правила пожарной безопасности МЧС',
    },
    en: {
      headline: 'What to do during a fire',
      steps: [
        'Stay low below smoke while heading to the nearest exit.',
        'Call 101 or 112 immediately and give your exact address.',
        'Use stairs only and close doors behind you to slow the fire.',
      ],
      avoid: ['Do not use elevators', 'Never re-enter a burning building'],
      emergencyNumber: '101',
      sourceNote: 'SafeZone AI · Fire safety guidance',
    },
  },
  flood: {
    uz: {
      headline: 'Bunday vaziyatda (sel va toshqin paytida)',
      steps: [
        'Darhol balandroq joyga yoki binoning yuqori qavatiga chiqing.',
        'Imkon bo‘lsa gaz, elektr va suvni o‘chiring; hujjatlarni oling.',
        'Tez oqayotgan suvdan piyoda ham, mashinada ham kesib o‘tmang.',
      ],
      avoid: ['Suv bosgan yo‘ldan o‘tmang', 'Soy bo‘yida qolmang'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · FVV sel xavfsizligi yo‘riqnomasi',
    },
    ru: {
      headline: 'Что делать при селе и наводнении',
      steps: [
        'Немедленно поднимитесь на возвышенность или верхний этаж.',
        'Если безопасно, отключите газ, свет и воду, возьмите документы.',
        'Не переходите и не переезжайте потоки воды.',
      ],
      avoid: ['Не пересекайте затопленные дороги', 'Держитесь подальше от русел рек'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Рекомендации МЧС',
    },
    en: {
      headline: 'What to do during a flood',
      steps: [
        'Move immediately to higher ground or upper floors.',
        'Turn off utilities if safe and carry essential documents.',
        'Never walk or drive through moving floodwater.',
      ],
      avoid: ['Do not cross flooded roads'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Flood safety guidance',
    },
  },
  severe_weather: {
    uz: {
      headline: 'Bunday vaziyatda (noqulay ob-havo va kuchli shamolda)',
      steps: [
        'Deraza va eshiklarni mahkam yoping, tashqaridagi yengil narsalarni ichkariga oling.',
        'Daraxtlar, reklama taxtalari va elektr simlari ostida turmang.',
        'Momaqaldiroq paytida yopiq binoda qoling.',
      ],
      avoid: ['Daraxt va eski devor tagida turmang'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · O‘zgidromet / FVV tavsiyalari',
    },
    ru: {
      headline: 'Что делать при сильном ветре и непогоде',
      steps: [
        'Закройте окна и двери, уберите с балконов лёгкие предметы.',
        'Отойдите от деревьев, щитов и линий электропередач.',
        'Во время грозы оставайтесь в помещении.',
      ],
      avoid: ['Не стойте под деревьями и старыми стенами'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Рекомендации Узгидромет / МЧС',
    },
    en: {
      headline: 'What to do in severe weather',
      steps: [
        'Secure windows, doors, and loose outdoor items.',
        'Stay away from trees, billboards, and power lines.',
        'Move indoors during thunderstorms or high winds.',
      ],
      avoid: ['Do not shelter under trees'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Weather safety guidance',
    },
  },
  road_closure: {
    uz: {
      headline: 'Bunday vaziyatda (yo‘l yopilishi yoki avariyada)',
      steps: [
        'Aylanma yo‘ldan foydalaning va vaqtinchalik belgilarga amal qiling.',
        'Avariya bo‘lsa, avariya chiroqlarini yoqing va ogohlantiruvchi belgi qo‘ying.',
        'Jabrlanganlar bo‘lsa, darhol 103 va 102 ga qo‘ng‘iroq qiling.',
      ],
      avoid: ['To‘siqlarni kesib o‘tmang'],
      emergencyNumber: '102',
      sourceNote: 'SafeZone AI · Yo‘l xavfsizligi qoidalari',
    },
    ru: {
      headline: 'Что делать при перекрытии дороги или ДТП',
      steps: [
        'Пользуйтесь объездным маршрутом и соблюдайте временные знаки.',
        'При ДТП включите аварийку и выставьте знак аварийной остановки.',
        'Если есть пострадавшие, звоните 103 и 102.',
      ],
      avoid: ['Не объезжайте ограждения опасных зон'],
      emergencyNumber: '102',
      sourceNote: 'SafeZone AI · Правила дорожной безопасности',
    },
    en: {
      headline: 'What to do for road closures or accidents',
      steps: [
        'Use marked detours and follow temporary road signs.',
        'Turn on hazard lights and set a warning triangle if stopped.',
        'Call 103 and 102 immediately if anyone is injured.',
      ],
      avoid: ['Do not bypass roadblocks'],
      emergencyNumber: '102',
      sourceNote: 'SafeZone AI · Road safety guidance',
    },
  },
  other: {
    uz: {
      headline: 'Bunday vaziyatda (favqulodda holatda)',
      steps: [
        'Xotirjamlikni saqlang va xavfsiz masofaga chiqing.',
        '112 raqamiga qo‘ng‘iroq qilib, aniq manzilingizni ayting.',
        'Rasmiy idoralar ko‘rsatmalariga amal qiling.',
      ],
      avoid: ['Xavfli joyga yaqinlashmang'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Xavfsizlik yo‘riqnomasi',
    },
    ru: {
      headline: 'Что делать в чрезвычайной ситуации',
      steps: [
        'Сохраняйте спокойствие и отойдите на безопасное расстояние.',
        'Позвоните 112 и сообщите точный адрес.',
        'Следуйте указаниям официальных служб.',
      ],
      avoid: ['Не приближайтесь к опасной зоне'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Инструкция безопасности',
    },
    en: {
      headline: 'What to do in an emergency',
      steps: [
        'Stay calm and move to a safe distance.',
        'Call 112 and clearly share your location.',
        'Follow official emergency guidance.',
      ],
      avoid: ['Do not approach the hazard zone'],
      emergencyNumber: '112',
      sourceNote: 'SafeZone AI · Safety guidance',
    },
  },
};

const RISK_STYLE: Record<RiskLevel, string> = {
  high: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  safe: 'text-emerald-600 dark:text-emerald-400',
  unknown: 'text-slate-500 dark:text-slate-400',
};

const CATEGORIES: ('all' | AlertCategory)[] = [
  'all',
  'earthquake',
  'fire',
  'flood',
  'severe_weather',
  'road_closure',
  'other',
];

export function AlertsPage() {
  const {
    lang,
    alerts,
    selectedRegion,
    setSelectedRegion,
    focusOnMap,
    navigate,
    loadingData,
    onboardingProfile,
    setAiOpen,
  } = useApp();
  const t = getT(lang);

  const [category, setCategory] = useState<'all' | AlertCategory>('all');
  const [showDemo, setShowDemo] = useState(() => !onboardingProfile);
  const [aiAdvice, setAiAdvice] = useState<CategoryAdvice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);

  // Immediately show verified guidance & refine via SafeZone AI whenever a category is picked
  useEffect(() => {
    if (category === 'all') {
      setAiAdvice(null);
      return;
    }
    const instant = INSTANT_ADVICE[category][lang];
    setAiAdvice(instant);
    let cancelled = false;
    setAdviceLoading(true);

    const regionLabel =
      selectedRegion !== 'all'
        ? REGIONS.find((r) => r.id === selectedRegion)?.nameEn || selectedRegion
        : 'Uzbekistan';

    fetch('/api/ai/safety-advice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, language: lang, regionLabel }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CategoryAdvice | null) => {
        if (!cancelled && data && Array.isArray(data.steps) && data.steps.length > 0) {
          setAiAdvice(data);
        }
      })
      .catch(() => {
        // Keep instant verified guidance displayed
      })
      .finally(() => {
        if (!cancelled) setAdviceLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, lang, selectedRegion]);
  const [notifState, setNotifState] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const requestBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      setNotifState('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifState(perm);
    if (perm === 'granted') {
      new Notification('SafeZone', {
        body: t.alertsPage.browserNotifyEnabled,
      });
    }
  };

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (!showDemo && a.isDemo) return false;
      if (selectedRegion !== 'all' && a.region !== selectedRegion) return false;
      if (category !== 'all' && a.category !== category) return false;
      // Do not display expired alerts as active
      if (a.expiresAt && new Date(a.expiresAt).getTime() < Date.now()) return false;
      return true;
    });
  }, [alerts, showDemo, selectedRegion, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.alertsPage.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.alertsPage.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={requestBrowserNotifications}
            disabled={notifState === 'unsupported' || notifState === 'denied'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            {notifState === 'granted' ? (
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-500" />
            )}
            {notifState === 'granted'
              ? t.alertsPage.browserNotifyEnabled
              : notifState === 'denied'
              ? t.alertsPage.browserNotifyDenied
              : notifState === 'unsupported'
              ? t.alertsPage.browserNotifyUnsupported
              : t.alertsPage.browserNotifyEnable}
          </button>
          <button
            onClick={() => navigate('dashboard')}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
          >
            {t.alertsPage.subscribeBtn}
          </button>
        </div>
      </div>

      {/* Live local Google Search feed for user's mahalla / district / region */}
      {onboardingProfile && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5">
          <LocalSafetyFeed />
        </section>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-slate-900 dark:bg-sky-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t.categories[cat]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">{t.map.allRegions}</option>
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showDemo}
              onChange={(e) => setShowDemo(e.target.checked)}
              className="rounded border-slate-300"
            />
            {t.alertsPage.demoFilter}
          </label>
        </div>
      </div>

      {/* Instant AI "Bunday vaziyatda..." guidance panel for selected category */}
      {category !== 'all' && aiAdvice && (
        <section className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/25 p-5 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {aiAdvice.headline}
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {aiAdvice.sourceNote}
                  {adviceLoading ? ' · ...' : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`tel:${aiAdvice.emergencyNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-mono font-bold hover:bg-red-700 transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                {aiAdvice.emergencyNumber}
              </a>
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <MessageSquare className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                SafeZone AI
              </button>
            </div>
          </div>

          <ol className="space-y-1.5 text-sm text-slate-800 dark:text-slate-100 list-decimal pl-5 leading-relaxed">
            {aiAdvice.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>

          {aiAdvice.avoid.length > 0 && (
            <div className="pt-2.5 border-t border-sky-200/70 dark:border-sky-800/50 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-red-700 dark:text-red-300 font-medium">
              {aiAdvice.avoid.map((item, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {item}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Alerts List */}
      {loadingData ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.alertsPage.empty}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((alert) => (
            <article
              key={alert.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className={`inline-flex items-center gap-1 font-semibold ${RISK_STYLE[alert.riskLevel]}`}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {t.risk[alert.riskLevel]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.categories[alert.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {alert.isDemo ? 'DEMO' : t.verification[alert.verificationStatus]}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{alert.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {alert.description}
                  </p>
                </div>

                <button
                  onClick={() => focusOnMap(alert.lat, alert.lng, alert.title)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t.locationsPage.viewOnMap}
                </button>
              </div>

              {alert.recommendedActions.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                    {t.alertsPage.recommendedActions}
                  </p>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                    {alert.recommendedActions.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  {t.alertsPage.source}: {alert.sourceOrg}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {alert.locationName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {t.alertsPage.published}: {new Date(alert.createdAt).toLocaleDateString()}
                </span>
                {alert.sourceUrl && (
                  <a
                    href={alert.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Official link
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
