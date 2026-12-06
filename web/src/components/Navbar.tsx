import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpen,
  FolderGit2,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Search,
  Sun,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme, siteData, setSearchOpen, currentUser, openAuthModal, logout } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const title = siteData?.site?.owner_name || 'YuQii';
  const upperChars = title.replace(/[^A-Z]/g, '');
  const monogram = (upperChars.length >= 2 ? upperChars : title).slice(0, 2).toUpperCase();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="top-nav-scrim" aria-hidden="true">
        <div className="top-nav-scrim-blur" />
        <div className="top-nav-scrim-veil" />
      </div>
      <header className="top-nav-wrap">
        <nav className={`top-nav ${scrolled ? 'scrolled' : ''}`} aria-label="主导航">
          <NavLink to="/" className="brand-link">
            <span className="brand-monogram">{monogram}</span>
            <span>{title}</span>
            <span className="brand-sub">/ lab</span>
          </NavLink>

          <div className="nav-links">
            <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              主页
            </NavLink>
            <NavLink to="/projects" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              项目
            </NavLink>
            <NavLink to="/posts" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              文章
            </NavLink>
            <NavLink to="/guestbook" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              留言
            </NavLink>
            <NavLink to="/about" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              关于
            </NavLink>
          </div>

          <div className="nav-actions">
            <button
              type="button"
              className="search-trigger"
              onClick={() => setSearchOpen(true)}
              title="搜索 (Ctrl+K)"
              aria-label="打开搜索"
            >
              <Search size={14} />
              <span className="search-trigger-label">搜索</span>
              <kbd className="kbd-hint">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              aria-label="切换主题"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            {currentUser ? (
              <button
                type="button"
                className="search-trigger nav-auth-btn"
                onClick={logout}
                title={`当前已登录 (${currentUser.username})，点击退出`}
                aria-label="退出登录"
              >
                <span className="search-trigger-label" style={{ color: 'var(--text-primary)', fontWeight: 550 }}>
                  {currentUser.username}
                </span>
                <LogOut size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="search-trigger nav-auth-btn"
                onClick={() => openAuthModal('login')}
                title="登录 / 注册"
                aria-label="登录或注册"
              >
                <LogIn size={14} />
                <span className="search-trigger-label">登录</span>
              </button>
            )}
          </div>
        </nav>
      </header>

      <div className="mobile-dock-scrim" aria-hidden="true">
        <div className="mobile-dock-scrim-blur" />
        <div className="mobile-dock-scrim-veil" />
      </div>
      <nav className="mobile-dock" aria-label="移动端导航">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          <Home size={18} />
          <span>主页</span>
        </NavLink>
        <NavLink to="/projects" className={({ isActive }) => (isActive ? 'active' : '')}>
          <FolderGit2 size={18} />
          <span>项目</span>
        </NavLink>
        <NavLink to="/posts" className={({ isActive }) => (isActive ? 'active' : '')}>
          <BookOpen size={18} />
          <span>文章</span>
        </NavLink>
        <NavLink to="/guestbook" className={({ isActive }) => (isActive ? 'active' : '')}>
          <MessageSquare size={18} />
          <span>留言</span>
        </NavLink>
        <NavLink to="/about" className={({ isActive }) => (isActive ? 'active' : '')}>
          <User size={18} />
          <span>关于</span>
        </NavLink>
      </nav>
    </>
  );
};
