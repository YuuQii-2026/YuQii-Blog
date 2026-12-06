import React, { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { SearchModal } from './components/SearchModal';
import { HomePage } from './pages/HomePage';
import { PostsPage } from './pages/PostsPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { SoftwarePage } from './pages/SoftwarePage';
import { SoftwareDetailPage } from './pages/SoftwareDetailPage';
import { GuestbookPage } from './pages/GuestbookPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
};

const Footer: React.FC = () => {
  const { siteData } = useApp();
  const site = siteData?.site || {};
  const owner = site.owner_name || 'YuQii';
  const githubUrl = site.github_url || 'https://github.com/YuuQii-2026';

  return (
    <footer className="footer-glass">
      <div className="container footer-inner">
        <div>
          <span>© {new Date().getFullYear()} {owner}</span>
          <span className="muted" style={{ margin: '0 8px' }}>·</span>
          <span className="mono" style={{ fontSize: 12 }}>C++20 / SQLite WAL</span>
          {site.icp_number && (
            <>
              <span className="muted" style={{ margin: '0 8px' }}>·</span>
              <span>{site.icp_number}</span>
            </>
          )}
        </div>
        <div className="footer-links">
          <Link to="/about">关于</Link>
          <Link to="/guestbook">留言</Link>
          <a href={githubUrl} target="_blank" rel="noreferrer">GitHub</a>
          <a href="/rss.xml" target="_blank" rel="noreferrer">RSS</a>
        </div>
      </div>
    </footer>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="liquid-backdrop" aria-hidden="true">
          <div className="ambient-beam" />
          <div className="ambient-mist ambient-mist-1" />
          <div className="ambient-mist ambient-mist-2" />
          <div className="ambient-mist ambient-mist-3" />
          <div className="backdrop-grid" />
          <div className="backdrop-grain" />
        </div>
        <div className="app-shell">
          <Navbar />
          <SearchModal />
          <main className="main-content">
            <div className="container">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/posts" element={<PostsPage />} />
                <Route path="/posts/:slug" element={<PostDetailPage />} />
                <Route path="/software" element={<SoftwarePage />} />
                <Route path="/software/:slug" element={<SoftwareDetailPage />} />
                <Route path="/guestbook" element={<GuestbookPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/admin" element={<AdminPage />} />
              </Routes>
            </div>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
};
