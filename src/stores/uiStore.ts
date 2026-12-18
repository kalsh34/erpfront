import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark';
export type Language = 'en' | 'am';
export type Calendar = 'gregorian' | 'ethiopian';

interface UIState {
  theme: Theme;
  language: Language;
  /** Preferred calendar for Fleet dates. Dates are always stored as Gregorian. */
  calendar: Calendar;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setLanguage: (l: Language) => void;
  setCalendar: (c: Calendar) => void;
}

/** Apply the current theme to <html> (Tailwind dark: reads this class). */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
  root.style.colorScheme = theme;
}

/** Apply the current language to <html> (font stack + a11y). */
export function applyLanguage(lang: Language) {
  document.documentElement.lang = lang;
}

/**
 * True once the user has picked a language in this tab. Persist rehydration is
 * asynchronous, so without this a click made while the stored state is still
 * loading would be silently overwritten by the persisted value.
 */
let languageChosenThisSession = false;

/**
 * UI preferences: theme + language, persisted to localStorage.
 * The appliers run on store init and on every change so the whole
 * app flips instantly.
 */
export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      language: 'en',
      calendar: 'gregorian',
      setTheme: (theme) => {
        set({ theme });
        applyTheme(theme);
      },
      toggleTheme: () => {
        const theme: Theme = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme });
        applyTheme(theme);
      },
      setLanguage: (language) => {
        languageChosenThisSession = true;
        set({ language });
        applyLanguage(language);
      },
      setCalendar: (calendar) => set({ calendar }),
    }),
    {
      name: 'vitalpayroll-ui',
      // Keep a language the user picked while hydration was in flight.
      merge: (persisted, current) => {
        const stored = (persisted || {}) as Partial<UIState>;
        return {
          ...current,
          ...stored,
          ...(languageChosenThisSession ? { language: current.language } : {}),
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyTheme(state.theme);
          applyLanguage(languageChosenThisSession ? useUIStore.getState().language : state.language);
        }
      },
    }
  )
);

// Apply immediately at module load (before first paint of React tree).
applyTheme(useUIStore.getState().theme);
applyLanguage(useUIStore.getState().language);
