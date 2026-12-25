import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('light-terminal', light);
  }, [light]);

  return (
    <button type="button" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setLight((value) => !value)} className="icon-button">
      {light ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
