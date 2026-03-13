import { create } from 'zustand';

type ThemeMode = 'light' | 'dark' | 'system';
type ThemeColor = 'emerald' | 'blue' | 'violet' | 'rose' | 'amber';

interface ThemeState {
  mode: ThemeMode;
  color: ThemeColor;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
  setColor: (color: ThemeColor) => void;
  init: () => void;
}

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(resolved: 'light' | 'dark', color: ThemeColor) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.setAttribute('data-theme-color', color);
}

export const themeColors: Record<ThemeColor, { label: string; primary: string; class: string }> = {
  emerald: { label: '翡翠绿', primary: '#10b981', class: 'from-emerald-400 to-teal-500' },
  blue:    { label: '天空蓝', primary: '#3b82f6', class: 'from-blue-400 to-indigo-500' },
  violet:  { label: '梦幻紫', primary: '#8b5cf6', class: 'from-violet-400 to-purple-500' },
  rose:    { label: '玫瑰红', primary: '#f43f5e', class: 'from-rose-400 to-pink-500' },
  amber:   { label: '琥珀橙', primary: '#f59e0b', class: 'from-amber-400 to-orange-500' },
};

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: (localStorage.getItem('theme-mode') as ThemeMode) || 'light',
  color: (localStorage.getItem('theme-color') as ThemeColor) || 'emerald',
  resolved: 'light',

  setMode: (mode) => {
    localStorage.setItem('theme-mode', mode);
    const resolved = mode === 'system' ? getSystemTheme() : mode;
    applyTheme(resolved, get().color);
    set({ mode, resolved });
  },

  setColor: (color) => {
    localStorage.setItem('theme-color', color);
    applyTheme(get().resolved, color);
    set({ color });
  },

  init: () => {
    const { mode, color } = get();
    const resolved = mode === 'system' ? getSystemTheme() : mode;
    applyTheme(resolved, color);
    set({ resolved });

    // Listen for system theme changes
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', () => {
      const { mode, color } = get();
      if (mode === 'system') {
        const r = getSystemTheme();
        applyTheme(r, color);
        set({ resolved: r });
      }
    });
  },
}));
