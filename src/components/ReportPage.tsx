import React, { useState, useMemo } from 'react';
import { CheckCircle2, AlertTriangle, Crosshair, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import { submitHazardReport, sanitizeUrl } from '../lib/firestoreService';
import { SafetyMap } from './SafetyMap';
import type { AlertCategory } from '../types';

export function ReportPage() {
  const { lang, user, handleSignIn, myReports, refreshUserCollections, alerts, onboardingProfile } = useApp();
  const t = getT(lang);

  const initialRegion = onboardingProfile?.region || 'tashkent';
  const initialRegObj = REGIONS.find((r) => r.id === initialRegion);
  const initialLocText = onboardingProfile
    ? `${onboardingProfile.district}, ${onboardingProfile.mahalla}`
    : '';

  const [category, setCategory] = useState<AlertCategory>('other');
  const [region, setRegion] = useState(initialRegion);
  const [locationName, setLocationName] = useState(initialLocText);
  const [description, setDescription] = useState('');
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [photoUrl, setPhotoUrl] = useState('');
  const [contactInfo, setContactInfo] = useState(onboardingProfile?.phone || '');
  const [lat, setLat] = useState(initialRegObj?.lat || 41.2995);
  const [lng, setLng] = useState(initialRegObj?.lng || 69.2401);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  // Simple client-side duplicate detection against recent user reports & active alerts
  const possibleDuplicate = useMemo(() => {
    const recentMine = myReports.some(
      (r) =>
        r.region === region &&
        r.category === category &&
        Date.now() - new Date(r.createdAt).getTime() < 24 * 60 * 60 * 1000,
    );
    const similarAlert = alerts.some(
      (a) => !a.isDemo && a.region === region && a.category === category,
    );
    return recentMine || similarAlert;
  }, [myReports, alerts, region, category]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
      },
      () => {
        setError('Unable to access device location. You can click the map instead.');
      },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessId(null);

    if (!user) {
      await handleSignIn();
      return;
    }

    if (locationName.trim().length < 2) {
      setError('Please enter a valid location name or address.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please provide at least 10 characters describing the hazard.');
      return;
    }
    if (photoUrl.trim() && !sanitizeUrl(photoUrl)) {
      setError('Photo URL must begin with https:// or http://');
      return;
    }

    // Basic anti-spam cooldown (15s between submissions)
    const lastSubmit = Number(sessionStorage.getItem('safezone_last_report_ts') || '0');
    if (Date.now() - lastSubmit < 15_000) {
      setError('Please wait a few seconds before submitting another report.');
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitHazardReport({
        category,
        region,
        locationName,
        description,
        incidentDate,
        photoUrl: photoUrl.trim() || undefined,
        contactInfo: contactInfo.trim() || undefined,
        lat,
        lng,
      });
      sessionStorage.setItem('safezone_last_report_ts', String(Date.now()));
      setSuccessId(id);
      setLocationName('');
      setDescription('');
      setPhotoUrl('');
      setContactInfo('');
      await refreshUserCollections();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.reportPage.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          {t.reportPage.subtitle}
        </p>
      </div>

      {!user && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <p className="text-sm text-slate-700 dark:text-slate-200">
              {t.reportPage.signInRequired}
            </p>
          </div>
          <button
            onClick={handleSignIn}
            className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 shrink-0"
          >
            {t.nav.signIn}
          </button>
        </div>
      )}

      {successId && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3 text-sm text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{t.reportPage.success}</p>
            <p className="text-xs font-mono mt-1">ID: {successId}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {possibleDuplicate && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.reportPage.duplicateWarn}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.category}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AlertCategory)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              {(['earthquake', 'fire', 'flood', 'severe_weather', 'road_closure', 'other'] as AlertCategory[]).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.region}</label>
            <select
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                const reg = REGIONS.find((r) => r.id === e.target.value);
                if (reg) {
                  setLat(reg.lat);
                  setLng(reg.lng);
                }
              }}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.locationName}</label>
            <input
              type="text"
              required
              maxLength={160}
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.incidentDate}</label>
            <input
              type="datetime-local"
              required
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">{t.reportPage.description}</label>
          <textarea
            rows={4}
            required
            minLength={10}
            maxLength={1500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.reportPage.descriptionPlaceholder}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>

        {/* Interactive Map Coordinate Picker */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span>{t.reportPage.lat}: {lat.toFixed(5)}</span>
              <span>{t.reportPage.lng}: {lng.toFixed(5)}</span>
            </div>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {t.reportPage.useMyLocation}
            </button>
          </div>
          <SafetyMap
            pickerMode
            pickerCoords={{ lat, lng }}
            onPickCoords={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.photoUrl}</label>
            <input
              type="url"
              maxLength={500}
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.reportPage.contactInfo}</label>
            <input
              type="text"
              maxLength={120}
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">{t.reportPage.privacyNote}</p>

        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60 transition-colors"
        >
          {submitting ? t.reportPage.submitting : t.reportPage.submit}
        </button>
      </form>
    </div>
  );
}
