import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomePage } from './components/HomePage';
import { SafetyMap } from './components/SafetyMap';
import { AlertsPage } from './components/AlertsPage';
import { LocationsPage } from './components/LocationsPage';
import { GuidesPage } from './components/GuidesPage';
import { ContactsPage } from './components/ContactsPage';
import { ReportPage } from './components/ReportPage';
import { DashboardPage } from './components/DashboardPage';
import { AdminPage } from './components/AdminPage';
import { SafeZoneAI } from './components/SafeZoneAI';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { getT } from './lib/i18n';

function PageRouter() {
  const { route, lang } = useApp();
  const t = getT(lang);

  switch (route) {
    case 'map':
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.map.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.map.subtitle}</p>
          </div>
          <SafetyMap />
        </div>
      );
    case 'alerts':
      return <AlertsPage />;
    case 'locations':
      return <LocationsPage />;
    case 'guides':
      return <GuidesPage />;
    case 'contacts':
      return <ContactsPage />;
    case 'report':
      return <ReportPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'admin':
      return <AdminPage />;
    case 'home':
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Layout>
          <PageRouter />
        </Layout>
        <SafeZoneAI />
        <ProfileOnboarding />
      </AppProvider>
    </ErrorBoundary>
  );
}
