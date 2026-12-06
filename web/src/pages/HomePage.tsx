import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderGit2,
  Github,
  Mail,
  MessageSquare,
  Rss,
  ShieldCheck,
} from 'lucide-react';
import { api, formatBytes, formatDate, PostItem, ProjectItem, SoftwareItem } from '../api/client';
import { useApp } from '../context/AppContext';
import { BentoCard } from '../components/BentoCard';

export const HomePage: React.FC = () => {
  const { siteData } = useApp();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [software, setSoftware] = useState<SoftwareItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [spotIndex, setSpotIndex] = useState(0);
  const [copiedSha, setCopiedSha] = useState(false);

  useEffect(() => {
    api.getPosts({ page: 1, page_size: 6 }).then((r) => setPosts(r.items)).catch(() => {});
    api.getSoftwareList({ page: 1, page_size: 6 }).then((r) => setSoftware(r.items)).catch(() => {});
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

  const featuredPool = software.filter((s) => s.is_featured);
  const spotlightList = featuredPool.length > 0 ? featuredPool : software;
  const activeSpot = spotlightList[spotIndex] || spotlightList[0] || null;
  const activeVer = activeSpot?.latest_version || null;

  const techDomains = [
    { label: 'Kernel & Systems', items: 'C++20 · MASM64 · Windows WDK / VT-x' },
    { label: 'Backend & AI', items: 'Java / Spring Boot · Python · Node.js / TS' },
    { label: 'Client & Media', items: 'Flutter / Kotlin · WebRTC P2P' },
  ];

  const handleCopySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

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
          <div>
            <h1 className="hero-headline">{ownerName}</h1>
            <div className="hero-role">{ownerRole}</div>
            <p className="hero-bio">{ownerBio}</p>
          </div>
          <div className="hero-avatar" aria-hidden="true">
            {site.owner_avatar ? (
              <img src={site.owner_avatar} alt={ownerName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (ownerName.replace(/[^A-Z]/g, '').length >= 2 ? ownerName.replace(/[^A-Z]/g, '') : ownerName).slice(0, 2).toUpperCase()
            )}
          </div>
        </div>

        <div className="hero-actions">
          <Link to="/software" className="glass-btn glass-btn-primary">
            <Download size={15} />
            软件与下载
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

        {/* Architectural Tech Stack & Metrics Band */}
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
              <div className="stat-value tabular">{stats?.software ?? software.length}</div>
              <div className="stat-label">软件制品</div>
            </div>
            <div>
              <div className="stat-value tabular">{stats?.total_downloads ?? 0}</div>
              <div className="stat-label">累计下载</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Software Stage */}
      {activeSpot && (
        <section className="reveal reveal-1">
          <div className="section-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="eyebrow">Selected Release</div>
              <h2 className="section-heading" style={{ marginTop: 4 }}>主打软件</h2>
            </div>
            {spotlightList.length > 1 && (
              <div className="segmented-control" role="tablist" aria-label="切换主打软件">
                {spotlightList.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === spotIndex}
                    className={`segmented-item ${idx === spotIndex ? 'active' : ''}`}
                    onClick={() => {
                      setSpotIndex(idx);
                      setCopiedSha(false);
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <BentoCard span="col-12" interactive>
            <div className="spotlight-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div className="app-icon-box">
                    {activeSpot.icon_url ? (
                      <img src={activeSpot.icon_url} alt={activeSpot.name} />
                    ) : (
                      activeSpot.name.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 22, fontWeight: 720, letterSpacing: '-0.028em' }}>
                      {activeSpot.name}
                    </h3>
                    <div className="mono muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                      {activeVer ? `${activeVer.version} · ${activeVer.platform}` : activeSpot.license || 'Release'}
                    </div>
                  </div>
                </div>

                <p className="secondary" style={{ margin: 0, fontSize: 15, lineHeight: 1.7 }}>
                  {activeSpot.tagline}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {activeSpot.platforms.map((p) => (
                    <span key={p} className="tag-chip">{p}</span>
                  ))}
                  {activeSpot.license && (
                    <span className="tag-chip">{activeSpot.license}</span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
                  {activeVer?.file_path ? (
                    <a
                      href={`/downloads/version/${activeVer.id}`}
                      className="glass-btn glass-btn-primary"
                      download={activeVer.file_name || undefined}
                    >
                      <Download size={15} />
                      立即下载 ({formatBytes(activeVer.file_size)})
                    </a>
                  ) : (
                    <Link to={`/software/${activeSpot.slug}`} className="glass-btn glass-btn-primary">
                      <Download size={15} />
                      查看发布详情
                    </Link>
                  )}
                  <Link to={`/software/${activeSpot.slug}`} className="glass-btn">
                    版本与日志 <ArrowRight size={14} />
                  </Link>
                  {activeSpot.repo_url && (
                    <a href={activeSpot.repo_url} target="_blank" rel="noreferrer" className="glass-btn">
                      <Github size={15} />
                      源码
                    </a>
                  )}
                </div>
              </div>

              {/* Release Preview / Manifest Frame */}
              <div className="window-frame">
                <div className="window-titlebar">
                  <div className="traffic-lights">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="mono" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeVer?.file_name || `${activeSpot.slug}.release`}
                  </span>
                  <span className="mono" style={{ fontSize: 11, flexShrink: 0 }}>
                    {activeVer?.version || 'latest'}
                  </span>
                </div>

                {activeSpot.cover_url ? (
                  <img
                    src={activeSpot.cover_url}
                    alt={activeSpot.name}
                    style={{ width: '100%', height: 228, objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div className="manifest-grid">
                    <div className="manifest-row">
                      <span className="muted">分发通道</span>
                      <span className="tag-chip tag-chip-accent">
                        {activeVer?.file_path ? '服务器直链 + SHA-256' : '外链 / 待上传本地安装包'}
                      </span>
                    </div>
                    <div className="manifest-row">
                      <span className="muted">目标平台</span>
                      <span className="mono" style={{ color: 'var(--text-primary)' }}>
                        {activeVer?.platform || activeSpot.platforms.join(' / ') || 'Multi-platform'}
                      </span>
                    </div>
                    <div className="manifest-row">
                      <span className="muted">安装包体积</span>
                      <span className="mono tabular" style={{ color: 'var(--text-primary)' }}>
                        {activeVer?.file_size ? formatBytes(activeVer.file_size) : '—'}
                      </span>
                    </div>
                    <div className="manifest-row">
                      <span className="muted">SHA-256</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span
                          className="mono"
                          style={{
                            color: 'var(--text-secondary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            maxWidth: 210,
                          }}
                          title={activeVer?.sha256 || undefined}
                        >
                          {activeVer?.sha256 || 'CNG 自动生成'}
                        </span>
                        {activeVer?.sha256 && (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 24, height: 24 }}
                            onClick={() => handleCopySha(activeVer.sha256)}
                            title="复制 SHA-256"
                            aria-label="复制 SHA-256"
                          >
                            {copiedSha ? <Check size={11} style={{ color: 'var(--success)' }} /> : <Copy size={11} />}
                          </button>
                        )}
                      </div>
                    </div>
                    {activeVer?.changelog && (
                      <div
                        style={{
                          paddingTop: 12,
                          borderTop: '1px solid var(--hairline)',
                          fontSize: 12.5,
                          color: 'var(--text-muted)',
                          whiteSpace: 'pre-line',
                          lineHeight: 1.6,
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {activeVer.changelog}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </BentoCard>
        </section>
      )}

      {/* 3. Open-Canvas Two-Column Editorial Split: Projects & Writing */}
      <section className="home-editorial-split reveal reveal-2">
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
              projects.slice(0, 5).map((p) => (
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
                    {p.url && (
                      p.url.startsWith('http') ? (
                        <a href={p.url} target="_blank" rel="noreferrer" className="icon-btn" title="访问项目" aria-label={`访问 ${p.name}`}>
                          <ExternalLink size={14} />
                        </a>
                      ) : (
                        <Link to={p.url} className="icon-btn" title="查看详情" aria-label={`查看 ${p.name}`}>
                          <ArrowRight size={14} />
                        </Link>
                      )
                    )}
                  </div>
                </div>
              ))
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

      {/* 4. Architectural Proof & Connect Strip */}
      <section className="proof-strip reveal reveal-3">
        <div className="proof-tile">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Cpu size={16} style={{ color: 'var(--accent)' }} />
              <span className="eyebrow">Systems Proof</span>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 650 }}>自研 C++20 服务端驱动</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>
              运行在 2核2G4M Windows 服务器：原生 C++20 + SQLite WAL，常驻内存约 7 MB，支持 HTTP Range 断点续传与令牌桶限速。
            </p>
          </div>
          <Link to="/about" className="text-link" style={{ color: 'var(--accent)' }}>
            架构与简历 <ArrowRight size={13} />
          </Link>
        </div>

        <div className="proof-tile">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <ShieldCheck size={16} style={{ color: 'var(--success)' }} />
              <span className="eyebrow">Integrity</span>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 650 }}>软件校验与混合分发</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>
              所有上传安装包均由 Windows CNG 实时生成 SHA-256 指纹，支持服务器直链下载与 GitHub Releases / 网盘外链分流。
            </p>
          </div>
          <Link to="/software" className="text-link" style={{ color: 'var(--accent)' }}>
            进入软件库 <ArrowRight size={13} />
          </Link>
        </div>

        <div className="proof-tile">
          <div>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Connect</div>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 650 }}>交流技术或沟通合作</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>
              欢迎查阅开源代码、提交软件反馈，或在留言板直接联系我。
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
