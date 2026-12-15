'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

const subscribeToNothing = () => () => {};

export function ThemeToggle() {
  const { isDark, setTheme } = useTheme();
  // False during SSR and hydration, true on the client afterwards.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  if (!mounted) {
    return (
      <button
        className="h-10 w-10 rounded-lg flex items-center justify-center transition-colors"
        aria-label="Theme toggle"
        disabled
      />
    );
  }

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <button
      onClick={toggleTheme}
      className="group h-10 w-10 rounded-lg flex items-center justify-center transition-colors duration-200 hover:bg-slate-100 dark:hover:bg-slate-800"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <Sun className="h-5 w-5 text-slate-500 dark:text-slate-400 group-hover:text-amber-500 transition-colors" />
      ) : (
        <Moon className="h-5 w-5 text-slate-600 group-hover:text-blue-600 transition-colors" />
      )}
    </button>
  );
}
