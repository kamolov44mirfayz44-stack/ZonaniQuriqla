import React, { useMemo } from 'react';
import { PhoneCall, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';

export function ContactsPage() {
  const { lang, contacts } = useApp();
  const t = getT(lang);

  const activeContacts = useMemo(
    () => contacts.filter((c) => c.countryCode === 'UZ').sort((a, b) => a.priority - b.priority),
    [contacts],
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.contactsPage.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {lang === 'uz'
            ? "O‘zbekiston Respublikasining tezkor favqulodda xizmat raqamlari."
            : lang === 'ru'
            ? 'Номера экстренных служб Республики Узбекистан.'
            : 'Official emergency service numbers for Uzbekistan.'}
        </p>
      </div>

      {/* Prominent Immediate Danger Notice */}
      <div className="p-5 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <p className="text-sm font-medium text-red-900 dark:text-red-200 leading-relaxed">
            {t.contactsPage.warningBox}
          </p>
        </div>
        <a
          href="tel:112"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-red-600 text-white font-mono font-bold text-sm hover:bg-red-700 transition-colors shrink-0"
        >
          <PhoneCall className="w-4 h-4" />
          112
        </a>
      </div>

      {/* Uzbekistan label */}
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {lang === 'uz' ? 'O‘zbekiston (UZ)' : lang === 'ru' ? 'Узбекистан (UZ)' : 'Uzbekistan (UZ)'}
      </div>

      {/* Emergency Numbers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeContacts.map((c) => {
          const label = lang === 'uz' ? c.labelUz : lang === 'ru' ? c.labelRu : c.labelEn;
          const desc =
            lang === 'uz' ? c.descriptionUz : lang === 'ru' ? c.descriptionRu : c.descriptionEn;
          return (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <p className="text-4xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {c.number}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{label}</h2>
                {desc && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {desc}
                  </p>
                )}
              </div>
              <a
                href={`tel:${c.number}`}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors shrink-0"
              >
                <PhoneCall className="w-4 h-4" />
                {t.contactsPage.callNow}
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}
