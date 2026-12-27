import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Shield,
  Camera,
  MapPin,
  ArrowRight,
  ArrowLeft,
  User,
  PhoneCall,
  Check,
  Globe,
  Sun,
  Moon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { REGIONS } from '../data/seedData';
import { UZ_DISTRICTS_BY_REGION } from '../data/uzbekistanLocations';
import type { Language } from '../types';

const COPY = {
  uz: {
    step1Title: "O'zingizning profilingizni kiriting",
    step1Sub: "Rasm va ismingizni kiriting — so'ngra viloyat, tuman va mahallangizni tanlaysiz.",
    step2Title: 'Yashash hududingizni tanlang',
    step2Sub: 'Tanlangan viloyat, tuman va mahallangiz bo‘yicha ogohlantirishlar, xarita, xavfsiz joylar va Google Earth avtomatik moslashtiriladi.',
    uploadPhoto: 'Rasm yuklash',
    photoUrlPlaceholder: 'Yoki rasm havolasi (https://...)',
    fullName: 'Ism va familiyangiz',
    fullNamePlaceholder: 'Masalan: Alisher Karimov',
    phone: 'Telefon raqami (ixtiyoriy)',
    googleBtn: 'Google orqali to‘ldirish',
    next: 'Davom etish',
    back: 'Orqaga',
    region: 'Viloyat / Hudud',
    district: 'Tuman / Shahar',
    customDistrict: 'Boshqa tuman / shahar nomi',
    mahalla: 'Mahalla (MFY)',
    mahallaPlaceholder: 'Masalan: Navro‘z MFY',
    finish: "SafeZone'ni ochish",
    nameRequired: 'Iltimos, ismingizni kiriting.',
    districtRequired: 'Iltimos, tuman yoki shaharni tanlang.',
    mahallaRequired: 'Iltimos, mahalla nomini kiriting.',
    emergency: 'Shoshilinch holatda darhol 112 ga qo‘ng‘iroq qiling',
    close: 'Bekor qilish',
  },
  ru: {
    step1Title: 'Заполните свой профиль',
    step1Sub: 'Укажите фото и имя, затем выберите область, район и махаллю.',
    step2Title: 'Выберите ваш адрес',
    step2Sub: 'Оповещения, карта, безопасные места и Google Earth автоматически настроятся под выбранный регион и махаллю.',
    uploadPhoto: 'Загрузить фото',
    photoUrlPlaceholder: 'Или ссылка на фото (https://...)',
    fullName: 'Имя и фамилия',
    fullNamePlaceholder: 'Например: Алишер Каримов',
    phone: 'Телефон (необязательно)',
    googleBtn: 'Заполнить через Google',
    next: 'Далее',
    back: 'Назад',
    region: 'Область / Регион',
    district: 'Район / Город',
    customDistrict: 'Другой район / город',
    mahalla: 'Махалля',
    mahallaPlaceholder: 'Например: Навруз МСГ',
    finish: 'Открыть SafeZone',
    nameRequired: 'Пожалуйста, введите ваше имя.',
    districtRequired: 'Выберите район или город.',
    mahallaRequired: 'Введите название махалли.',
    emergency: 'При угрозе немедленно звоните 112',
    close: 'Отмена',
  },
  en: {
    step1Title: 'Enter Your Profile',
    step1Sub: 'Add your photo and name, then choose your region, district, and mahalla.',
    step2Title: 'Select Your Location',
    step2Sub: 'Alerts, safe locations, the safety map, and Google Earth will automatically adapt to your selected area.',
    uploadPhoto: 'Upload Photo',
    photoUrlPlaceholder: 'Or photo URL (https://...)',
    fullName: 'Full Name',
    fullNamePlaceholder: 'e.g., Alisher Karimov',
    phone: 'Phone (optional)',
    googleBtn: 'Fill with Google',
    next: 'Continue',
    back: 'Back',
    region: 'Region (Viloyat)',
    district: 'District / City',
    customDistrict: 'Enter custom district / city',
    mahalla: 'Mahalla / Neighborhood',
    mahallaPlaceholder: 'e.g., Navroz MFY',
    finish: 'Open SafeZone',
    nameRequired: 'Please enter your name.',
    districtRequired: 'Please select or enter a district.',
    mahallaRequired: 'Please enter your mahalla name.',
    emergency: 'In immediate danger, call 112',
    close: 'Cancel',
  },
} as const;

