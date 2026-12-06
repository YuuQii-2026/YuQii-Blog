import React from 'react';
import { ArrowUpRight, Github, Mail, Rss } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MarkdownView } from '../components/MarkdownView';

export const AboutPage: React.FC = () => {
  const { siteData } = useApp();
  const site = siteData?.site || {};
  const ownerName = site.owner_name || 'YuQii';
  const ownerRole = site.owner_role || 'Systems & Full-Stack Engineer';
  const githubUrl = site.github_url || 'https://github.com/YuuQii-2026';
  const email = site.email || '';
  const stacks = (site.tech_stack || 'C++,Windows 驱动,Java,Python,Node.js,Flutter')
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="prose-reading reveal" style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <header className="page-header" style={{ marginBottom: 0, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div className="hero-avatar" style={{ width: 68, height: 68, borderRadius: 18, fontSize: 22 }}>
            {site.owner_avatar ? (
              <img src={site.owner_avatar} alt={ownerName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (ownerName.replace(/[^A-Z]/g, '').length >= 2 ? ownerName.replace(/[^A-Z]/g, '') : ownerName).slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="display-title" style={{ fontSize: 30 }}>{ownerName}</h1>
            <div className="mono" style={{ fontSize: 13, color: 'var(--accent)', marginTop: 4 }}>{ownerRole}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a href={githubUrl} target="_blank" rel="noreferrer" className="glass-btn glass-btn-primary">
            <Github size={15} /> GitHub <ArrowUpRight size={13} />
          </a>
          {email && (
            <a href={`mailto:${email}`} className="glass-btn">
              <Mail size={15} /> 邮箱
            </a>
          )}
          <a href="/rss.xml" target="_blank" rel="noreferrer" className="glass-btn">
            <Rss size={15} /> RSS
          </a>
        </div>
      </header>

      {(site.owner_bio || site.site_subtitle) && (
        <p className="secondary" style={{ margin: 0, fontSize: 16, lineHeight: 1.75 }}>
          {site.owner_bio || site.site_subtitle}
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
        {stacks.map((s) => (
          <span key={s} className="tag-chip">{s}</span>
        ))}
      </div>

      {site.about_markdown && (
        <div className="glass-panel" style={{ padding: '30px clamp(20px, 4vw, 34px)' }}>
          <MarkdownView content={site.about_markdown} />
        </div>
      )}
    </div>
  );
};
