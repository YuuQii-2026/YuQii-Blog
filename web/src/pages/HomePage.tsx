import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Cpu,
  ExternalLink,
  FolderGit2,
  Github,
  Mail,
  MessageSquare,
  Rss,
} from 'lucide-react';
import { api, formatDate, PostItem, ProjectItem } from '../api/client';
import { useApp } from '../context/AppContext';

export const HomePage: React.FC = () => {
  const { siteData } = useApp();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  useEffect(() => {
    api.getPosts({ page: 1, page_size: 6 }).then((r) => setPosts(r.items)).catch(() => {});
    api.getProjects().then((r) => setProjects(r.items)).catch(() => {});
  }, []);

  const site = siteData?.site || {};
  const stats = siteData?.stats;

  const ownerName = site.owner_name || 'YuQii';
  const ownerRole = site.owner_role || 'Systems & Full-Stack Engineer';
  const ownerBio =
    site.owner_bio ||
    '覆盖 Windows x64 Intel VT-x 虚拟化驱动、WebRTC P2P 音视频远控、C++/Java 服务端、ComfyUI 多模态插件与 Flutter 跨端应用的工程实践者。';
  const statusText = site.status_text || 'Open to Opportunities · 系统底层 / 全栈工程';
  const githubUrl = site.github_url || 'https://github.com/YuuQii-2026';
  const email = site.email || '';

  const techDomains = [
    { label: 'Frontend & UI', items: 'React 19 · Vue 3 · TypeScript · CSS / UX' },
    { label: 'Client & AI UI', items: 'Preact · Flutter / Kotlin · WebRTC' },
    { label: 'Systems & Backend', items: 'C++20 / WDK · Java / Spring Boot · Node.js' },
  ];

  const upperChars = ownerName.replace(/[^A-Z]/g, '');
  const monogram = (upperChars.length >= 2 ? upperChars : ownerName).slice(0, 2).toUpperCase();

  return (
    <div className="home-stack">
      {/* 1. Open Editorial Hero */}
      <section className="hero-section reveal">
        <div className="hero-top-row">
          <span className="status-pill">
            <span className="status-dot" />
            {statusText}
          </span>
          <Link to="/about" className="text-link">
            关于 {ownerName} <ArrowRight size={14} />
          </Link>
        </div>

        <div className="hero-main">
          <div className="hero-head-row">
            <div style={{ minWidth: 0 }}>
              <h1 className="hero-headline">{ownerName}</h1>
              <div className="hero-role">{ownerRole}</div>
            </div>
            <div className="hero-avatar" aria-hidden="true">
              {site.owner_avatar ? (
                <img src={site.owner_avatar} alt={ownerName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                monogram
              )}
            </div>
          </div>
          <p className="hero-bio">{ownerBio}</p>
        </div>

        <div className="hero-actions">
          <Link to="/posts" className="glass-btn glass-btn-primary">
            <BookOpen size={15} />
            阅读文章
          </Link>
          <a href={githubUrl} target="_blank" rel="noreferrer" className="glass-btn">
            <Github size={15} />
            GitHub
            <ArrowUpRight size={13} className="muted" />
          </a>
          <Link to="/projects" className="glass-btn">
            <FolderGit2 size={15} />
            开源项目
          </Link>
          <Link to="/guestbook" className="glass-btn">
            <MessageSquare size={15} />
            留言交流
          </Link>
        </div>

        {/* Architectural Tech Stack & Metrics Frosted Tray */}
        <div className="hero-meta-band">
          <div className="stack-columns">
            {techDomains.map((d) => (
              <div key={d.label}>
                <div className="stack-col-label">{d.label}</div>
                <div className="stack-col-items">{d.items}</div>
              </div>
            ))}
          </div>

          <div className="stats-strip">
            <div>
              <div className="stat-value tabular">{stats?.projects ?? projects.length}</div>
              <div className="stat-label">开源项目</div>
            </div>
            <div>
              <div className="stat-value tabular">{stats?.posts ?? posts.length}</div>
              <div className="stat-label">技术文章</div>
            </div>
            <div>
              <div className="stat-value tabular">{stats?.comments ?? 0}</div>
              <div className="stat-label">互动留言</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Open-Canvas Two-Column Editorial Split: Projects & Writing */}
      <section className="home-editorial-split reveal reveal-1">
        <div>
          <div className="section-header">
            <div>
              <div className="eyebrow">Open Source</div>
              <h2 className="section-heading" style={{ marginTop: 4 }}>重点项目</h2>
            </div>
            <Link to="/projects" className="text-link">
              全部项目 <ArrowRight size={14} />
            </Link>
          </div>

          <div className="editorial-list">
            {projects.length === 0 ? (
              <p className="muted" style={{ fontSize: 14, margin: '8px 0' }}>暂无开源项目。</p>
            ) : (
              projects.slice(0, 5).map((p) => {
                const safeUrl = p.url && !p.url.startsWith('/software') ? p.url : '';
                return (
                  <div key={p.id} className="editorial-row">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15, fontWeight: 620, letterSpacing: '-0.015em' }}>{p.name}</strong>
                        {p.tags.slice(0, 3).map((t) => (
                          <span key={t} className="tag-chip">{t}</span>
                        ))}
                      </div>
                      <p className="muted" style={{ fontSize: 13.5, margin: '5px 0 0', lineHeight: 1.6 }}>
                        {p.description}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      {p.repo_url && (
                        <a href={p.repo_url} target="_blank" rel="noreferrer" className="icon-btn" title="GitHub 仓库" aria-label={`${p.name} GitHub`}>
                          <Github size={14} />
                        </a>
                      )}
                      {safeUrl && (
                        safeUrl.startsWith('http') ? (
                          <a href={safeUrl} target="_blank" rel="noreferrer" className="icon-btn" title="访问项目" aria-label={`访问 ${p.name}`}>
                            <ExternalLink size={14} />
                          </a>
                        ) : (
                          <Link to={safeUrl} className="icon-btn" title="查看详情" aria-label={`查看 ${p.name}`}>
                            <ArrowRight size={14} />
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div>
          <div className="section-header">
            <div>
              <div className="eyebrow">Writing</div>
              <h2 className="section-heading" style={{ marginTop: 4 }}>近期文章</h2>
            </div>
            <Link to="/posts" className="text-link">
              全部文章 <ArrowRight size={14} />
            </Link>
          </div>

          <div className="editorial-list">
            {posts.length === 0 ? (
              <p className="muted" style={{ fontSize: 14, margin: '8px 0' }}>暂无已发布文章。</p>
            ) : (
              posts.map((post) => (
                <Link key={post.id} to={`/posts/${post.slug}`} className="editorial-row clickable">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }} className="muted">
                      <span className="mono tabular">{formatDate(post.published_at)}</span>
                      <span>·</span>
                      <span style={{ color: 'var(--accent)', fontWeight: 550 }}>{post.category}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14.5, marginTop: 5, lineHeight: 1.45, color: 'var(--text-primary)' }}>
                      {post.title}
                    </div>
                  </div>
                  <ArrowRight size={15} className="muted row-arrow" style={{ flexShrink: 0 }} />
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 3. Architectural Proof & Connect Strip (2 balanced frosted tiles) */}
      <section className="proof-strip proof-strip-2 reveal reveal-2">
        <div className="proof-tile">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Cpu size={16} style={{ color: 'var(--accent)' }} />
              <span className="eyebrow">Systems Proof</span>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 650 }}>自研 C++20 服务端驱动</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>
              运行在 2核2G4M Windows 服务器：原生 C++20 + SQLite WAL，常驻内存约 7 MB，内置静态资源预压缩与独立账号认证。
            </p>
          </div>
          <Link to="/about" className="text-link" style={{ color: 'var(--accent)' }}>
            架构与简历 <ArrowRight size={13} />
          </Link>
        </div>

        <div className="proof-tile">
          <div>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Connect</div>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 650 }}>交流技术或沟通合作</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>
              欢迎查阅开源代码，或登录账号后在留言板与文章评论区直接交流。
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a href={githubUrl} target="_blank" rel="noreferrer" className="glass-pill">
              <Github size={13} /> GitHub
            </a>
            {email && (
              <a href={`mailto:${email}`} className="glass-pill">
                <Mail size={13} /> 邮箱
              </a>
            )}
            <Link to="/guestbook" className="glass-pill">
              <MessageSquare size={13} /> 留言板
            </Link>
            <a href="/rss.xml" target="_blank" rel="noreferrer" className="glass-pill">
              <Rss size={13} /> RSS
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
