import React, { useState, useRef, useEffect } from 'react';
import {
  Shield,
  Menu,
  X,
  Sun,
  Moon,
  PhoneCall,
  User,
  LogOut,
  MessageSquare,
  Globe,
  FileWarning,
  LayoutDashboard,
  ShieldCheck,
  AlertTriangle,
  MapPin,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';
import type { Language, PageRoute } from '../types';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    route,
    navigate,
    lang,
    setLang,
    theme,
    toggleTheme,
    user,
    profile,
    isStaff,
    handleSignIn,
    handleSignOut,
    setAiOpen,
    lastUpdatedAt,
    usingDemoFallback,
    meta,
    onboardingProfile,
    setOnboardingOpen,
  } = useApp();
  const t = getT(lang);

  const userPhoto = onboardingProfile?.photoDataOrUrl || user?.photoURL || '';
  const userAreaLabel = onboardingProfile
    ? [
        REGIONS.find((r) => r.id === onboardingProfile.region)?.[
          lang === 'uz' ? 'nameUz' : lang === 'ru' ? 'nameRu' : 'nameEn'
        ] || onboardingProfile.region,
        onboardingProfile.district,
        onboardingProfile.mahalla,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navItems: { id: PageRoute; label: string }[] = [
    { id: 'map', label: t.nav.map },
    { id: 'alerts', label: t.nav.alerts },
    { id: 'locations', label: t.nav.locations },
    { id: 'guides', label: t.nav.guides },
    { id: 'contacts', label: t.nav.contacts },
  ];

  const announcement =
    lang === 'uz'
      ? meta?.announcementUz
      : lang === 'ru'
      ? meta?.announcementRu
      : meta?.announcementEn;

  const formattedUpdated = new Date(lastUpdatedAt).toLocaleString(
    lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-US',
    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
  );

  const go = (target: PageRoute) => {
    navigate(target);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#070D19] dark:text-slate-100 transition-colors duration-200">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0A1120]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <button
            onClick={() => go('home')}
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
          >
            <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <span>SafeZone</span>
          </button>

          {/* Zone 2: 5 clean single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navItems.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-slate-950 dark:text-white font-semibold'
                      : 'hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-[21px] h-0.5 bg-slate-900 dark:bg-sky-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button / account dropdown */}
          <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  {userPhoto ? (
                    <img
                      src={userPhoto}
                      alt={onboardingProfile?.displayName || profile?.displayName || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-white/30"
                    />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                  <span className="max-w-[120px] truncate">
                    {onboardingProfile?.displayName || profile?.displayName || user.displayName || t.nav.dashboard}
                  </span>
                </button>
                <AnimatePresence>
                  {accountMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50"
                    >
                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setOnboardingOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <MapPin className="w-4 h-4 text-sky-500" />
                        {lang === 'uz' ? 'Profil va mahalla' : lang === 'ru' ? 'Профиль и адрес' : 'Profile & Area'}
                      </button>
                      <button
                        onClick={() => go('dashboard')}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <LayoutDashboard className="w-4 h-4 text-slate-500" />
                        {t.nav.dashboard}
                      </button>
                      <button
                        onClick={() => go('report')}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <FileWarning className="w-4 h-4 text-amber-500" />
                        {t.nav.report}
                      </button>
                      {isStaff && (
                        <button
                          onClick={() => go('admin')}
                          className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-500" />
                          {t.nav.admin}
                        </button>
                      )}
                      <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          handleSignOut();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 text-red-600 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <LogOut className="w-4 h-4" />
                        {t.nav.signOut}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {onboardingProfile ? (
                  <button
                    onClick={() => setOnboardingOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    {userPhoto ? (
                      <img
                        src={userPhoto}
                        alt={onboardingProfile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                    <span className="max-w-[110px] truncate">{onboardingProfile.displayName}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleSignIn}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    {t.nav.signIn}
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky Workspace Utility & Transparency Strip */}
      <div className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-100/70 dark:bg-[#0B1222]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {usingDemoFallback ? 'DEMO' : (meta?.dataMode || 'DEMO').toUpperCase()}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {t.banner.lastUpdated}: {formattedUpdated}
            </span>
            {userAreaLabel && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <button
                  onClick={() => setOnboardingOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{userAreaLabel}</span>
                </button>
              </>
            )}
            {announcement && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-700 dark:text-slate-200 font-medium">{announcement}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => go('report')}
              className="font-medium text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap"
            >
              {t.nav.report}
            </button>
            <button
              onClick={() => go('dashboard')}
              className="font-medium text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap"
            >
              {t.nav.dashboard}
            </button>
            {isStaff && (
              <button
                onClick={() => go('admin')}
                className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                {t.nav.admin}
              </button>
            )}
            <a
              href="tel:112"
              className="inline-flex items-center gap-1 font-mono font-semibold text-red-700 dark:text-red-400 hover:underline whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              112
            </a>
            <div className="flex items-center gap-1 border-l border-slate-300 dark:border-slate-700 pl-3">
              <Globe className="w-3.5 h-3.5 text-slate-500 mr-0.5" />
              {(['uz', 'ru', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`px-1.5 py-0.5 rounded text-xs uppercase transition-colors ${
                    lang === code
                      ? 'bg-slate-900 dark:bg-sky-500 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden overflow-hidden bg-white dark:bg-[#0A1120] border-b border-slate-200 dark:border-slate-800"
          >
            <div className="px-4 py-3 flex flex-col gap-1">
              {[
                { id: 'home' as PageRoute, label: t.nav.home },
                ...navItems,
                { id: 'report' as PageRoute, label: t.nav.report },
                { id: 'dashboard' as PageRoute, label: t.nav.dashboard },
                ...(isStaff ? [{ id: 'admin' as PageRoute, label: t.nav.admin }] : []),
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors ${
                    route === item.id
                      ? 'bg-slate-900 dark:bg-sky-500/20 text-white dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Authoritative Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1120] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-8 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="inline-flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white mb-2">
                <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <span>SafeZone</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xs">{t.footer.tagline}</p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-slate-400">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors"
                >
                  {item.label}
                </button>
              ))}
              <button onClick={() => go('report')} className="hover:text-slate-950 dark:hover:text-white">
                {t.nav.report}
              </button>
              <button onClick={() => go('dashboard')} className="hover:text-slate-950 dark:hover:text-white">
                {t.nav.dashboard}
              </button>
            </div>

            <div className="text-sm">
              <p className="font-semibold text-slate-900 dark:text-white mb-2">
                {t.sections.emergencyShortcuts} (UZ)
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums text-red-700 dark:text-red-400 font-semibold">
                <a href="tel:112" className="hover:underline">112</a>
                <a href="tel:101" className="hover:underline">101</a>
                <a href="tel:102" className="hover:underline">102</a>
                <a href="tel:103" className="hover:underline">103</a>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <p>{t.footer.disclaimer}</p>
            <p className="whitespace-nowrap">© {new Date().getFullYear()} SafeZone. {t.footer.rights}</p>
          </div>
        </div>
      </footer>

      {/* Floating SafeZone AI Assistant Button */}
      <button
        onClick={() => setAiOpen(true)}
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-slate-900 dark:bg-sky-500 text-white shadow-xl hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        <MessageSquare className="w-4 h-4" />
        <span>SafeZone AI</span>
      </button>
    </div>
  );
}
