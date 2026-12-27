import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser, testConnection } from '../lib/firebase';
import {
  ensureUserProfile,
  fetchPublicData,
  fetchSavedLocations,
  fetchMyReports,
  fetchNotificationPrefs,
  updateOwnProfile,
} from '../lib/firestoreService';
import {
  DEFAULT_CONTACTS,
  DEFAULT_GUIDES,
  DEMO_ALERTS,
  DEMO_LOCATIONS,
  DEMO_ROUTES,
} from '../data/seedData';
import type {
  EmergencyAlert,
  EmergencyContact,
  EvacuationRoute,
  HazardReport,
  Language,
  NotificationPreference,
  OnboardingProfile,
  PageRoute,
  PlatformMeta,
  SafeLocation,
  SafetyGuide,
  SavedLocation,
  ThemeMode,
  UserProfile,
} from '../types';

interface AppContextValue {
  route: PageRoute;
  navigate: (next: PageRoute) => void;
  lang: Language;
  setLang: (next: Language) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  selectedRegion: string;
  setSelectedRegion: (regionId: string) => void;
  focusedCoords: { lat: number; lng: number; label?: string } | null;
  focusOnMap: (lat: number, lng: number, label?: string) => void;
  clearFocusedCoords: () => void;
  aiOpen: boolean;
  setAiOpen: (open: boolean) => void;
  onboardingProfile: OnboardingProfile | null;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  saveOnboardingProfile: (next: Omit<OnboardingProfile, 'completedAt'>) => Promise<void>;

