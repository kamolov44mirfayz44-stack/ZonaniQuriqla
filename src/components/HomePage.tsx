import React from 'react';
import {
  ArrowRight,
  AlertTriangle,
  PhoneCall,
  ShieldCheck,
  BookOpen,
  MapPin,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { GUIDE_IMAGES, HERO_IMAGE, REGIONS } from '../data/seedData';
import { SafetyMap } from './SafetyMap';
import { LocalSafetyFeed } from './LocalSafetyFeed';
import type { RiskLevel } from '../types';

const RISK_TEXT_COLOR: Record<RiskLevel, string> = {
  high: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  safe: 'text-emerald-600 dark:text-emerald-400',
  unknown: 'text-slate-500 dark:text-slate-400',
};

export function HomePage() {
  const {
    lang,
    navigate,
    alerts,
    locations,
    routes,
    contacts,
    guides,
    loadingData,
    usingDemoFallback,
    setSelectedRegion,
    selectedRegion,
    focusOnMap,
    onboardingProfile,
    setOnboardingOpen,
  } = useApp();
  const t = getT(lang);

  const localRegionObj = onboardingProfile
    ? REGIONS.find((r) => r.id === onboardingProfile.region)
    : undefined;
  const localRegionLabel = localRegionObj
    ? lang === 'uz'
      ? localRegionObj.nameUz
      : lang === 'ru'
      ? localRegionObj.nameRu
      : localRegionObj.nameEn
    : '';

  const localAlerts =
    onboardingProfile && selectedRegion === onboardingProfile.region
      ? alerts.filter((a) => a.region === onboardingProfile.region)
      : alerts;

  const uzContacts = contacts.filter((c) => c.countryCode === 'UZ').slice(0, 4);
  const highRiskCount = alerts.filter((a) => a.riskLevel === 'high').length;
  const demoCount = alerts.filter((a) => a.isDemo).length;

  return (
    <div className="space-y-16 pb-10">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-sky-700 dark:text-sky-400 mb-3">
              {t.hero.eyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance] mb-5">
              {t.hero.title}
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed mb-8">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-6">
              <button
                onClick={() => navigate('map')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap"
              >
                {t.hero.exploreMap}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('alerts')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {t.hero.viewAlerts}
              </button>
            </div>

            {onboardingProfile && (
              <div className="mb-5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 max-w-lg">
                <div className="flex items-center gap-3 min-w-0">
                  {onboardingProfile.photoDataOrUrl && (
                    <img
                      src={onboardingProfile.photoDataOrUrl}
                      alt={onboardingProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {onboardingProfile.displayName}
                    </p>
                    <p className="text-xs text-sky-700 dark:text-sky-400 truncate">
                      {localRegionLabel} · {onboardingProfile.district} · {onboardingProfile.mahalla}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOnboardingOpen(true)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  {t.common.edit}
                </button>
              </div>
            )}

            {usingDemoFallback && (
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg leading-relaxed">
                {t.banner.demoNotice}
              </p>
            )}
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[280px] lg:min-h-[420px]">
            <img
              src={HERO_IMAGE}
              alt="Modern SafeZone public safety coordination center"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070D19]/85 via-[#070D19]/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
              <div>
                <p className="text-xs text-slate-300 mb-1">{t.slogan}</p>
                <p className="text-base font-semibold">
                  {t.banner.immediateDanger}
                </p>
              </div>
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white font-mono font-bold text-sm hover:bg-red-700 transition-colors shrink-0"
              >
                <PhoneCall className="w-4 h-4" />
                112
              </a>
            </div>
          </div>
        </div>

        {/* Full-Width Data Statistics Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {[
            { label: t.stats.publishedAlerts, value: alerts.length, meta: demoCount > 0 ? `${demoCount} ${t.stats.demoSuffix}` : '' },
            { label: t.stats.highRisk, value: highRiskCount, meta: t.risk.high },
            { label: t.stats.safeLocations, value: locations.length, meta: usingDemoFallback ? t.stats.demoSuffix : t.verification.verified },
            { label: t.stats.evacuationRoutes, value: routes.length, meta: usingDemoFallback ? t.stats.demoSuffix : t.verification.verified },
          ].map((stat, idx) => (
            <div key={idx} className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">{stat.label}</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {loadingData ? '—' : stat.value}
              </p>
              {stat.meta && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{stat.meta}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Map Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.map.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.map.subtitle}</p>
          </div>
          <button
            onClick={() => navigate('map')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            {t.hero.exploreMap}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <SafetyMap compact />
      </section>

      {/* Active Alerts & Emergency Contacts Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.sections.activeAlerts}
            </h2>
            <button
              onClick={() => navigate('alerts')}
              className="text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              {t.sections.viewAllAlerts}
            </button>
          </div>

          {onboardingProfile ? (
            <LocalSafetyFeed />
          ) : loadingData ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
              {(localAlerts.length > 0 ? localAlerts : alerts).slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`inline-flex items-center gap-1 font-semibold ${RISK_TEXT_COLOR[alert.riskLevel]}`}>
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {t.risk[alert.riskLevel]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[alert.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{alert.isDemo ? 'DEMO' : t.verification[alert.verificationStatus]}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {alert.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {alert.description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {alert.locationName} · {alert.sourceOrg}
                    </p>
                  </div>
                  <button
                    onClick={() => focusOnMap(alert.lat, alert.lng, alert.title)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {t.locationsPage.viewOnMap}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Emergency Contact Shortcuts */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.sections.emergencyShortcuts}
            </h2>
            <button
              onClick={() => navigate('contacts')}
              className="text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              {t.sections.viewAllAlerts}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {uzContacts.map((c) => (
              <a
                key={c.id}
                href={`tel:${c.number}`}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-red-500 dark:hover:border-red-500/70 transition-colors flex flex-col justify-between gap-3"
              >
                <span className="text-3xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {c.number}
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'uz' ? c.labelUz : lang === 'ru' ? c.labelRu : c.labelEn}
                </span>
              </a>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              {t.sections.dataNoticeTitle}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.sections.dataNoticeBody}
            </p>
            <button
              onClick={() => navigate('report')}
              className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline pt-1"
            >
              {t.hero.reportHazard} →
            </button>
          </div>
        </div>
      </section>

      {/* Regional Safety Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.sections.regionalOverview}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.sections.regionalNote}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {REGIONS.map((region) => {
            const regionAlerts = alerts.filter((a) => a.region === region.id);
            const hasHigh = regionAlerts.some((a) => a.riskLevel === 'high');
            const hasWarning = regionAlerts.some((a) => a.riskLevel === 'warning');
            const statusLevel: RiskLevel = hasHigh ? 'high' : hasWarning ? 'warning' : 'unknown';

            return (
              <button
                key={region.id}
                onClick={() => {
                  setSelectedRegion(region.id);
                  navigate('map');
                }}
                className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
              >
                <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                  {lang === 'uz' ? region.nameUz : lang === 'ru' ? region.nameRu : region.nameEn}
                </p>
                <p className={`text-xs font-semibold ${RISK_TEXT_COLOR[statusLevel]}`}>
                  {t.risk[statusLevel]}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  {regionAlerts.length} {t.nav.alerts.toLowerCase()}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Safety Guides Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.sections.latestGuides}
          </h2>
          <button
            onClick={() => navigate('guides')}
            className="text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            {t.sections.viewAllAlerts}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {guides.slice(0, 4).map((guide) => {
            const imgSrc = guide.imageKey ? GUIDE_IMAGES[guide.imageKey] : undefined;
            const title =
              lang === 'uz' ? guide.titleUz : lang === 'ru' ? guide.titleRu : guide.titleEn;
            const summary =
              lang === 'uz' ? guide.summaryUz : lang === 'ru' ? guide.summaryRu : guide.summaryEn;
            return (
              <button
                key={guide.id}
                onClick={() => navigate('guides')}
                className="text-left group rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 transition-colors flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <BookOpen className="w-8 h-8 text-slate-400" />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t.guideCategories[guide.category]}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{t.guidesPage.educationalNote}</span>
        </div>
      </section>
    </div>
  );
}
