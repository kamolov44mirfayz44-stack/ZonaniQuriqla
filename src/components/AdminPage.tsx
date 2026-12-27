import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ShieldAlert,
  Database,
  Plus,
  Trash2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import {
  seedDemoDatasetToFirestore,
  fetchAllReportsForStaff,
  fetchAllProfilesForStaff,
  fetchAdminLogs,
  moderateReport,
  saveAlert,
  deleteAlertById,
  saveSafeLocation,
  deleteSafeLocationById,
  saveEvacuationRoute,
  deleteRouteById,
  updateUserRoleOrSuspension,
  saveEmergencyContact,
  deleteContactById,
  savePlatformMeta,
} from '../lib/firestoreService';
import type {
  AdminActivityLog,
  AlertCategory,
  HazardReport,
  ReportStatus,
  RiskLevel,
  SafeLocationType,
  UserProfile,
  UserRole,
} from '../types';

type AdminTab = 'overview' | 'alerts' | 'reports' | 'locations' | 'routes' | 'users' | 'content' | 'logs';

export function AdminPage() {
  const {
    lang,
    user,
    isStaff,
    isAdmin,
    handleSignIn,
    alerts,
    locations,
    routes,
    contacts,
    meta,
    refreshAllData,
  } = useApp();
  const t = getT(lang);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [reports, setReports] = useState<HazardReport[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Alert creation form state
  const [alertTitle, setAlertTitle] = useState('');
  const [alertCat, setAlertCat] = useState<AlertCategory>('severe_weather');
  const [alertRegion, setAlertRegion] = useState('tashkent');
  const [alertLocName, setAlertLocName] = useState('');
  const [alertRisk, setAlertRisk] = useState<RiskLevel>('warning');
  const [alertDesc, setAlertDesc] = useState('');
  const [alertSource, setAlertSource] = useState('');
  const [alertSourceUrl, setAlertSourceUrl] = useState('');
  const [alertActions, setAlertActions] = useState('');
  const [alertLat, setAlertLat] = useState(41.2995);
  const [alertLng, setAlertLng] = useState(69.2401);
  const [alertRadius, setAlertRadius] = useState(2000);
  const [alertIsDemo, setAlertIsDemo] = useState(false);

  // Safe location form state
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState<SafeLocationType>('shelter');
  const [locRegion, setLocRegion] = useState('tashkent');
  const [locAddress, setLocAddress] = useState('');
  const [locPhone, setLocPhone] = useState('112');
  const [locServices, setLocServices] = useState('Assembly area, First aid');
  const [locLat, setLocLat] = useState(41.2995);
  const [locLng, setLocLng] = useState(69.2401);
  const [locIsDemo, setLocIsDemo] = useState(false);

  // Evacuation route form state
  const [routeName, setRouteName] = useState('');
  const [routeRegion, setRouteRegion] = useState('tashkent');
  const [routeAuth, setRouteAuth] = useState('');
  const [routePoints, setRoutePoints] = useState('41.320,69.280; 41.305,69.265; 41.292,69.259');

  // Content & meta form
  const [announcementUz, setAnnouncementUz] = useState(meta?.announcementUz || '');
  const [announcementRu, setAnnouncementRu] = useState(meta?.announcementRu || '');
  const [announcementEn, setAnnouncementEn] = useState(meta?.announcementEn || '');
  const [dataMode, setDataMode] = useState<'demo' | 'live'>(meta?.dataMode || 'demo');

  // Emergency contact form
  const [cCountry, setCCountry] = useState('UZ');
  const [cCountryName, setCCountryName] = useState('Uzbekistan');
  const [cNumber, setCNumber] = useState('');
  const [cLabelEn, setCLabelEn] = useState('');

  // Report moderation notes buffer
  const [modNotes, setModNotes] = useState<Record<string, string>>({});

  const loadAdminRecords = useCallback(async () => {
    if (!isStaff) return;
    try {
      const [repData, profData, logData] = await Promise.all([
        fetchAllReportsForStaff(),
        fetchAllProfilesForStaff(),
        fetchAdminLogs(),
      ]);
      setReports(repData);
      setProfiles(profData);
      setLogs(logData);
    } catch (err) {
      console.error('Admin records load failed:', err);
    }
  }, [isStaff]);

  useEffect(() => {
    if (isStaff) {
      loadAdminRecords();
    }
  }, [isStaff, loadAdminRecords]);

  const regionalStats = useMemo(() => {
    return REGIONS.map((r) => ({
      name: r.id === 'tashkent'
        ? 'Tashkent C.'
        : r.id === 'tashkent_region'
        ? 'Tashkent R.'
        : r.id === 'nukus'
        ? 'Nukus'
        : r.nameEn.replace(' Region', '').split(' ')[0].slice(0, 10),
      alerts: alerts.filter((a) => a.region === r.id).length,
      reports: reports.filter((rep) => rep.region === r.id).length,
    }));
  }, [alerts, reports]);

  const reportStatusStats = useMemo(() => {
    const counts: Record<ReportStatus, number> = {
      pending: 0,
      under_review: 0,
      verified: 0,
      rejected: 0,
    };
    reports.forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return [
      { name: 'Pending', value: counts.pending, color: '#D97706' },
      { name: 'Review', value: counts.under_review, color: '#0284C7' },
      { name: 'Verified', value: counts.verified, color: '#16A34A' },
      { name: 'Rejected', value: counts.rejected, color: '#DC2626' },
    ];
  }, [reports]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Lock className="w-10 h-10 text-sky-600 mx-auto" />
        <h1 className="text-2xl font-bold">{t.admin.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.admin.accessDenied}</p>
        <button
          onClick={handleSignIn}
          className="px-6 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold"
        >
          {t.nav.signIn}
        </button>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
        <h1 className="text-2xl font-bold">{t.admin.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.admin.accessDenied}</p>
      </div>
    );
  }

  const notifyOk = (msg: string) => {
    setError(null);
    setMessage(msg);
    setTimeout(() => setMessage(null), 3000);
  };

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refreshAllData();
      await loadAdminRecords();
      notifyOk(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    runAction(async () => {
      await saveAlert({
        title: alertTitle,
        category: alertCat,
        region: alertRegion,
        locationName: alertLocName,
        lat: Number(alertLat),
        lng: Number(alertLng),
        radiusMeters: Number(alertRadius),
        description: alertDesc,
        sourceOrg: alertSource,
        sourceUrl: alertSourceUrl,
        verificationStatus: alertIsDemo ? 'demo' : 'verified',
        riskLevel: alertRisk,
        recommendedActions: alertActions
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10),
        published: true,
        isDemo: alertIsDemo,
      });
      setAlertTitle('');
      setAlertLocName('');
      setAlertDesc('');
      setAlertActions('');
    }, 'Alert saved and published.');
  };

  const handleCreateLocation = (e: React.FormEvent) => {
    e.preventDefault();
    runAction(async () => {
      await saveSafeLocation({
        name: locName,
        type: locType,
        region: locRegion,
        address: locAddress,
        phone: locPhone,
        services: locServices
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        lat: Number(locLat),
        lng: Number(locLng),
        verificationStatus: locIsDemo ? 'demo' : 'verified',
        sourceOrg: locIsDemo ? 'SafeZone Demo Registry' : 'Authorized Admin',
        isDemo: locIsDemo,
      });
      setLocName('');
      setLocAddress('');
    }, 'Safe location added.');
  };

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const waypoints = routePoints
      .split(';')
      .map((pair) => pair.trim().split(',').map(Number))
      .filter((nums) => nums.length === 2 && !Number.isNaN(nums[0]) && !Number.isNaN(nums[1]))
      .map(([lat, lng]) => ({ lat, lng }));
    if (waypoints.length < 2) {
      setError('Enter at least 2 lat,lng pairs separated by semicolons.');
      return;
    }
    runAction(async () => {
      await saveEvacuationRoute({
        name: routeName,
        region: routeRegion,
        authorityName: routeAuth,
        waypoints,
        verificationStatus: 'verified',
        isDemo: false,
      });
      setRouteName('');
      setRouteAuth('');
    }, 'Evacuation route added.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.admin.title}
          </h1>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {user.email} · {isAdmin ? 'Administrator' : 'Moderator / Authority'}
          </p>
        </div>

        {isAdmin && (
          <button
            disabled={busy}
            onClick={() => runAction(() => seedDemoDatasetToFirestore(), t.admin.seededOk)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            {busy ? t.admin.seeding : t.admin.seedDemoBtn}
          </button>
        )}
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          ['overview', 'alerts', 'reports', 'locations', 'routes', 'users', 'content', 'logs'] as AdminTab[]
        ).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-slate-900 dark:bg-sky-500 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.admin.tabs[key]}
          </button>
        ))}
      </div>

      {/* Overview & Analytics */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: profiles.length },
              { label: 'Pending Reports', value: reports.filter((r) => r.status === 'pending').length },
              { label: 'Verified Alerts', value: alerts.filter((a) => !a.isDemo && a.verificationStatus === 'verified').length },
              { label: 'Active Notices', value: alerts.filter((a) => a.published).length },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h2 className="text-sm font-bold mb-4">Regional Alerts & Reports</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regionalStats}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="alerts" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="reports" fill="#D97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h2 className="text-sm font-bold mb-4">Reports by Status</h2>
              <div className="h-64 w-full flex items-center justify-center">
                {reports.length === 0 ? (
                  <p className="text-xs text-slate-500">No submitted reports yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={reportStatusStats} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80}>
                        {reportStatusStats.map((s) => (
                          <Cell key={s.name} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alerts Management */}
      {tab === 'alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateAlert}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Create / Publish Alert
            </h2>
            <input
              type="text"
              required
              placeholder="Alert title"
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <select value={alertCat} onChange={(e) => setAlertCat(e.target.value as AlertCategory)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {(['earthquake', 'fire', 'flood', 'severe_weather', 'road_closure', 'other'] as AlertCategory[]).map((c) => (
                  <option key={c} value={c}>{t.categories[c]}</option>
                ))}
              </select>
              <select value={alertRisk} onChange={(e) => setAlertRisk(e.target.value as RiskLevel)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="high">RED: High Risk</option>
                <option value="warning">ORANGE: Warning</option>
                <option value="safe">GREEN: Safe</option>
                <option value="unknown">GRAY: Unverified</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={alertRegion} onChange={(e) => setAlertRegion(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>{r.nameEn}</option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Location name"
                value={alertLocName}
                onChange={(e) => setAlertLocName(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="any" value={alertLat} onChange={(e) => setAlertLat(Number(e.target.value))} placeholder="Lat" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="number" step="any" value={alertLng} onChange={(e) => setAlertLng(Number(e.target.value))} placeholder="Lng" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="number" value={alertRadius} onChange={(e) => setAlertRadius(Number(e.target.value))} placeholder="Radius (m)" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <textarea rows={3} required placeholder="Description" value={alertDesc} onChange={(e) => setAlertDesc(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="text" required placeholder="Source organization" value={alertSource} onChange={(e) => setAlertSource(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="url" placeholder="Official source URL (optional)" value={alertSourceUrl} onChange={(e) => setAlertSourceUrl(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <textarea rows={2} placeholder="Recommended actions (one per line)" value={alertActions} onChange={(e) => setAlertActions(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <label className="inline-flex items-center gap-2 text-xs">
              <input type="checkbox" checked={alertIsDemo} onChange={(e) => setAlertIsDemo(e.target.checked)} />
              Mark as DEMO sample
            </label>
            <button disabled={busy} type="submit" className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold">
              {t.common.publish}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {alerts.map((a) => (
              <div key={a.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{a.riskLevel.toUpperCase()} · {a.region} · {a.published ? 'Published' : 'Hidden'} {a.isDemo ? '· DEMO' : ''}</p>
                  <p className="text-sm font-bold truncate">{a.title}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => runAction(() => saveAlert({ ...a, published: !a.published }, a.id), 'Updated alert visibility.')}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={a.published ? t.common.unpublish : t.common.publish}
                  >
                    {a.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => runAction(() => deleteAlertById(a.id), 'Alert deleted.')}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Moderation */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-500">
              No citizen hazard reports submitted yet.
            </div>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {t.categories[r.category]} · {r.region} · {r.locationName}
                  </span>
                  <span className="font-mono uppercase text-amber-600 dark:text-amber-400 font-semibold">
                    {t.status[r.status]}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{r.description}</p>
                <p className="text-xs font-mono text-slate-500">
                  Coords: {r.lat.toFixed(4)}, {r.lng.toFixed(4)} {r.contactInfo ? `· Contact: ${r.contactInfo}` : ''}
                </p>
                <input
                  type="text"
                  placeholder="Moderation notes..."
                  value={modNotes[r.id] ?? r.moderationNotes ?? ''}
                  onChange={(e) => setModNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <div className="flex flex-wrap gap-2">
                  {(['under_review', 'verified', 'rejected'] as ReportStatus[]).map((st) => (
                    <button
                      key={st}
                      disabled={busy}
                      onClick={() => runAction(() => moderateReport(r.id, st, modNotes[r.id] || r.moderationNotes || ''), `Report marked ${st}.`)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        st === 'verified'
                          ? 'bg-emerald-600 text-white'
                          : st === 'rejected'
                          ? 'bg-red-600 text-white'
                          : 'bg-sky-600 text-white'
                      }`}
                    >
                      {t.status[st]}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Safe Locations Management */}
      {tab === 'locations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateLocation} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Add Safe Location</h2>
            <input required type="text" placeholder="Name" value={locName} onChange={(e) => setLocName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <select value={locType} onChange={(e) => setLocType(e.target.value as SafeLocationType)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="shelter">Shelter</option>
                <option value="hospital">Hospital</option>
                <option value="fire_station">Fire Station</option>
                <option value="police_station">Police Station</option>
                <option value="assistance_point">Assistance Point</option>
              </select>
              <select value={locRegion} onChange={(e) => setLocRegion(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>{r.nameEn}</option>
                ))}
              </select>
            </div>
            <input required type="text" placeholder="Address" value={locAddress} onChange={(e) => setLocAddress(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="any" value={locLat} onChange={(e) => setLocLat(Number(e.target.value))} placeholder="Lat" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="number" step="any" value={locLng} onChange={(e) => setLocLng(Number(e.target.value))} placeholder="Lng" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="text" value={locPhone} onChange={(e) => setLocPhone(e.target.value)} placeholder="Phone" className="px-2 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <input type="text" placeholder="Services (comma separated)" value={locServices} onChange={(e) => setLocServices(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <label className="inline-flex items-center gap-2 text-xs">
              <input type="checkbox" checked={locIsDemo} onChange={(e) => setLocIsDemo(e.target.checked)} />
              Mark as DEMO sample
            </label>
            <button disabled={busy} type="submit" className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold">
              {t.common.add}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {locations.map((l) => (
              <div key={l.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{t.locationTypes[l.type]} · {l.region} {l.isDemo ? '· DEMO' : ''}</p>
                  <p className="text-sm font-bold truncate">{l.name}</p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => runAction(() => deleteSafeLocationById(l.id), 'Location deleted.')}
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Evacuation Routes */}
      {tab === 'routes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateRoute} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Add Approved Evacuation Route</h2>
            <input required type="text" placeholder="Route name" value={routeName} onChange={(e) => setRouteName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <select value={routeRegion} onChange={(e) => setRouteRegion(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>{r.nameEn}</option>
              ))}
            </select>
            <input required type="text" placeholder="Approving authority" value={routeAuth} onChange={(e) => setRouteAuth(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <textarea rows={3} placeholder="lat,lng; lat,lng; lat,lng" value={routePoints} onChange={(e) => setRoutePoints(e.target.value)} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <button disabled={busy} type="submit" className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold">
              {t.common.add}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {routes.map((rt) => (
              <div key={rt.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">{rt.region} · {rt.authorityName}</p>
                  <p className="text-sm font-bold">{rt.name}</p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => runAction(() => deleteRouteById(rt.id), 'Route deleted.')}
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User Management */}
      {tab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Region</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                {isAdmin && <th className="py-3 px-4 font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {profiles.map((p) => (
                <tr key={p.uid}>
                  <td className="py-3 px-4 font-medium">{p.displayName} <span className="font-mono text-slate-400">({p.uid.slice(0, 6)})</span></td>
                  <td className="py-3 px-4">{p.region}</td>
                  <td className="py-3 px-4 font-mono">{p.role}</td>
                  <td className="py-3 px-4">{p.suspended ? 'Suspended' : 'Active'}</td>
                  {isAdmin && (
                    <td className="py-3 px-4 flex flex-wrap gap-2">
                      <select
                        value={p.role}
                        onChange={(e) => runAction(() => updateUserRoleOrSuspension(p.uid, e.target.value as UserRole, p.suspended), 'User role updated.')}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                      >
                        <option value="user">user</option>
                        <option value="moderator">moderator</option>
                        <option value="authority">authority</option>
                        <option value="admin">admin</option>
                      </select>
                      <button
                        onClick={() => runAction(() => updateUserRoleOrSuspension(p.uid, p.role, !p.suspended), 'Suspension status updated.')}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs"
                      >
                        {p.suspended ? 'Restore' : 'Suspend'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Content & Contacts Management */}
      {tab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Site Announcement & Data Mode</h2>
            <select value={dataMode} onChange={(e) => setDataMode(e.target.value as 'demo' | 'live')} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="demo">DEMO mode banner</option>
              <option value="live">LIVE verified mode</option>
            </select>
            <input type="text" placeholder="Announcement (UZ)" value={announcementUz} onChange={(e) => setAnnouncementUz(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="text" placeholder="Announcement (RU)" value={announcementRu} onChange={(e) => setAnnouncementRu(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="text" placeholder="Announcement (EN)" value={announcementEn} onChange={(e) => setAnnouncementEn(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            {isAdmin && (
              <button
                onClick={() => runAction(() => savePlatformMeta({ announcementUz, announcementRu, announcementEn, dataMode }), 'Announcement saved.')}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold"
              >
                {t.common.save}
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Emergency Contacts ({contacts.length})</h2>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="Country code (UZ)" value={cCountry} onChange={(e) => setCCountry(e.target.value.toUpperCase())} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="text" placeholder="Country name" value={cCountryName} onChange={(e) => setCCountryName(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="Number (e.g. 104)" value={cNumber} onChange={(e) => setCNumber(e.target.value)} className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="text" placeholder="Service label" value={cLabelEn} onChange={(e) => setCLabelEn(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            {isAdmin && (
              <button
                onClick={() => {
                  if (!cNumber || !cLabelEn) return;
                  runAction(
                    () =>
                      saveEmergencyContact({
                        id: `${cCountry.toLowerCase()}-${cNumber.replace(/\D/g, '')}`,
                        countryCode: cCountry,
                        countryName: cCountryName,
                        number: cNumber,
                        labelUz: cLabelEn,
                        labelRu: cLabelEn,
                        labelEn: cLabelEn,
                        priority: 5,
                      }),
                    'Emergency contact saved.',
                  );
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-xs font-semibold"
              >
                {t.common.add}
              </button>
            )}
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              {contacts.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono">{c.countryCode} · <strong>{c.number}</strong> — {c.labelEn}</span>
                  {isAdmin && (
                    <button onClick={() => runAction(() => deleteContactById(c.id), 'Contact removed.')} className="text-red-500 hover:underline">
                      {t.common.delete}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'logs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {logs.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No activity logs recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">{log.action}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span>{log.summary}</span>
                </div>
                <span className="font-mono text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
