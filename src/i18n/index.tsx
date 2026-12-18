import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DISPLAY_PROFILES,
  DiscreteEvent,
  DisplayProfileId,
  EcgRhythm,
  RHYTHM_CATALOG,
} from '../types/vital';
import { MonitorTheme } from '../renderer/themes';
import { SoundProfileMeta } from '../audio/monitorAudio';
import { TRANSLATIONS, TranslationDict, UiLocale } from './translations';

export type { UiLocale, TranslationDict };
export { TRANSLATIONS };

const LS_UI_LOCALE_KEY = 'vitalstage_ui_locale_v1';

export function detectInitialLocale(): UiLocale {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang')?.toLowerCase();
    if (q === 'en' || q === 'ko') return q;
  } catch {
    // ignore URL parse error
  }

  try {
    const saved = localStorage.getItem(LS_UI_LOCALE_KEY);
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {
    // ignore storage error
  }

  try {
    const navLang = (navigator.language || 'ko').toLowerCase();
    return navLang.startsWith('ko') ? 'ko' : 'en';
  } catch {
    return 'ko';
  }
}

interface I18nContextValue {
  locale: UiLocale;
  setLocale: (next: UiLocale) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'ko',
  setLocale: () => {},
  t: TRANSLATIONS.ko,
});

export const I18nProvider: React.FC<{
  children: React.ReactNode;
  onLocaleChanged?: (next: UiLocale, prev: UiLocale) => void;
}> = ({ children, onLocaleChanged }) => {
  const [locale, setLocaleState] = useState<UiLocale>(detectInitialLocale);

  const setLocale = useCallback(
    (next: UiLocale) => {
      setLocaleState((prev) => {
        if (prev === next) return prev;
        onLocaleChanged?.(next, prev);
        return next;
      });
    },
    [onLocaleChanged]
  );

  useEffect(() => {
    try {
      localStorage.setItem(LS_UI_LOCALE_KEY, locale);
    } catch {
      // ignore storage error
    }
    document.documentElement.lang = locale;
    document.title = TRANSLATIONS[locale].meta.pageTitle;
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: TRANSLATIONS[locale] }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function getRhythmLabel(rhythm: EcgRhythm, locale: UiLocale): string {
  const info = RHYTHM_CATALOG[rhythm];
  return locale === 'en' ? info.nameEn : info.nameKo;
}

export function getProfileLabel(
  profileId: DisplayProfileId,
  locale: UiLocale
): string {
  if (profileId === 'custom' || !DISPLAY_PROFILES[profileId]) {
    return TRANSLATIONS[locale].scenarios.customProfile;
  }
  return locale === 'en'
    ? DISPLAY_PROFILES[profileId].labelEn
    : DISPLAY_PROFILES[profileId].labelKo;
}

export function getProfileDescription(
  profileId: Exclude<DisplayProfileId, 'custom'>,
  locale: UiLocale
): string {
  return locale === 'en'
    ? DISPLAY_PROFILES[profileId].descriptionEn
    : DISPLAY_PROFILES[profileId].description;
}

export function getThemeHomage(theme: MonitorTheme, locale: UiLocale): string {
  return locale === 'en' ? theme.homageNoteEn : theme.homageNote;
}

export function getThemeDescription(theme: MonitorTheme, locale: UiLocale): string {
  return locale === 'en' ? theme.descriptionEn : theme.description;
}

export function getSoundProfileLabel(
  meta: SoundProfileMeta,
  locale: UiLocale
): string {
  return locale === 'en' ? meta.labelEn : meta.label;
}

export function getSoundProfileDescription(
  meta: SoundProfileMeta,
  locale: UiLocale
): string {
  return locale === 'en' ? meta.descriptionEn : meta.description;
}

export function getEventLabel(
  ev: Pick<DiscreteEvent, 'labelKo' | 'labelEn'>,
  locale: UiLocale
): string {
  return locale === 'en' ? ev.labelEn || ev.labelKo : ev.labelKo || ev.labelEn;
}

export function getGlossaryCategoryLabel(
  category: string,
  locale: UiLocale
): string {
  return TRANSLATIONS[locale].glossaryCategories[category] ?? category;
}

export function formatDurationShort(sec: number, locale: UiLocale): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (locale === 'en') {
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }
  return m > 0 ? `${m}분 ${s}초` : `${s}초`;
}
