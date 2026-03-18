import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { IconButton, PageSurface } from './ui';

export function Layout() {
  const [isDark, setIsDark] = useState(false);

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

