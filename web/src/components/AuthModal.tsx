import React, { useEffect, useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { api, setStoredToken } from '../api/client';
import { useApp } from '../context/AppContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, authModalMode, closeAuthModal, setCurrentUser } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setError('');
      setPassword('');
      setConfirmPw('');
    }
  }, [authModalOpen, authModalMode]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const uname = username.trim();
    if (uname.length < 2 || uname.length > 32) {
      setError('用户名长度需在 2-32 字符之间');
      return;
    }
    if (password.length < 6) {
      setError('密码长度不能少于 6 位');
      return;
    }
    if (mode === 'register' && password !== confirmPw) {
      setError('两次输入的密码不一致');
      return;
    }
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.register(uname, password)
          : await api.login(uname, password);
      setStoredToken(res.token);
      setCurrentUser(res.user);
      setUsername('');
      setPassword('');
      setConfirmPw('');
      closeAuthModal();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeAuthModal} role="dialog" aria-modal="true" aria-label="账号登录与注册">
      <div className="command-dialog" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 18px', borderBottom: '1px solid var(--hairline)' }}>
          <div className="segmented-control" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`segmented-item ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              登录
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`segmented-item ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              注册账号
            </button>
          </div>
          <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={closeAuthModal} aria-label="关闭">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {mode === 'login' ? '欢迎回来' : '创建访客账号'}
            </h2>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.55 }}>
              {mode === 'login'
                ? '登录后即可在文章评论区与留言板发表内容。'
                : '注册一个简短的用户名即可参与文章讨论与留言交流。'}
            </p>
          </div>

          <input
            autoFocus
            className="glass-input"
            placeholder="用户名（2-32字符）"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={32}
            autoComplete="username"
          />
          <input
            className="glass-input"
            type="password"
            placeholder="密码（至少6位）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={128}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
          {mode === 'register' && (
            <input
              className="glass-input"
              type="password"
              placeholder="确认密码"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              maxLength={128}
              autoComplete="new-password"
            />
          )}

          {error && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>}

          <button type="submit" className="glass-btn glass-btn-primary" style={{ marginTop: 4 }} disabled={submitting}>
            {mode === 'login' ? <LogIn size={15} /> : <UserPlus size={15} />}
            {submitting ? '请稍候...' : mode === 'login' ? '立即登录' : '注册并登录'}
          </button>
        </form>
      </div>
    </div>
  );
};
