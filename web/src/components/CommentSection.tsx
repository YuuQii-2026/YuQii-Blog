import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Lock, LogIn, LogOut, MessageSquare, Send, UserPlus } from 'lucide-react';
import { api, CommentItem, formatDate } from '../api/client';
import { useApp } from '../context/AppContext';

interface Props {
  targetType: 'post' | 'guestbook';
  targetId: number;
  title?: string;
}

export const CommentSection: React.FC<Props> = ({ targetType, targetId, title = '评论交流' }) => {
  const { currentUser, openAuthModal, logout } = useApp();
  const [items, setItems] = useState<CommentItem[]>([]);
  const [authorEmail, setAuthorEmail] = useState('');
  const [authorUrl, setAuthorUrl] = useState('');
  const [content, setContent] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.getComments(targetType, targetId);
      setItems(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, [targetType, targetId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    if (!content.trim()) {
      setError('请填写留言内容');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.postComment({
        target_type: targetType,
        target_id: targetId,
        author_email: authorEmail.trim(),
        author_url: authorUrl.trim(),
        content: content.trim(),
        website_hp: hp,
      });
      setContent('');
      if (created.status === 'approved') {
        setNotice('发表成功');
        await load();
      } else {
        setNotice('已提交，将在站长审核通过后展示');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="glass-panel" style={{ marginTop: 26 }}>
      <div className="section-header" style={{ marginBottom: 18 }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 680 }}>
          <MessageSquare size={16} style={{ color: 'var(--accent)' }} />
          {title}
          <span className="mono tabular muted" style={{ fontSize: 13, fontWeight: 500 }}>({items.length})</span>
        </h3>
      </div>

      {!currentUser ? (
        <div
          style={{
            padding: '24px 20px',
            marginBottom: 24,
            borderRadius: 14,
            border: '1px dashed var(--border-strong)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="comment-avatar" style={{ width: 36, height: 36 }}>
              <Lock size={15} className="muted" />
            </div>
            <div>
              <div style={{ fontWeight: 620, fontSize: 14.5 }}>请先登录后发表留言</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                登录后即可参与文章讨论与留言板交流，支持随时注册访客账号。
              </div>
            </div>
          </div>
          <div className="comment-login-actions" style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="glass-btn glass-btn-primary" onClick={() => openAuthModal('login')}>
              <LogIn size={14} /> 登录
            </button>
            <button type="button" className="glass-btn" onClick={() => openAuthModal('register')}>
              <UserPlus size={14} /> 注册账号
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <div className="comment-avatar" style={{ width: 26, height: 26, fontSize: 11 }}>
                {currentUser.username.slice(0, 1).toUpperCase()}
              </div>
              <span className="muted">当前登录：</span>
              <strong style={{ fontWeight: 620 }}>{currentUser.username}</strong>
            </div>
            <button type="button" className="glass-pill" style={{ padding: '4px 10px', fontSize: 12 }} onClick={logout}>
              <LogOut size={12} /> 退出登录
            </button>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <input
              className="glass-input"
              placeholder="邮箱（选填，不公开）"
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
            />
            <input
              className="glass-input"
              placeholder="GitHub / 个人网站（选填）"
              value={authorUrl}
              onChange={(e) => setAuthorUrl(e.target.value)}
            />
          </div>
          <input
            type="text"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            style={{ display: 'none' }}
            tabIndex={-1}
            autoComplete="off"
          />
          <textarea
            className="glass-textarea"
            placeholder="欢迎交流技术问题、文章讨论或合作联系..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={2000}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontSize: 13 }}>
              {error && <span style={{ color: 'var(--danger)' }}>{error}</span>}
              {notice && <span style={{ color: 'var(--success)' }}>{notice}</span>}
              {!error && !notice && (
                <span className="muted mono tabular" style={{ fontSize: 11.5 }}>{content.length} / 2000</span>
              )}
            </div>
            <button type="submit" className="glass-btn glass-btn-primary" disabled={submitting}>
              <Send size={14} />
              {submitting ? '提交中...' : '发送留言'}
            </button>
          </div>
        </form>
      )}

      <div className="editorial-list" style={{ borderTop: '1px solid var(--hairline)', paddingTop: 6 }}>
        {items.length === 0 ? (
          <p className="muted" style={{ margin: '14px 0 4px', fontSize: 13.5, textAlign: 'center' }}>
            还没有留言，欢迎登录后写下第一条。
          </p>
        ) : (
          items.map((c) => (
            <div key={c.id} className="editorial-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="comment-avatar">{c.author_name.slice(0, 1).toUpperCase()}</div>
                  <strong style={{ fontSize: 14, fontWeight: 620 }}>{c.author_name}</strong>
                  {c.author_url && (
                    <a
                      href={c.author_url.startsWith('http') ? c.author_url : `https://${c.author_url}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tag-chip"
                      style={{ fontSize: 11 }}
                    >
                      主页 <ArrowUpRight size={11} />
                    </a>
                  )}
                </div>
                <span className="muted mono tabular" style={{ fontSize: 11.5 }}>{formatDate(c.created_at)}</span>
              </div>
              <p className="comment-body">
                {c.content}
              </p>
              {c.admin_reply && (
                <div className="admin-reply-box comment-reply">
                  <strong style={{ color: 'var(--accent)', fontSize: 13 }}>YuQii 回复：</strong>
                  <span style={{ color: 'var(--text-primary)' }}>{c.admin_reply}</span>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
};
