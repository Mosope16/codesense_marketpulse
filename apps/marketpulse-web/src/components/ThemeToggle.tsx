import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [light, setLight] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('marketpulse_theme') === 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('light-terminal', light);
    window.localStorage.setItem('marketpulse_theme', light ? 'light' : 'dark');
  }, [light]);

  return (
    <button
      type="button"
      aria-label={light ? 'Use dark theme' : 'Use light theme'}
      onClick={() => setLight((value) => !value)}
      className="icon-button"
    >
      {light ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
