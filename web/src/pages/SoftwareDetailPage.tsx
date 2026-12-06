import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Github, ShieldCheck } from 'lucide-react';
import { api, formatBytes, formatDate, SoftwareItem, SoftwareVersion } from '../api/client';
import { MarkdownView } from '../components/MarkdownView';
import { CommentSection } from '../components/CommentSection';

export const SoftwareDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [sw, setSw] = useState<SoftwareItem | null>(null);
  const [selected, setSelected] = useState<SoftwareVersion | null>(null);
  const [copiedId, setCopiedId] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setError('');
    setSw(null);
    api
      .getSoftware(slug)
      .then((res) => {
        setSw(res);
        setSelected(res.versions?.[0] || null);
      })
      .catch((e: Error) => setError(e.message));
  }, [slug]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(''), 1600);
    } catch {
      // ignore
    }
  };

  if (error) {
    return (
      <div className="prose-reading">
        <div className="empty-state">
          <div style={{ color: 'var(--danger)', fontWeight: 600 }}>{error}</div>
          <Link to="/software" className="glass-btn" style={{ marginTop: 8 }}>
            <ArrowLeft size={14} /> 返回软件库
          </Link>
        </div>
      </div>
    );
  }

  if (!sw) {
    return (
      <div className="prose-reading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="skeleton" style={{ width: 100, height: 24 }} />
        <div className="skeleton" style={{ width: '65%', height: 48 }} />
        <div className="skeleton" style={{ width: '100%', height: 220 }} />
      </div>
    );
  }

  const versions = sw.versions || [];

  return (
    <div className="prose-reading reveal">
      <div style={{ marginBottom: 20 }}>
        <Link to="/software" className="text-link">
          <ArrowLeft size={14} /> 返回软件发布中心
        </Link>
      </div>

      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'space-between', alignItems: 'center', paddingBottom: 24, borderBottom: '1px solid var(--hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div className="app-icon-box" style={{ width: 58, height: 58, borderRadius: 16, fontSize: 22 }}>
            {sw.icon_url ? <img src={sw.icon_url} alt={sw.name} /> : sw.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="display-title" style={{ fontSize: 'clamp(24px, 3.4vw, 32px)' }}>{sw.name}</h1>
            <p className="secondary" style={{ margin: '6px 0 0', fontSize: 15 }}>{sw.tagline}</p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className="tag-chip">{sw.license || 'MIT'}</span>
          <span className="tag-chip tabular">总下载 {sw.total_downloads}</span>
          {sw.repo_url && (
            <a href={sw.repo_url} target="_blank" rel="noreferrer" className="glass-btn" style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}>
              <Github size={14} /> 源码仓库
            </a>
          )}
        </div>
      </header>

      {sw.cover_url && (
        <img
          src={sw.cover_url}
          alt={sw.name}
          style={{
            width: '100%',
            maxHeight: 380,
            objectFit: 'cover',
            borderRadius: 16,
            border: '1px solid var(--border)',
            marginTop: 24,
            display: 'block',
          }}
        />
      )}

      {/* Version Selector & Release Card */}
      {versions.length > 0 && (
        <section style={{ marginTop: 26 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Release Versions</div>
          <div className="segmented-control">
            {versions.map((v) => (
              <button
                type="button"
                key={v.id}
                className={`segmented-item ${selected?.id === v.id ? 'active' : ''}`}
                onClick={() => setSelected(v)}
              >
                {v.version} · {v.platform}{v.is_latest ? ' (最新)' : ''}
              </button>
            ))}
          </div>
        </section>
      )}

      {selected && (
        <div className="window-frame" style={{ marginTop: 16 }}>
          <div className="window-titlebar">
            <div className="traffic-lights">
              <span />
              <span />
              <span />
            </div>
            <span className="mono" style={{ fontSize: 12 }}>{selected.file_name || `${sw.slug}-${selected.version}`}</span>
            <span className="mono tabular" style={{ fontSize: 11.5 }}>{formatDate(selected.created_at)}</span>
          </div>

          <div style={{ padding: 22 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 680, fontSize: 17 }}>
                  {selected.version} <span className="muted" style={{ fontWeight: 400 }}>· {selected.platform}</span>
                </div>
                <div className="muted mono tabular" style={{ fontSize: 12.5, marginTop: 4 }}>
                  {selected.file_size > 0 ? `${formatBytes(selected.file_size)} · ` : ''}
                  直连 {selected.download_count} / 镜像 {selected.external_hits}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {selected.file_path && (
                  <a
                    href={`/downloads/version/${selected.id}`}
                    className="glass-btn glass-btn-primary"
                    download={selected.file_name || undefined}
                  >
                    <Download size={15} />
                    服务器直链下载
                  </a>
                )}
                {selected.external_links.map((ext, i) => (
                  <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <a
                      href={ext.url}
                      target="_blank"
                      rel="noreferrer"
                      className="glass-btn"
                      onClick={() => api.hitExternal(selected.id).catch(() => {})}
                    >
                      <ExternalLink size={14} />
                      {ext.label || '镜像下载'}
                    </a>
                    {ext.code && (
                      <button
                        type="button"
                        className="glass-pill"
                        onClick={() => copyText(`code-${i}`, ext.code!)}
                      >
                        {copiedId === `code-${i}` ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
                        提取码: {ext.code}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {selected.sha256 && (
              <div
                style={{
                  marginTop: 16,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <ShieldCheck size={15} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  <span className="mono" style={{ fontSize: 12, overflowWrap: 'anywhere', color: 'var(--text-secondary)' }}>
                    SHA-256: {selected.sha256}
                  </span>
                </div>
                <button
                  type="button"
                  className="glass-pill"
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => copyText('sha', selected.sha256)}
                >
                  {copiedId === 'sha' ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
                  {copiedId === 'sha' ? '已复制' : '复制校验码'}
                </button>
              </div>
            )}

            {selected.changelog && (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--hairline)' }}>
                <div className="eyebrow" style={{ marginBottom: 6 }}>Changelog</div>
                <MarkdownView content={selected.changelog} />
              </div>
            )}
          </div>
        </div>
      )}

      {sw.description && (
        <section className="glass-panel" style={{ marginTop: 24, padding: '28px clamp(20px, 4vw, 32px)' }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Documentation</div>
          <h2 className="section-heading" style={{ marginBottom: 14 }}>软件说明</h2>
          <MarkdownView content={sw.description} />
        </section>
      )}

      <CommentSection targetType="software" targetId={sw.id} title="软件反馈与讨论" />
    </div>
  );
};
