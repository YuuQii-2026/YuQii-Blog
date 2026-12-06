import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, FolderGit2, Github, Link2 } from 'lucide-react';
import { api, FriendLinkItem, ProjectItem } from '../api/client';
import { BentoCard } from '../components/BentoCard';
import { useApp } from '../context/AppContext';

export const ProjectsPage: React.FC = () => {
  const { siteData } = useApp();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [links, setLinks] = useState<FriendLinkItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.getProjects().then((r) => setProjects(r.items)),
      api.getLinks().then((r) => setLinks(r.items)),
    ]).finally(() => setLoading(false));
  }, []);

  const githubUrl = siteData?.site?.github_url || 'https://github.com/YuuQii-2026';

  return (
    <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div className="page-header-copy">
          <div className="eyebrow">Portfolio &amp; Open Source</div>
          <h1 className="page-title">开源项目与工程作品集</h1>
          <p className="page-lead">
            涵盖 C++ / Windows 驱动、音视频通信、Java / Python / Node.js 服务端与 Flutter 跨端实践。
          </p>
        </div>
        <a href={githubUrl} target="_blank" rel="noreferrer" className="glass-btn glass-btn-primary">
          <Github size={15} />
          GitHub 主页
          <ArrowUpRight size={14} />
        </a>
      </header>

      {loading ? (
        <div className="grid-2">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="skeleton" style={{ width: '32%', height: 16 }} />
              <div className="skeleton" style={{ width: '64%', height: 24 }} />
              <div className="skeleton" style={{ width: '100%', height: 48 }} />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <FolderGit2 size={24} className="muted" />
          <div style={{ fontWeight: 600, fontSize: 15 }}>暂无公开项目</div>
        </div>
      ) : (
        <div className="grid-2">
          {projects.map((p) => (
            <BentoCard key={p.id} interactive style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                  <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <FolderGit2 size={13} style={{ color: 'var(--accent)' }} /> Project
                  </span>
                </div>
                <h2 style={{ margin: '0 0 8px', fontSize: 19, fontWeight: 680, letterSpacing: '-0.02em' }}>{p.name}</h2>
                <p className="secondary" style={{ margin: 0, fontSize: 14, lineHeight: 1.68 }}>{p.description}</p>
              </div>

              <div>
                {p.tags.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                    {p.tags.map((t) => (
                      <span key={t} className="tag-chip">{t}</span>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 14, borderTop: '1px solid var(--hairline)' }}>
                  {p.repo_url && (
                    <a href={p.repo_url} target="_blank" rel="noreferrer" className="glass-btn" style={{ height: 34, padding: '0 13px', fontSize: 13 }}>
                      <Github size={14} /> GitHub 源码 <ArrowUpRight size={12} className="muted" />
                    </a>
                  )}
                  {p.url && !p.url.startsWith('/software') && (
                    p.url.startsWith('http') ? (
                      <a href={p.url} target="_blank" rel="noreferrer" className="glass-btn" style={{ height: 34, padding: '0 13px', fontSize: 13 }}>
                        在线访问 <ArrowUpRight size={12} className="muted" />
                      </a>
                    ) : (
                      <Link to={p.url} className="glass-btn" style={{ height: 34, padding: '0 13px', fontSize: 13 }}>
                        查看详情 <ArrowRight size={13} />
                      </Link>
                    )
                  )}
                </div>
              </div>
            </BentoCard>
          ))}
        </div>
      )}

      {links.length > 0 && (
        <section>
          <div className="section-header">
            <div>
              <div className="eyebrow">Directory</div>
              <h2 className="section-heading" style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link2 size={17} style={{ color: 'var(--accent)' }} /> 常用入口与友链
              </h2>
            </div>
          </div>
          <div className="grid-3">
            {links.map((l) => (
              <a
                key={l.id}
                href={l.url}
                target={l.url.startsWith('http') ? '_blank' : undefined}
                rel="noreferrer"
                className="bento-card interactive"
                style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 13, borderRadius: 16 }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    fontSize: 14,
                    flexShrink: 0,
                    overflow: 'hidden',
                  }}
                >
                  {l.avatar_url ? (
                    <img src={l.avatar_url} alt={l.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    l.name.slice(0, 1).toUpperCase()
                  )}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 620, fontSize: 14.5 }}>{l.name}</div>
                  <div className="muted" style={{ fontSize: 12.5, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {l.description || l.url}
                  </div>
                </div>
                <ArrowUpRight size={14} className="muted" style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
