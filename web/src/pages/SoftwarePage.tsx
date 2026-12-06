import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Package, Search, ShieldCheck } from 'lucide-react';
import { api, formatBytes, SoftwareItem } from '../api/client';
import { BentoCard } from '../components/BentoCard';

const PLATFORMS = ['全部', 'Windows', 'Android', 'Python', 'C++', 'Flutter', 'Java'];

export const SoftwarePage: React.FC = () => {
  const [items, setItems] = useState<SoftwareItem[]>([]);
  const [platform, setPlatform] = useState('全部');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (nextPlatform = platform, nextQ = q) => {
    setLoading(true);
    api
      .getSoftwareList({
        platform: nextPlatform === '全部' ? '' : nextPlatform,
        q: nextQ.trim(),
        page_size: 40,
      })
      .then((res) => setItems(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(platform, q);
  }, [platform]);

  const hasFilters = platform !== '全部' || Boolean(q.trim());

  return (
    <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div className="page-header-copy">
          <div className="eyebrow">Releases</div>
          <h1 className="page-title">软件发布中心</h1>
          <p className="page-lead">
            自研软件与工具下载，提供 Windows CNG SHA-256 完整性校验、HTTP Range 断点续传直连与多镜像分流。
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(platform, q);
          }}
          className="search-input-wrap"
        >
          <Search size={15} className="search-icon" />
          <input
            className="glass-input"
            placeholder="搜索软件名称..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </form>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <div className="segmented-control" role="tablist" aria-label="平台筛选">
          {PLATFORMS.map((p) => (
            <button
              type="button"
              key={p}
              role="tab"
              aria-selected={platform === p}
              className={`segmented-item ${platform === p ? 'active' : ''}`}
              onClick={() => setPlatform(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid-2">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div className="skeleton" style={{ width: 46, height: 46, borderRadius: 13 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="skeleton" style={{ width: '52%', height: 20 }} />
                  <div className="skeleton" style={{ width: '35%', height: 14 }} />
                </div>
              </div>
              <div className="skeleton" style={{ width: '100%', height: 38 }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <Package size={24} className="muted" />
          <div style={{ fontWeight: 600, fontSize: 15 }}>没有找到匹配的软件</div>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            {hasFilters ? '可以尝试切换平台筛选或清空搜索词。' : '暂未发布公开软件制品。'}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="glass-btn"
              style={{ marginTop: 6 }}
              onClick={() => {
                setQ('');
                setPlatform('全部');
                load('全部', '');
              }}
            >
              重置筛选
            </button>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {items.map((sw) => (
            <Link key={sw.id} to={`/software/${sw.slug}`} style={{ display: 'contents' }}>
              <BentoCard interactive style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
                <div>
                  {sw.cover_url && (
                    <img
                      src={sw.cover_url}
                      alt={sw.name}
                      style={{
                        width: '100%',
                        height: 156,
                        objectFit: 'cover',
                        borderRadius: 12,
                        border: '1px solid var(--border)',
                        marginBottom: 16,
                        display: 'block',
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                      <div className="app-icon-box">
                        {sw.icon_url ? (
                          <img src={sw.icon_url} alt={sw.name} />
                        ) : (
                          sw.name.slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 680, letterSpacing: '-0.02em' }}>{sw.name}</h2>
                        <div className="mono muted" style={{ fontSize: 12, marginTop: 3 }}>
                          {sw.latest_version ? `${sw.latest_version.version} · ${sw.latest_version.platform}` : sw.license}
                        </div>
                      </div>
                    </div>
                    <span className="tag-chip tabular">
                      <Download size={11} /> {sw.total_downloads}
                    </span>
                  </div>

                  <p className="secondary" style={{ margin: '14px 0 0', fontSize: 14, lineHeight: 1.65 }}>
                    {sw.tagline}
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 12, borderTop: '1px solid var(--hairline)', alignItems: 'center' }}>
                  {sw.platforms.map((p) => (
                    <span key={p} className="tag-chip">{p}</span>
                  ))}
                  {sw.latest_version?.file_size ? (
                    <span className="tag-chip tabular">{formatBytes(sw.latest_version.file_size)}</span>
                  ) : null}
                  {sw.latest_version?.sha256 && (
                    <span className="muted mono" style={{ fontSize: 11.5, marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <ShieldCheck size={13} style={{ color: 'var(--success)' }} /> SHA-256
                    </span>
                  )}
                </div>
              </BentoCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
