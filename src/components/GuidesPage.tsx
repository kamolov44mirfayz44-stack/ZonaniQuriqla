import React, { useState, useMemo } from 'react';
import { BookOpen, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { GUIDE_IMAGES } from '../data/seedData';
import type { GuideCategory } from '../types';

const CATS: ('all' | GuideCategory)[] = [
  'all',
  'earthquake',
  'fire',
  'flood',
  'severe_weather',
  'road_emergency',
  'first_aid',
  'preparedness',
];

export function GuidesPage() {
  const { lang, guides } = useApp();
  const t = getT(lang);
  const [cat, setCat] = useState<'all' | GuideCategory>('all');

  const filtered = useMemo(
    () => (cat === 'all' ? guides : guides.filter((g) => g.category === cat)),
    [guides, cat],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.guidesPage.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          {t.guidesPage.subtitle}
        </p>
        <p className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-3">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          {t.guidesPage.educationalNote}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              cat === c
                ? 'bg-slate-900 dark:bg-sky-500 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.guideCategories[c]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filtered.map((guide) => {
          const title = lang === 'uz' ? guide.titleUz : lang === 'ru' ? guide.titleRu : guide.titleEn;
          const summary = lang === 'uz' ? guide.summaryUz : lang === 'ru' ? guide.summaryRu : guide.summaryEn;
          const steps = lang === 'uz' ? guide.stepsUz : lang === 'ru' ? guide.stepsRu : guide.stepsEn;
          const img = guide.imageKey ? GUIDE_IMAGES[guide.imageKey] : undefined;

          return (
            <article
              key={guide.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              {img ? (
                <div className="aspect-[16/9] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={img}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="px-6 pt-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>{t.guideCategories[guide.category]}</span>
                </div>
              )}
              <div className="p-6 flex-1 space-y-4">
                <div>
                  {img && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {t.guideCategories[guide.category]}
                    </p>
                  )}
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                    {t.guidesPage.steps}
                  </p>
                  <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal pl-5">
                    {steps.map((s, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {s}
                      </li>
                    ))}
                  </ol>
                </div>

                {guide.sourceOrg && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {t.guidesPage.source}: {guide.sourceOrg}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
