import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, AuthUser, getStoredToken, setStoredToken, SitePayload } from '../api/client';

type Theme = 'light' | 'dark';
type AuthMode = 'login' | 'register';

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  siteData: SitePayload | null;
  refreshSite: () => Promise<void>;
  currentUser: AuthUser | null;
  setCurrentUser: (u: AuthUser | null) => void;
  adminUser: AuthUser | null;
  logout: () => Promise<void>;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  authModalOpen: boolean;
  authModalMode: AuthMode;
  openAuthModal: (mode?: AuthMode) => void;
  closeAuthModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('glassblog_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [siteData, setSiteData] = useState<SitePayload | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('login');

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
        .then((r) => setCurrentUser(r.user))
        .catch(() => {
          setStoredToken('');
          setCurrentUser(null);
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

  const openAuthModal = (mode: AuthMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => setAuthModalOpen(false);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken('');
    setCurrentUser(null);
  };

  const adminUser = currentUser?.role === 'admin' ? currentUser : null;

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        siteData,
        refreshSite,
        currentUser,
        setCurrentUser,
        adminUser,
        logout,
        searchOpen,
        setSearchOpen,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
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