export function ProfileOnboarding() {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    user,
    handleSignIn,
    onboardingProfile,
    onboardingOpen,
    setOnboardingOpen,
    saveOnboardingProfile,
  } = useApp();

  const c = COPY[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [displayName, setDisplayName] = useState(
    onboardingProfile?.displayName || user?.displayName || '',
  );
  const [photoDataOrUrl, setPhotoDataOrUrl] = useState(
    onboardingProfile?.photoDataOrUrl || user?.photoURL || '',
  );
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [phone, setPhone] = useState(onboardingProfile?.phone || '');
  const [region, setRegion] = useState(onboardingProfile?.region || 'tashkent');
  const [district, setDistrict] = useState(
    onboardingProfile?.district || UZ_DISTRICTS_BY_REGION.tashkent.districts[0],
  );
  const [customDistrict, setCustomDistrict] = useState('');
  const [mahalla, setMahalla] = useState(onboardingProfile?.mahalla || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const regionData = useMemo(
    () => UZ_DISTRICTS_BY_REGION[region] || UZ_DISTRICTS_BY_REGION.tashkent,
    [region],
  );

  // Refresh local form state whenever the onboarding modal is opened
  useEffect(() => {
    if (!onboardingOpen) return;
    setStep(1);
    setError(null);
    const nextRegion = onboardingProfile?.region || 'tashkent';
    const nextRegionData = UZ_DISTRICTS_BY_REGION[nextRegion] || UZ_DISTRICTS_BY_REGION.tashkent;
    setDisplayName(onboardingProfile?.displayName || user?.displayName || '');
    const savedPhoto = onboardingProfile?.photoDataOrUrl || user?.photoURL || '';
    setPhotoDataOrUrl(savedPhoto);
    setPhotoUrlInput(savedPhoto.startsWith('http') ? savedPhoto : '');
    setPhone(onboardingProfile?.phone || '');
    setRegion(nextRegion);
    if (onboardingProfile?.district) {
      if (nextRegionData.districts.includes(onboardingProfile.district)) {
        setDistrict(onboardingProfile.district);
        setCustomDistrict('');
      } else {
        setDistrict('__custom__');
        setCustomDistrict(onboardingProfile.district);
      }
    } else {
      setDistrict(nextRegionData.districts[0]);
      setCustomDistrict('');
    }
    setMahalla(onboardingProfile?.mahalla || '');
  }, [onboardingOpen, onboardingProfile]);

  // Auto-fill name/photo once Google Sign-In popup resolves
  useEffect(() => {
    if (!onboardingOpen || !user) return;
    if (!displayName.trim() && user.displayName) {
      setDisplayName(user.displayName);
    }
    if (!photoDataOrUrl && user.photoURL) {
      setPhotoDataOrUrl(user.photoURL);
      setPhotoUrlInput(user.photoURL);
    }
  }, [user, onboardingOpen]);

  if (!onboardingOpen) return null;

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Image file only.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        setPhotoDataOrUrl(compressed);
        setPhotoUrlInput('');
        setError(null);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGoogleFill = async () => {
    await handleSignIn();
    // After popup resolves, auth state updates; copy if available on next render
  };

  const goNext = () => {
    setError(null);
    if (!displayName.trim() && user?.displayName) {
      setDisplayName(user.displayName);
    }
    if (displayName.trim().length < 2) {
      setError(c.nameRequired);
      return;
    }
    if (photoUrlInput.trim().startsWith('https://') || photoUrlInput.trim().startsWith('http://')) {
      setPhotoDataOrUrl(photoUrlInput.trim());
    }
    setStep(2);
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalDistrict = district === '__custom__' ? customDistrict.trim() : district.trim();
    if (!finalDistrict) {
      setError(c.districtRequired);
      return;
    }
    if (!mahalla.trim()) {
      setError(c.mahallaRequired);
      return;
    }
    setSaving(true);
    try {
      await saveOnboardingProfile({
        displayName: displayName.trim(),
        photoDataOrUrl:
          photoDataOrUrl ||
          (photoUrlInput.trim().startsWith('http') ? photoUrlInput.trim() : ''),
        phone: phone.trim(),
        region,
        district: finalDistrict,
        mahalla: mahalla.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 dark:bg-[#070D19] overflow-y-auto flex flex-col">
      {/* Compact top controls */}
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
          <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <span>SafeZone</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 border border-slate-200 dark:border-slate-800 rounded-lg p-1 bg-white dark:bg-slate-900">
            <Globe className="w-3.5 h-3.5 text-slate-500 ml-1" />
            {(['uz', 'ru', 'en'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded text-xs uppercase font-semibold transition-colors ${
                  lang === code
                    ? 'bg-slate-900 dark:bg-sky-500 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {onboardingProfile && (
            <button
              type="button"
              onClick={() => setOnboardingOpen(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              {c.close}
            </button>
          )}
        </div>
      </div>

      {/* Main Centered Onboarding Card */}
      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          {/* Progress Steps */}
          <div className="flex items-center gap-3 text-xs font-semibold">
            <div className={`flex items-center gap-2 ${step === 1 ? 'text-sky-700 dark:text-sky-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono ${step === 1 ? 'bg-slate-900 dark:bg-sky-500 text-white' : 'bg-emerald-600 text-white'}`}>
                {step > 1 ? <Check className="w-3.5 h-3.5" /> : '1'}
              </span>
              <span>{lang === 'uz' ? 'Profil va rasm' : lang === 'ru' ? 'Профиль и фото' : 'Profile & Photo'}</span>
            </div>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            <div className={`flex items-center gap-2 ${step === 2 ? 'text-sky-700 dark:text-sky-400' : 'text-slate-400'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono ${step === 2 ? 'bg-slate-900 dark:bg-sky-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                2
              </span>
              <span>{lang === 'uz' ? 'Viloyat · Tuman · Mahalla' : lang === 'ru' ? 'Регион · Район · Махалля' : 'Region & Mahalla'}</span>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {c.step1Title}
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{c.step1Sub}</p>
                </div>

                {/* Photo Uploader */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-24 h-24 rounded-full overflow-hidden border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-sky-500 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0 transition-colors"
                  >
                    {photoDataOrUrl ? (
                      <img
                        src={photoDataOrUrl}
                        alt="Profile preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-9 h-9 text-slate-400" />
                    )}
                    <span className="absolute bottom-0 inset-x-0 bg-slate-950/70 text-white py-1 text-[10px] font-semibold flex items-center justify-center gap-1">
                      <Camera className="w-3 h-3" />
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFilePick}
                    className="hidden"
                  />
                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {c.uploadPhoto}
                      </button>
                      {!user && (
                        <button
                          type="button"
                          onClick={handleGoogleFill}
                          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {c.googleBtn}
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={photoUrlInput}
                      onChange={(e) => {
                        setPhotoUrlInput(e.target.value);
                        if (e.target.value.startsWith('https://') || e.target.value.startsWith('http://')) {
                          setPhotoDataOrUrl(e.target.value);
                        }
                      }}
                      placeholder={c.photoUrlPlaceholder}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">{c.fullName}</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={c.fullNamePlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">{c.phone}</label>
                    <input
                      type="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={goNext}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
                >
                  {c.next}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="step2"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleFinish}
                className="space-y-5"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    {photoDataOrUrl ? (
                      <img src={photoDataOrUrl} alt={displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                      {c.step2Title}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {displayName}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {c.step2Sub}
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">{c.region}</label>
                    <select
                      value={region}
                      onChange={(e) => {
                        const nextReg = e.target.value;
                        setRegion(nextReg);
                        const firstDist = UZ_DISTRICTS_BY_REGION[nextReg]?.districts[0] || '';
                        setDistrict(firstDist);
                        setCustomDistrict('');
                        setMahalla('');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {REGIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {lang === 'uz' ? r.nameUz : lang === 'ru' ? r.nameRu : r.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">{c.district}</label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {regionData.districts.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      <option value="__custom__">{c.customDistrict}</option>
                    </select>
                    {district === '__custom__' && (
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={customDistrict}
                        onChange={(e) => setCustomDistrict(e.target.value)}
                        placeholder={c.customDistrict}
                        className="mt-2 w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">{c.mahalla}</label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={mahalla}
                      onChange={(e) => setMahalla(e.target.value)}
                      placeholder={c.mahallaPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {regionData.sampleMahallas.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMahalla(m)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            mahalla === m
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {c.back}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-400 disabled:opacity-60 transition-colors"
                  >
                    <MapPin className="w-4 h-4" />
                    {c.finish}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Always-accessible emergency 112 link */}
      <div className="py-4 px-4 text-center">
        <a
          href="tel:112"
          className="inline-flex items-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          {c.emergency}
        </a>
      </div>
    </div>
  );
}
