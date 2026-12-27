import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Shield, PhoneCall, Loader2, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { getT } from '../lib/i18n';
import { REGIONS } from '../data/seedData';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ url: string; title?: string }>;
}

export function SafeZoneAI() {
  const { aiOpen, setAiOpen, lang, selectedRegion, alerts, locations, onboardingProfile } = useApp();
  const t = getT(lang);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const queryText = (textOverride ?? input).trim();
    if (!queryText || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: queryText }];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const baseRegion =
        selectedRegion === 'all'
          ? 'Uzbekistan (all regions)'
          : REGIONS.find((r) => r.id === selectedRegion)?.nameEn || selectedRegion;
      const regionLabel =
        onboardingProfile && selectedRegion === onboardingProfile.region
          ? `${baseRegion}, ${onboardingProfile.district}, ${onboardingProfile.mahalla}`
          : baseRegion;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: queryText,
          language: lang,
          region: regionLabel,
          history: nextMessages.slice(-6),
          alerts: alerts.map((a) => ({
            title: a.title,
            category: a.category,
            region: a.region,
            riskLevel: a.riskLevel,
            verificationStatus: a.verificationStatus,
            sourceOrg: a.sourceOrg,
            isDemo: a.isDemo,
          })),
          locations: locations.map((l) => ({
            name: l.name,
            type: l.type,
            region: l.region,
            address: l.address,
            phone: l.phone,
            verificationStatus: l.verificationStatus,
            isDemo: l.isDemo,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'SafeZone AI is temporarily unavailable.');
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach SafeZone AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {aiOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAiOpen(false)}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-white dark:bg-[#0A1120] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-sky-500/20 text-white dark:text-sky-400 flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.ai.title}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.ai.subtitle}</p>
                </div>
              </div>
              <button
                onClick={() => setAiOpen(false)}
                aria-label="Close SafeZone AI"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Emergency Disclaimer */}
            <div className="px-5 py-2.5 bg-red-50 dark:bg-red-950/30 border-b border-red-200/70 dark:border-red-900/50 flex items-center justify-between gap-2 text-xs text-red-800 dark:text-red-300">
              <span>{t.ai.disclaimer}</span>
              <a
                href="tel:112"
                className="inline-flex items-center gap-1 font-mono font-bold underline shrink-0"
              >
                <PhoneCall className="w-3 h-3" />
                112
              </a>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.length === 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {t.ai.placeholder}
                  </p>
                  <div className="space-y-2">
                    {t.ai.prompts.map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => sendMessage(prompt)}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div>{msg.text}</div>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px]">
                        {msg.sources.slice(0, 4).map((src, sIdx) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline max-w-full truncate"
                          >
                            <span className="truncate">{src.title || `Manba ${sIdx + 1}`}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.common.loading}</span>
                </div>
              )}

              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.ai.placeholder}
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
