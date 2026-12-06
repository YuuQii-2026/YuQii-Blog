import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Eye, List, Tag } from 'lucide-react';
import { api, formatDate, PostItem } from '../api/client';
import { extractHeadings, MarkdownView } from '../components/MarkdownView';
import { CommentSection } from '../components/CommentSection';

function estimateReadingMinutes(markdown: string): number {
  if (!markdown) return 1;
  const plain = markdown.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`_\-[\]()]/g, ' ');
  const cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (plain.replace(/[\u4e00-\u9fff]/g, ' ').match(/[a-zA-Z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil((cjk + latin) / 360));
}

export const PostDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<PostItem | null>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    if (!slug) return;
    setError('');
    setPost(null);
    api
      .getPost(slug)
      .then(setPost)
      .catch((e: Error) => setError(e.message));
  }, [slug]);

  const headings = useMemo(() => extractHeadings(post?.content || ''), [post?.content]);
  const readMinutes = useMemo(() => estimateReadingMinutes(post?.content || ''), [post?.content]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      if (scrollable > 0) {
        setProgress(Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)));
      }
      if (headings.length > 0) {
        let current = headings[0].id;
        for (const h of headings) {
          const el = document.getElementById(h.id);
          if (el && el.getBoundingClientRect().top <= 128) {
            current = h.id;
          }
        }
        setActiveId(current);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [headings]);

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  if (error) {
    return (
      <div className="prose-reading">
        <div className="empty-state">
          <div style={{ color: 'var(--danger)', fontWeight: 600 }}>{error}</div>
          <Link to="/posts" className="glass-btn" style={{ marginTop: 8 }}>
            <ArrowLeft size={14} /> 返回文章列表
          </Link>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="prose-reading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="skeleton" style={{ width: 110, height: 28 }} />
        <div className="skeleton" style={{ width: '78%', height: 40 }} />
        <div className="skeleton" style={{ width: '50%', height: 20 }} />
        <div className="skeleton" style={{ width: '100%', height: 280, marginTop: 12 }} />
      </div>
    );
  }

  const hasToc = headings.length > 1;

  return (
    <>
      <div className="reading-progress" aria-hidden="true">
        <div className="reading-progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className={`article-layout reveal ${hasToc ? '' : 'no-toc'}`}>
        <article style={{ minWidth: 0 }}>
          <div style={{ marginBottom: 20 }}>
            <Link to="/posts" className="text-link">
              <ArrowLeft size={14} /> 返回文章列表
            </Link>
          </div>

          <header style={{ paddingBottom: 24, marginBottom: 28, borderBottom: '1px solid var(--hairline)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 14 }}>
              <Link to={`/posts?category=${encodeURIComponent(post.category)}`} className="tag-chip tag-chip-accent">
                {post.category}
              </Link>
              <span className="muted mono tabular" style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={13} /> {formatDate(post.published_at)}
              </span>
              <span className="muted mono tabular" style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Clock size={13} /> 约 {readMinutes} 分钟阅读
              </span>
              <span className="muted mono tabular" style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Eye size={13} /> {post.view_count} 阅读
              </span>
            </div>

            <h1 className="display-title" style={{ fontSize: 'clamp(26px, 3.8vw, 38px)' }}>
              {post.title}
            </h1>

            {post.summary && (
              <p className="secondary" style={{ margin: '14px 0 0', fontSize: 16, lineHeight: 1.7 }}>
                {post.summary}
              </p>
            )}
          </header>

          {post.cover_url && (
            <img
              src={post.cover_url}
              alt={post.title}
              style={{
                width: '100%',
                maxHeight: 380,
                objectFit: 'cover',
                borderRadius: 16,
                border: '1px solid var(--border)',
                marginBottom: 26,
                display: 'block',
              }}
            />
          )}

          {hasToc && (
            <div className="toc-mobile">
              <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <List size={13} /> 目录
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {headings.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    className={`glass-pill ${activeId === h.id ? 'active' : ''}`}
                    style={{ padding: '3px 10px', fontSize: 12 }}
                    onClick={() => scrollToHeading(h.id)}
                  >
                    {h.text}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="glass-panel" style={{ padding: '32px clamp(20px, 4vw, 36px)' }}>
            <MarkdownView content={post.content || ''} />

            {post.tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--hairline)' }}>
                <Tag size={14} className="muted" />
                {post.tags.map((t) => (
                  <Link key={t} to={`/posts?tag=${encodeURIComponent(t)}`} className="glass-pill" style={{ padding: '3px 10px', fontSize: 12 }}>
                    #{t}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <CommentSection targetType="post" targetId={post.id} title="文章评论" />
        </article>

        {hasToc && (
          <aside className="toc-sidebar" aria-label="文章目录">
            <div className="eyebrow">On This Page</div>
            <nav className="toc-list">
              {headings.map((h) => (
                <a
                  key={h.id}
                  href={`#${h.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToHeading(h.id);
                  }}
                  className={`toc-link ${h.level === 3 ? 'level-3' : ''} ${activeId === h.id ? 'active' : ''}`}
                  title={h.text}
                >
                  {h.text}
                </a>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </>
  );
};
