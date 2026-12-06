import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken, SitePayload } from '../api/client';

type Theme = 'light' | 'dark';

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  siteData: SitePayload | null;
  refreshSite: () => Promise<void>;
  adminUser: { id: number; username: string; role: string } | null;
  setAdminUser: (u: { id: number; username: string; role: string } | null) => void;
  logout: () => Promise<void>;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('glassblog_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [siteData, setSiteData] = useState<SitePayload | null>(null);
  const [adminUser, setAdminUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('glassblog_theme', theme);
  }, [theme]);

  const refreshSite = async () => {
    try {
      const data = await api.getSite();
      setSiteData(data);
      if (data.site?.site_title) {
        document.title = data.site.site_title;
      }
    } catch {
      // ignore initial error
    }
  };

  useEffect(() => {
    refreshSite();
    if (getStoredToken()) {
      api.me()
        .then((r) => setAdminUser(r.user))
        .catch(() => {
          setStoredToken('');
          setAdminUser(null);
        });
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken('');
    setAdminUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        siteData,
        refreshSite,
        adminUser,
        setAdminUser,
        logout,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
