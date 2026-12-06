import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Download,
  FolderGit2,
  Home,
  MessageSquare,
  Search,
  User,
  X,
} from 'lucide-react';
import { api, PostItem, SoftwareItem } from '../api/client';
import { useApp } from '../context/AppContext';

interface CommandOption {
  key: string;
  group: '导航' | '软件' | '文章';
  title: string;
  subtitle?: string;
  to: string;
  icon: React.ReactNode;
}

const QUICK_LINKS: CommandOption[] = [
  { key: 'nav-home', group: '导航', title: '主页', subtitle: '个人简介与精选作品', to: '/', icon: <Home size={15} /> },
  { key: 'nav-software', group: '导航', title: '软件发布中心', subtitle: '自研工具直连下载与校验', to: '/software', icon: <Download size={15} /> },
  { key: 'nav-projects', group: '导航', title: '开源项目', subtitle: 'GitHub 仓库与工程实践', to: '/projects', icon: <FolderGit2 size={15} /> },
  { key: 'nav-posts', group: '导航', title: '技术文章', subtitle: '系统底层、驱动与全栈笔记', to: '/posts', icon: <BookOpen size={15} /> },
  { key: 'nav-guestbook', group: '导航', title: '留言板', subtitle: '交流反馈与合作联系', to: '/guestbook', icon: <MessageSquare size={15} /> },
  { key: 'nav-about', group: '导航', title: '关于我', subtitle: '架构说明与个人履历', to: '/about', icon: <User size={15} /> },
];

export const SearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [software, setSoftware] = useState<SoftwareItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!searchOpen) {
      setQ('');
      setActiveIndex(0);
      return;
    }
    const trimmed = q.trim();
    if (!trimmed) {
      setPosts([]);
      setSoftware([]);
      setLoading(false);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.search(trimmed);
        setPosts(res.posts);
        setSoftware(res.software);
      } catch {
        // ignore search errors
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [q, searchOpen]);

  const options = useMemo<CommandOption[]>(() => {
    const trimmed = q.trim().toLowerCase();
    if (!trimmed) return QUICK_LINKS;
    const list: CommandOption[] = [];
    software.forEach((s) =>
      list.push({
        key: `sw-${s.id}`,
        group: '软件',
        title: s.name,
        subtitle: s.tagline,
        to: `/software/${s.slug}`,
        icon: <Download size={15} style={{ color: 'var(--accent)' }} />,
      })
    );
    posts.forEach((p) =>
      list.push({
        key: `post-${p.id}`,
        group: '文章',
        title: p.title,
        subtitle: p.category,
        to: `/posts/${p.slug}`,
        icon: <BookOpen size={15} style={{ color: 'var(--accent)' }} />,
      })
    );
    return list;
  }, [q, posts, software]);

  useEffect(() => {
    setActiveIndex(0);
  }, [options.length, q]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSearchOpen(false);
      } else if (e.key === 'ArrowDown' && options.length > 0) {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % options.length);
      } else if (e.key === 'ArrowUp' && options.length > 0) {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + options.length) % options.length);
      } else if (e.key === 'Enter' && options[activeIndex]) {
        e.preventDefault();
        navigate(options[activeIndex].to);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, options, activeIndex, navigate, setSearchOpen]);

  if (!searchOpen) return null;

  const grouped = options.reduce<Record<string, { item: CommandOption; index: number }[]>>((acc, item, index) => {
    (acc[item.group] ||= []).push({ item, index });
    return acc;
  }, {});

  return (
    <div className="modal-overlay" onClick={() => setSearchOpen(false)} role="dialog" aria-modal="true" aria-label="站内搜索">
      <div className="command-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="command-header">
          <Search size={16} className="muted" style={{ flexShrink: 0 }} />
          <input
            autoFocus
            className="command-input"
            placeholder="搜索文章、软件或输入关键词..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setQ('')} aria-label="清空">
              <X size={13} />
            </button>
          )}
          <button type="button" className="kbd-hint" style={{ cursor: 'pointer' }} onClick={() => setSearchOpen(false)}>
            ESC
          </button>
        </div>

        <div className="command-body">
          {loading && (
            <div style={{ padding: '14px 12px', fontSize: 13 }} className="muted">
              正在检索...
            </div>
          )}

          {!loading && q.trim() && options.length === 0 && (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13.5 }} className="muted">
              没有找到与 “{q.trim()}” 匹配的文章或软件
            </div>
          )}

          {!loading &&
            Object.entries(grouped).map(([group, entries]) => (
              <div key={group} style={{ marginBottom: 6 }}>
                <div className="command-group-label">{group}</div>
                {entries.map(({ item, index }) => (
                  <div
                    key={item.key}
                    className={`command-item ${index === activeIndex ? 'selected' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      navigate(item.to);
                      setSearchOpen(false);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <span style={{ display: 'grid', placeItems: 'center', flexShrink: 0 }}>{item.icon}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 550, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                    <ArrowRight size={14} className="muted" style={{ flexShrink: 0, opacity: index === activeIndex ? 1 : 0.35 }} />
                  </div>
                ))}
              </div>
            ))}
        </div>

        <div className="command-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span><kbd className="kbd-hint">↑</kbd> <kbd className="kbd-hint">↓</kbd> 选择</span>
            <span><kbd className="kbd-hint">↵</kbd> 打开</span>
          </div>
          <span className="mono" style={{ fontSize: 11 }}>YuQii Search</span>
        </div>
      </div>
    </div>
  );
};
