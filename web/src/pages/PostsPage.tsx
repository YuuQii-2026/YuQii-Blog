import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Eye, Pin, Search, X } from 'lucide-react';
import { api, formatDate, PostItem } from '../api/client';
import { BentoCard } from '../components/BentoCard';

export const PostsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<PostItem[]>([]);
  const [categories, setCategories] = useState<{ name: string; count: number }[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [qInput, setQInput] = useState(searchParams.get('q') || '');

  const category = searchParams.get('category') || '';
  const tag = searchParams.get('tag') || '';
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || '1') || 1;
  const pageSize = 8;

  useEffect(() => {
    setQInput(q);
  }, [q]);

  useEffect(() => {
    setLoading(true);
    api
      .getPosts({ category, tag, q, page, page_size: pageSize })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setCategories(res.categories || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [category, tag, q, page]);

  const setFilter = (next: Record<string, string>) => {
    const sp = new URLSearchParams(searchParams);
    Object.entries(next).forEach(([k, v]) => {
      if (v) sp.set(k, v);
      else sp.delete(k);
    });
    sp.set('page', '1');
    setSearchParams(sp);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(category || tag || q);

  return (
    <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div className="page-header-copy">
          <div className="eyebrow">Writing</div>
          <h1 className="page-title">技术文章与工程笔记</h1>
          <p className="page-lead">
            记录 Windows 内核与驱动开发、音视频通信、服务端架构与跨端工程实践。共{' '}
            <span className="mono tabular" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{total}</span> 篇。
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFilter({ q: qInput.trim() });
          }}
          className="search-input-wrap"
        >
          <Search size={15} className="search-icon" />
          <input
            className="glass-input"
            placeholder="搜索标题或正文..."
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
          />
        </form>
      </header>

      {/* Category & Tag Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          className={`glass-pill ${!category && !tag ? 'active' : ''}`}
          onClick={() => setFilter({ category: '', tag: '' })}
        >
          全部
        </button>
        {categories.map((c) => (
          <button
            type="button"
            key={c.name}
            className={`glass-pill ${category === c.name ? 'active' : ''}`}
            onClick={() => setFilter({ category: c.name, tag: '' })}
          >
            {c.name}
            <span className="mono tabular" style={{ opacity: 0.7, fontSize: 11 }}>{c.count}</span>
          </button>
        ))}
        {tag && (
          <button type="button" className="glass-pill active" onClick={() => setFilter({ tag: '' })}>
            #{tag} <X size={12} />
          </button>
        )}
        {q && (
          <button type="button" className="glass-pill active" onClick={() => setFilter({ q: '' })}>
            搜索: {q} <X size={12} />
          </button>
        )}
      </div>

      {/* Article Grid */}
      {loading ? (
        <div className="grid-2">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="skeleton" style={{ width: '42%', height: 18 }} />
              <div className="skeleton" style={{ width: '88%', height: 24 }} />
              <div className="skeleton" style={{ width: '100%', height: 42 }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={24} className="muted" />
          <div style={{ fontWeight: 600, fontSize: 15 }}>没有找到匹配的文章</div>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            {hasFilters ? '尝试切换分类或清除搜索关键词。' : '站长还没有发布公开文章。'}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="glass-btn"
              style={{ marginTop: 6 }}
              onClick={() => {
                setQInput('');
                setFilter({ category: '', tag: '', q: '' });
              }}
            >
              重置筛选
            </button>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {items.map((post) => (
            <Link key={post.id} to={`/posts/${post.slug}`} style={{ display: 'contents' }}>
              <BentoCard interactive style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span className="tag-chip tag-chip-accent">{post.category}</span>
                      {post.is_pinned && (
                        <span className="tag-chip">
                          <Pin size={10} /> 置顶
                        </span>
                      )}
                    </div>
                    <span className="muted mono tabular" style={{ fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Eye size={12} /> {post.view_count} · {formatDate(post.published_at)}
                    </span>
                  </div>
                  <h2 style={{ margin: '0 0 8px', fontSize: 18.5, fontWeight: 680, letterSpacing: '-0.02em', lineHeight: 1.4 }}>
                    {post.title}
                  </h2>
                  <p
                    className="secondary"
                    style={{
                      margin: 0,
                      fontSize: 14,
                      lineHeight: 1.65,
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {post.summary}
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 12, borderTop: '1px solid var(--hairline)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {post.tags.slice(0, 4).map((t) => (
                      <span key={t} className="muted mono" style={{ fontSize: 11.5 }}>#{t}</span>
                    ))}
                  </div>
                  <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', fontSize: 12.5, flexShrink: 0 }}>
                    阅读 <ArrowRight size={13} style={{ marginLeft: 3 }} />
                  </span>
                </div>
              </BentoCard>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <button
            type="button"
            className="glass-btn"
            disabled={page <= 1}
            onClick={() => {
              const sp = new URLSearchParams(searchParams);
              sp.set('page', String(page - 1));
              setSearchParams(sp);
            }}
          >
            上一页
          </button>
          <span className="mono tabular muted" style={{ fontSize: 13, padding: '0 8px' }}>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            className="glass-btn"
            disabled={page >= totalPages}
            onClick={() => {
              const sp = new URLSearchParams(searchParams);
              sp.set('page', String(page + 1));
              setSearchParams(sp);
            }}
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
};