  // Auth
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isStaff: boolean;
  isAdmin: boolean;
  handleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Data
  loadingData: boolean;
  dataError: string | null;
  usingDemoFallback: boolean;
  lastUpdatedAt: string;
  alerts: EmergencyAlert[];
  locations: SafeLocation[];
  routes: EvacuationRoute[];
  contacts: EmergencyContact[];
  guides: SafetyGuide[];
  meta: PlatformMeta | null;
  savedLocations: SavedLocation[];
  myReports: HazardReport[];
  notifPrefs: NotificationPreference | null;
  refreshAllData: () => Promise<void>;
  refreshUserCollections: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function resolveInitialRoute(): PageRoute {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/admin') return 'admin';
  if (path === '/map') return 'map';
  if (path === '/alerts') return 'alerts';
  if (path === '/locations') return 'locations';
  if (path === '/guides') return 'guides';
  if (path === '/contacts') return 'contacts';
  if (path === '/report') return 'report';
  if (path === '/dashboard') return 'dashboard';
  return 'home';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<PageRoute>(resolveInitialRoute);
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('safezone_lang');
    return saved === 'uz' || saved === 'ru' || saved === 'en' ? saved : 'uz';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('safezone_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });
  const [onboardingProfile, setOnboardingProfile] = useState<OnboardingProfile | null>(() => {
    try {
      const raw = localStorage.getItem('safezone_onboarding_profile');
      return raw ? (JSON.parse(raw) as OnboardingProfile) : null;
    } catch {
      return null;
    }
  });
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('safezone_onboarding_profile');
    } catch {
      return true;
    }
  });

  const [selectedRegion, setSelectedRegion] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('safezone_onboarding_profile');
      if (raw) {
        const parsed = JSON.parse(raw) as OnboardingProfile;
        if (parsed.region) return parsed.region;
      }
    } catch {
      // ignore
    }
    return 'all';
  });
  const [focusedCoords, setFocusedCoords] = useState<{ lat: number; lng: number; label?: string } | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [usingDemoFallback, setUsingDemoFallback] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>(new Date().toISOString());

  const [alerts, setAlerts] = useState<EmergencyAlert[]>(DEMO_ALERTS);
  const [locations, setLocations] = useState<SafeLocation[]>(DEMO_LOCATIONS);
  const [routes, setRoutes] = useState<EvacuationRoute[]>(DEMO_ROUTES);
  const [contacts, setContacts] = useState<EmergencyContact[]>(DEFAULT_CONTACTS);
  const [guides, setGuides] = useState<SafetyGuide[]>(DEFAULT_GUIDES);
  const [meta, setMeta] = useState<PlatformMeta | null>(null);

  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [myReports, setMyReports] = useState<HazardReport[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreference | null>(null);

  const isStaff = useMemo(
    () =>
      profile?.role === 'admin' ||
      profile?.role === 'moderator' ||
      profile?.role === 'authority',
    [profile],
  );
  const isAdmin = useMemo(() => profile?.role === 'admin', [profile]);

  // Sync Tailwind dark class & document lang
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('safezone_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('safezone_lang', lang);
  }, [lang]);

  // Startup Firestore probe
  useEffect(() => {
    testConnection();
  }, []);

  // Browser back/forward routing
  useEffect(() => {
    const onPop = () => setRoute(resolveInitialRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    const nextPath = next === 'home' ? '/' : `/${next}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const focusOnMap = useCallback(
    (lat: number, lng: number, label?: string) => {
      setFocusedCoords({ lat, lng, label });
      navigate('map');
    },
    [navigate],
  );

  const clearFocusedCoords = useCallback(() => setFocusedCoords(null), []);

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          const p = await ensureUserProfile(fbUser.uid, fbUser.email, fbUser.displayName);
          setProfile(p);
        } catch (err) {
          console.error('Failed to sync profile:', err);
          setProfile({
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
            region: 'tashkent',
            language: lang,
            role: 'user',
            suspended: false,
            email: fbUser.email || '',
          });
        }
      } else {
        setProfile(null);
        setSavedLocations([]);
        setMyReports([]);
        setNotifPrefs(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [lang]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const p = await ensureUserProfile(
      auth.currentUser.uid,
      auth.currentUser.email,
      auth.currentUser.displayName,
    );
    setProfile(p);
  }, []);

  const refreshAllData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const data = await fetchPublicData(isStaff);
      const hasFirestoreData =
        data.alerts.length > 0 || data.locations.length > 0 || data.routes.length > 0;
      setUsingDemoFallback(!hasFirestoreData);
      setAlerts(data.alerts.length > 0 ? data.alerts : DEMO_ALERTS);
      setLocations(data.locations.length > 0 ? data.locations : DEMO_LOCATIONS);
      setRoutes(data.routes.length > 0 ? data.routes : DEMO_ROUTES);
      setContacts(data.contacts.length > 0 ? data.contacts : DEFAULT_CONTACTS);
      setGuides(data.guides.length > 0 ? data.guides : DEFAULT_GUIDES);
      setMeta(data.meta);
      setLastUpdatedAt(new Date().toISOString());
    } catch (err) {
      console.error('Public data fetch error (falling back to local DEMO dataset):', err);
      setUsingDemoFallback(true);
      setAlerts(DEMO_ALERTS);
      setLocations(DEMO_LOCATIONS);
      setRoutes(DEMO_ROUTES);
      setContacts(DEFAULT_CONTACTS);
      setGuides(DEFAULT_GUIDES);
      setDataError('Could not refresh live Firestore records. Displaying clearly marked DEMO records.');
    } finally {
      setLoadingData(false);
    }
  }, [isStaff]);

  const refreshUserCollections = useCallback(async () => {
    if (!user) return;
    try {
      const [saved, reports, prefs] = await Promise.all([
        fetchSavedLocations(user.uid),
        fetchMyReports(user.uid),
        fetchNotificationPrefs(user.uid),
      ]);
      setSavedLocations(saved);
      setMyReports(reports);
      setNotifPrefs(prefs);
    } catch (err) {
      console.error('User collection fetch failed:', err);
    }
  }, [user]);

  useEffect(() => {
    if (authReady) {
      refreshAllData();
    }
  }, [authReady, isStaff, refreshAllData]);

  useEffect(() => {
    if (authReady && user) {
      refreshUserCollections();
    }
  }, [authReady, user, refreshUserCollections]);

  const saveOnboardingProfile = useCallback(
    async (next: Omit<OnboardingProfile, 'completedAt'>) => {
      const full: OnboardingProfile = {
        ...next,
        displayName: next.displayName.trim().slice(0, 100),
        district: next.district.trim().slice(0, 100),
        mahalla: next.mahalla.trim().slice(0, 120),
        completedAt: new Date().toISOString(),
      };
      setOnboardingProfile(full);
      setSelectedRegion(full.region);
      try {
        localStorage.setItem('safezone_onboarding_profile', JSON.stringify(full));
      } catch {
        // Ignore quota errors on very small storage environments
      }
      if (auth.currentUser) {
        try {
          const remotePhoto = full.photoDataOrUrl.startsWith('http') ? full.photoDataOrUrl : undefined;
          await updateOwnProfile(auth.currentUser.uid, {
            displayName: full.displayName,
            region: full.region,
            district: full.district,
            mahalla: full.mahalla,
            photoUrl: remotePhoto,
            language: lang,
            phone: full.phone,
          });
          await refreshProfile();
        } catch (err) {
          console.warn('Could not sync onboarding profile to Firestore:', err);
        }
      }
      setOnboardingOpen(false);
    },
    [lang, refreshProfile],
  );

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    if (route === 'admin' || route === 'dashboard') {
      navigate('home');
    }
  }, [route, navigate]);

  const value: AppContextValue = {
    route,
    navigate,
    lang,
    setLang,
    theme,
    toggleTheme,
    selectedRegion,
    setSelectedRegion,
    focusedCoords,
    focusOnMap,
    clearFocusedCoords,
    aiOpen,
    setAiOpen,
    onboardingProfile,
    onboardingOpen,
    setOnboardingOpen,
    saveOnboardingProfile,
    authReady,
    user,
    profile,
    isStaff,
    isAdmin,
    handleSignIn,
    handleSignOut,
    refreshProfile,
    loadingData,
    dataError,
    usingDemoFallback,
    lastUpdatedAt,
    alerts,
    locations,
    routes,
    contacts,
    guides,
    meta,
    savedLocations,
    myReports,
    notifPrefs,
    refreshAllData,
    refreshUserCollections,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
