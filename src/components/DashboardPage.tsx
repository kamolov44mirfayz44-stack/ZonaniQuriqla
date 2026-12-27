import React, { useState, useEffect } from 'react';
import {
  User,
  Bookmark,
  FileWarning,
  Bell,
  Trash2,
  MapPin,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import {
  updateOwnProfile,
  removeSavedLocation,
  saveNotificationPrefs,
} from '../lib/firestoreService';
import type { AlertCategory, Language } from '../types';

type Tab = 'profile' | 'saved' | 'reports' | 'notifications';

const ALL_CATEGORIES: AlertCategory[] = [
  'earthquake',
  'fire',
  'flood',
  'severe_weather',
  'road_closure',
  'other',
];

export function DashboardPage() {
  const {
    lang,
    setLang,
    user,
    profile,
    handleSignIn,
    refreshProfile,
    savedLocations,
    myReports,
    notifPrefs,
    refreshUserCollections,
    focusOnMap,
    navigate,
    onboardingProfile,
    setOnboardingOpen,
  } = useApp();
  const t = getT(lang);

  const [tab, setTab] = useState<Tab>('profile');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [region, setRegion] = useState(profile?.region || 'tashkent');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [prefLang, setPrefLang] = useState<Language>(profile?.language || lang);

  const [browserEnabled, setBrowserEnabled] = useState(notifPrefs?.browserEnabled || false);
  const [highRiskOnly, setHighRiskOnly] = useState(notifPrefs?.highRiskOnly || false);
  const [subRegions, setSubRegions] = useState<string[]>(notifPrefs?.regions || ['tashkent']);
  const [subCats, setSubCats] = useState<AlertCategory[]>(notifPrefs?.categories || ALL_CATEGORIES);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setRegion(profile.region);
      setPhone(profile.phone || '');
      setPrefLang(profile.language);
    }
  }, [profile]);

  useEffect(() => {
    if (notifPrefs) {
      setBrowserEnabled(notifPrefs.browserEnabled);
      setHighRiskOnly(notifPrefs.highRiskOnly);
      setSubRegions(notifPrefs.regions);
      setSubCats(notifPrefs.categories);
    }
  }, [notifPrefs]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <Lock className="w-10 h-10 text-sky-600 dark:text-sky-400 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.dashboard.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.dashboard.signInPrompt}</p>
        <button
          onClick={handleSignIn}
          className="px-6 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
        >
          {t.nav.signIn}
        </button>
      </div>
    );
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(user.uid, {
        displayName: displayName || user.displayName || 'SafeZone User',
        region,
        language: prefLang,
        phone,
      });
      setLang(prefLang);
      await refreshProfile();
      showToast(t.dashboard.savedSuccess);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let enabled = browserEnabled;
      if (enabled && 'Notification' in window && Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        enabled = perm === 'granted';
        setBrowserEnabled(enabled);
      }
      await saveNotificationPrefs({
        uid: user.uid,
        browserEnabled: enabled,
        highRiskOnly,
        regions: subRegions,
        categories: subCats,
      });
      await refreshUserCollections();
      showToast(t.dashboard.savedSuccess);
    } finally {
      setSaving(false);
    }
  };

  const toggleArr = <T,>(arr: T[], item: T, setter: (next: T[]) => void) => {
    setter(arr.includes(item) ? arr.filter((i) => i !== item) : [...arr, item]);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.dashboard.title}
          </h1>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
            {profile?.email || user.email} · Role: {profile?.role || 'user'}
          </p>
        </div>
        {toast && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'profile' as Tab, label: t.dashboard.profileTab, icon: User },
          { id: 'saved' as Tab, label: t.dashboard.savedTab, icon: Bookmark },
          { id: 'reports' as Tab, label: t.dashboard.reportsTab, icon: FileWarning },
          { id: 'notifications' as Tab, label: t.dashboard.notificationsTab, icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-2xl space-y-5"
        >
          {onboardingProfile && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {onboardingProfile.photoDataOrUrl ? (
                    <img
                      src={onboardingProfile.photoDataOrUrl}
                      alt={onboardingProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {onboardingProfile.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {onboardingProfile.district} · {onboardingProfile.mahalla}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {lang === 'uz' ? 'Rasm / mahalla' : lang === 'ru' ? 'Фото / махалля' : 'Photo / Mahalla'}
              </button>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.dashboard.displayName}</label>
            <input
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.dashboard.defaultRegion}</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Language</label>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as Language)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="uz">O‘zbekcha</option>
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.dashboard.phone}</label>
            <input
              type="tel"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60"
          >
            {t.dashboard.saveProfile}
          </button>
        </form>
      )}

      {/* Saved Locations Tab */}
      {tab === 'saved' && (
        <div className="space-y-4">
          {savedLocations.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <Bookmark className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.dashboard.noSaved}</p>
              <button
                onClick={() => navigate('locations')}
                className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                {t.nav.locations} →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedLocations.map((loc) => (
                <div
                  key={loc.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {loc.label}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                      {loc.region} · {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => focusOnMap(loc.lat, loc.lng, loc.label)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <MapPin className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        await removeSavedLocation(loc.id);
                        await refreshUserCollections();
                      }}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* My Reports Tab */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {myReports.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <FileWarning className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.dashboard.noReports}</p>
              <button
                onClick={() => navigate('report')}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold"
              >
                {t.hero.reportHazard}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
              {myReports.map((rep) => (
                <div key={rep.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {t.categories[rep.category]} · {rep.locationName}
                    </span>
                    <span
                      className={`font-semibold ${
                        rep.status === 'verified'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : rep.status === 'rejected'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {t.status[rep.status]}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{rep.description}</p>
                  {rep.moderationNotes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span className="font-semibold">{t.dashboard.moderationNotes}: </span>
                      {rep.moderationNotes}
                    </p>
                  )}
                  <p className="text-xs font-mono text-slate-500">
                    {new Date(rep.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Notification Preferences Tab */}
      {tab === 'notifications' && (
        <form
          onSubmit={handleSaveNotifs}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-3xl space-y-6"
        >
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={browserEnabled}
                onChange={(e) => setBrowserEnabled(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span className="font-medium">{t.alertsPage.browserNotifyEnable}</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={highRiskOnly}
                onChange={(e) => setHighRiskOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span className="font-medium">{t.dashboard.highRiskOnly}</span>
            </label>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.dashboard.subscribedRegions}
            </p>
            <div className="flex flex-wrap gap-2">
              {REGIONS.map((r) => {
                const active = subRegions.includes(r.id);
                return (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => toggleArr(subRegions, r.id, setSubRegions)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 dark:bg-sky-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.dashboard.subscribedCategories}
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((c) => {
                const active = subCats.includes(c);
                return (
                  <button
                    type="button"
                    key={c}
                    onClick={() => toggleArr(subCats, c, setSubCats)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 dark:bg-sky-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.categories[c]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60"
          >
            {t.common.save}
          </button>
        </form>
      )}
    </div>
  );
}
