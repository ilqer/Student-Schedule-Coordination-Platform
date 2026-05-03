import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { IconButton, PageSurface } from './ui';

export function Layout() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  return (
    <div className={isDark ? 'dark' : ''}>
      <PageSurface>
        <div className="absolute top-4 right-4 z-10">
          <IconButton
            onClick={() => setIsDark(!isDark)}
            aria-label="Toggle theme"
            title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
          >
            {isDark ? <Sun size={20} className="text-[#E0E0E0]" /> : <Moon size={20} className="text-[#212529]" />}
          </IconButton>
        </div>
        <Outlet />
      </PageSurface>
    </div>
  );
}

