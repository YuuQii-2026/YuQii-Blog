import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Edit3,
  FileUp,
  ImagePlus,
  LogOut,
  Plus,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  api,
  CommentItem,
  formatBytes,
  formatDate,
  FriendLinkItem,
  PostItem,
  ProjectItem,
  setStoredToken,
} from '../api/client';
import { useApp } from '../context/AppContext';
import { MarkdownView } from '../components/MarkdownView';
import { BentoCard } from '../components/BentoCard';

type TabKey = 'overview' | 'posts' | 'comments' | 'portfolio' | 'settings';

export const AdminPage: React.FC = () => {
  const { currentUser, adminUser, setCurrentUser, logout, refreshSite } = useApp();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [tab, setTab] = useState<TabKey>('overview');
  const [toast, setToast] = useState('');

  // Overview
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);

  // Posts
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [editingPost, setEditingPost] = useState<Partial<PostItem> | null>(null);
  const [postTagsText, setPostTagsText] = useState('');
  const [imgUploading, setImgUploading] = useState(false);

  // Comments
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentFilter, setCommentFilter] = useState('pending');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Portfolio
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [links, setLinks] = useState<FriendLinkItem[]>([]);
  const [newProj, setNewProj] = useState({ name: '', description: '', url: '', repo_url: '', tags: '' });
  const [newLink, setNewLink] = useState({ name: '', url: '', description: '' });

  // Settings & Password
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', new_username: '' });

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const loadTabData = async (t: TabKey) => {
    if (!adminUser) return;
    try {
      if (t === 'overview') {
        setStats(await api.getAdminStats());
      } else if (t === 'posts') {
        const res = await api.getAdminPosts();
        setPosts(res.items);
      } else if (t === 'comments') {
        const res = await api.getAdminComments(commentFilter);
        setComments(res.items);
      } else if (t === 'portfolio') {
        const [p, l] = await Promise.all([api.getProjects(), api.getLinks()]);
        setProjects(p.items);
        setLinks(l.items);
      } else if (t === 'settings') {
        const s = await api.getSettings();
        setSettings(s.settings);
      }
    } catch (e) {
      flash((e as Error).message);
    }
  };

  useEffect(() => {
    if (adminUser) loadTabData(tab);
  }, [adminUser, tab, commentFilter]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    try {
      const res = await api.login(username.trim(), password);
      if (res.user.role !== 'admin') {
        setLoginErr('该账号不是管理员，无法进入管理后台');
        return;
      }
      setStoredToken(res.token);
      setCurrentUser(res.user);
      setPassword('');
    } catch (err) {
      setLoginErr((err as Error).message);
    }
  };

  if (!adminUser) {
    return (
      <div style={{ maxWidth: 420, margin: '48px auto' }}>
        <BentoCard span="col-12">
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="eyebrow">Admin Console</div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 720, letterSpacing: '-0.025em' }}>管理员登录</h1>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>
              {currentUser
                ? `当前已登录普通访客账号「${currentUser.username}」，请使用管理员账号重新验证。`
                : '请输入管理员账号与密码以进入站点后台。'}
            </p>
            <input
              className="glass-input"
              placeholder="管理员用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
            <input
              className="glass-input"
              type="password"
              placeholder="密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            {loginErr && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{loginErr}</div>}
            <button type="submit" className="glass-btn glass-btn-primary">登录管理后台</button>
          </form>
        </BentoCard>
      </div>
    );
  }

  const savePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    const payload: Partial<PostItem> = {
      ...editingPost,
      tags: postTagsText
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingPost.id) {
        await api.updatePost(editingPost.id, payload);
        flash('文章已更新');
      } else {
        await api.createPost(payload);
        flash('文章已发布');
      }
      setEditingPost(null);
      await loadTabData('posts');
      refreshSite();
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const uploadMarkdownImage = async (file: File) => {
    setImgUploading(true);
    try {
      const res = await api.uploadRawFile(file, 'media');
      setEditingPost((prev) =>
        prev ? { ...prev, content: `${prev.content || ''}\n\n![${res.file_name}](${res.url})\n` } : prev
      );
      flash('图片已上传并插入正文');
    } catch (err) {
      flash((err as Error).message);
    } finally {
      setImgUploading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel glass-panel-compact" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              ['overview', '概览'],
              ['posts', '文章管理'],
              ['comments', '评论审核'],
              ['portfolio', '项目与友链'],
              ['settings', '名片与设置'],
            ] as [TabKey, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              className={`glass-pill ${tab === k ? 'active' : ''}`}
              onClick={() => setTab(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {toast && <span className="tag-chip">{toast}</span>}
          <button className="glass-btn" onClick={logout}>
            <LogOut size={14} /> 退出 ({adminUser.username})
          </button>
        </div>
      </div>

      {tab === 'overview' && stats && (
        <div className="grid-3">
          <BentoCard>
            <div className="muted" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Cpu size={14} style={{ color: 'var(--accent)' }} /> C++ 后端常驻内存
            </div>
            <div className="tabular" style={{ fontSize: 30, fontWeight: 800, marginTop: 6 }}>{String(stats.memory_mb ?? 0)} MB</div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>运行时长 {String(stats.uptime_sec ?? 0)} 秒</div>
          </BentoCard>
          <BentoCard>
            <div className="muted" style={{ fontSize: 13 }}>文章 / 项目 / 友链</div>
            <div className="tabular" style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
              {String(stats.posts_published ?? 0)} / {String(stats.projects_total ?? 0)} / {String(stats.links_total ?? 0)}
            </div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>文章总数（含草稿）{String(stats.posts_total ?? 0)}</div>
          </BentoCard>
          <BentoCard>
            <div className="muted" style={{ fontSize: 13 }}>待审评论 / 媒体占用</div>
            <div className="tabular" style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
              {String(stats.pending_comments ?? 0)} 条待审
            </div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
              已通过 {String(stats.approved_comments ?? 0)} 条 · 媒体 {formatBytes(Number(stats.media_storage_bytes ?? 0))}
            </div>
          </BentoCard>
        </div>
      )}

      {tab === 'posts' && (
        <div className="glass-panel">
          {!editingPost ? (
            <>
              <div className="section-header">
                <h2 className="section-heading">全部文章 ({posts.length})</h2>
                <button
                  className="glass-btn glass-btn-primary"
                  onClick={() => {
                    setEditingPost({
                      title: '',
                      slug: '',
                      category: '系统工程',
                      summary: '',
                      content: '# 新文章\n\n在这里开始写作...',
                      is_pinned: false,
                      is_published: true,
                    });
                    setPostTagsText('');
                  }}
                >
                  <Plus size={15} /> 写新文章
                </button>
              </div>
              <div className="editorial-list">
                {posts.map((p) => (
                  <div key={p.id} className="editorial-row">
                    <div>
                      <div style={{ fontWeight: 700 }}>
                        {p.title}{' '}
                        {!p.is_published && <span className="tag-chip">草稿</span>}
                        {p.is_pinned && <span className="tag-chip">置顶</span>}
                      </div>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                        /{p.slug} · {p.category} · 阅读 {p.view_count} · {formatDate(p.published_at)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="glass-btn"
                        onClick={() => {
                          setEditingPost(p);
                          setPostTagsText((p.tags || []).join(', '));
                        }}
                      >
                        <Edit3 size={14} /> 编辑
                      </button>
                      <button
                        className="glass-btn glass-btn-danger"
                        onClick={async () => {
                          if (!confirm(`确定删除《${p.title}》？`)) return;
                          await api.deletePost(p.id);
                          flash('已删除');
                          loadTabData('posts');
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <form onSubmit={savePost} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="section-header">
                <h2 className="section-heading">{editingPost.id ? '编辑文章' : '新建文章'}</h2>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="glass-btn" onClick={() => setEditingPost(null)}>取消</button>
                  <button type="submit" className="glass-btn glass-btn-primary">
                    <Save size={14} /> 保存文章
                  </button>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <input
                  className="glass-input"
                  placeholder="文章标题 *"
                  value={editingPost.title || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  required
                />
                <input
                  className="glass-input"
                  placeholder="URL Slug（留空自动生成）"
                  value={editingPost.slug || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                />
                <input
                  className="glass-input"
                  placeholder="分类（例如：Windows 驱动）"
                  value={editingPost.category || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                />
                <input
                  className="glass-input"
                  placeholder="标签（逗号分隔，例如：C++, WDK）"
                  value={postTagsText}
                  onChange={(e) => setPostTagsText(e.target.value)}
                />
              </div>
              <input
                className="glass-input"
                placeholder="摘要"
                value={editingPost.summary || ''}
                onChange={(e) => setEditingPost({ ...editingPost, summary: e.target.value })}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editingPost.is_published ?? true}
                    onChange={(e) => setEditingPost({ ...editingPost, is_published: e.target.checked })}
                  />
                  公开发布
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editingPost.is_pinned ?? false}
                    onChange={(e) => setEditingPost({ ...editingPost, is_pinned: e.target.checked })}
                  />
                  置顶文章
                </label>
                <label className="glass-pill" style={{ cursor: 'pointer' }}>
                  <FileUp size={14} />
                  {imgUploading ? '上传中...' : '上传插图到正文'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadMarkdownImage(f);
                    }}
                  />
                </label>
              </div>

              <div className="grid-2" style={{ gap: 14 }}>
                <textarea
                  className="glass-textarea"
                  style={{ minHeight: 380, fontFamily: 'var(--font-mono)', fontSize: 13.5 }}
                  value={editingPost.content || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                />
                <div className="window-frame" style={{ padding: 18, minHeight: 380, maxHeight: 460, overflowY: 'auto' }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>LIVE PREVIEW</div>
                  <MarkdownView content={editingPost.content || ''} />
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'comments' && (
        <div className="glass-panel">
          <div className="section-header">
            <h2 className="section-heading">评论与留言审核</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                ['pending', '待审核'],
                ['approved', '已通过'],
                ['rejected', '已拒绝'],
                ['all', '全部'],
              ].map(([k, l]) => (
                <button
                  key={k}
                  className={`glass-pill ${commentFilter === k ? 'active' : ''}`}
                  onClick={() => setCommentFilter(k)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="editorial-list">
            {comments.map((c) => (
              <div key={c.id} className="editorial-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{c.author_name}</strong>{' '}
                    <span className="tag-chip">{c.target_type} #{c.target_id}</span>{' '}
                    <span className="tag-chip">{c.status}</span>
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>{c.ip_address} · {formatDate(c.created_at)}</span>
                </div>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.content}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <input
                    className="glass-input"
                    style={{ flex: '1 1 220px' }}
                    placeholder="输入站长回复..."
                    value={replyDrafts[c.id] ?? c.admin_reply ?? ''}
                    onChange={(e) => setReplyDrafts({ ...replyDrafts, [c.id]: e.target.value })}
                  />
                  <button
                    className="glass-btn"
                    onClick={async () => {
                      await api.updateComment(c.id, { status: 'approved', admin_reply: replyDrafts[c.id] ?? c.admin_reply });
                      flash('已审核通过');
                      loadTabData('comments');
                    }}
                  >
                    <CheckCircle2 size={14} style={{ color: 'var(--success)' }} /> 通过并回复
                  </button>
                  <button
                    className="glass-btn"
                    onClick={async () => {
                      await api.updateComment(c.id, { status: 'rejected' });
                      flash('已拒绝');
                      loadTabData('comments');
                    }}
                  >
                    <XCircle size={14} style={{ color: 'var(--warning)' }} /> 拒绝
                  </button>
                  <button
                    className="glass-btn glass-btn-danger"
                    onClick={async () => {
                      await api.deleteComment(c.id);
                      flash('已删除');
                      loadTabData('comments');
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'portfolio' && (
        <div className="grid-2">
          <div className="glass-panel">
            <h2 className="section-heading" style={{ marginBottom: 14 }}>开源项目与代表作管理</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createProject({
                  name: newProj.name,
                  description: newProj.description,
                  url: newProj.url,
                  repo_url: newProj.repo_url,
                  tags: newProj.tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
                });
                setNewProj({ name: '', description: '', url: '', repo_url: '', tags: '' });
                flash('项目已添加');
                loadTabData('portfolio');
                refreshSite();
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}
            >
              <input className="glass-input" placeholder="项目名称 *" value={newProj.name} onChange={(e) => setNewProj({ ...newProj, name: e.target.value })} required />
              <input className="glass-input" placeholder="项目亮点 / 架构简介" value={newProj.description} onChange={(e) => setNewProj({ ...newProj, description: e.target.value })} />
              <input className="glass-input" placeholder="GitHub 仓库 URL" value={newProj.repo_url} onChange={(e) => setNewProj({ ...newProj, repo_url: e.target.value })} />
              <input className="glass-input" placeholder="在线演示或站内详情 URL（选填）" value={newProj.url} onChange={(e) => setNewProj({ ...newProj, url: e.target.value })} />
              <input className="glass-input" placeholder="技术栈标签（逗号分隔，如 C++, Windows 驱动）" value={newProj.tags} onChange={(e) => setNewProj({ ...newProj, tags: e.target.value })} />
              <button type="submit" className="glass-btn glass-btn-primary">添加项目</button>
            </form>
            <div className="editorial-list">
              {projects.map((p) => (
                <div key={p.id} className="editorial-row">
                  <div>
                    <strong>{p.name}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>{p.repo_url || p.url}</div>
                  </div>
                  <button className="glass-btn glass-btn-danger" onClick={async () => { await api.deleteProject(p.id); loadTabData('portfolio'); refreshSite(); }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel">
            <h2 className="section-heading" style={{ marginBottom: 14 }}>友情链接管理</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createLink(newLink);
                setNewLink({ name: '', url: '', description: '' });
                flash('友链已添加');
                loadTabData('portfolio');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}
            >
              <input className="glass-input" placeholder="站点名称 *" value={newLink.name} onChange={(e) => setNewLink({ ...newLink, name: e.target.value })} required />
              <input className="glass-input" placeholder="站点 URL *" value={newLink.url} onChange={(e) => setNewLink({ ...newLink, url: e.target.value })} required />
              <input className="glass-input" placeholder="描述" value={newLink.description} onChange={(e) => setNewLink({ ...newLink, description: e.target.value })} />
              <button type="submit" className="glass-btn glass-btn-primary">添加友链</button>
            </form>
            <div className="editorial-list">
              {links.map((l) => (
                <div key={l.id} className="editorial-row">
                  <span>{l.name}</span>
                  <button className="glass-btn glass-btn-danger" onClick={async () => { await api.deleteLink(l.id); loadTabData('portfolio'); }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid-2">
          <form
            className="glass-panel"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await api.saveSettings(settings);
              flash('站点与个人名片配置已生效');
              refreshSite();
            }}
          >
            <h2 className="section-heading">个人名片与站点设置</h2>
            <div className="grid-2" style={{ gap: 10 }}>
              <input className="glass-input" placeholder="网名 / 展示名 (如 YuQii)" value={settings.owner_name || ''} onChange={(e) => setSettings({ ...settings, owner_name: e.target.value })} />
              <input className="glass-input" placeholder="头衔 (如 Systems & Full-Stack Engineer)" value={settings.owner_role || ''} onChange={(e) => setSettings({ ...settings, owner_role: e.target.value })} />
            </div>
            <input className="glass-input" placeholder="站点浏览器标题 (如 YuQii · Lab)" value={settings.site_title || ''} onChange={(e) => setSettings({ ...settings, site_title: e.target.value })} />
            <input className="glass-input" placeholder="状态条文案 (如 Open to Opportunities · 系统底层 / 全栈)" value={settings.status_text || ''} onChange={(e) => setSettings({ ...settings, status_text: e.target.value })} />
            <input className="glass-input" placeholder="个人简介（首页名片一句话介绍）" value={settings.owner_bio || ''} onChange={(e) => setSettings({ ...settings, owner_bio: e.target.value })} />
            <div className="grid-2" style={{ gap: 10 }}>
              <input className="glass-input" placeholder="GitHub 主页 URL" value={settings.github_url || ''} onChange={(e) => setSettings({ ...settings, github_url: e.target.value })} />
              <input className="glass-input" placeholder="联系邮箱（选填）" value={settings.email || ''} onChange={(e) => setSettings({ ...settings, email: e.target.value })} />
            </div>
            <input className="glass-input" placeholder="技术栈标签（逗号分隔）" value={settings.tech_stack || ''} onChange={(e) => setSettings({ ...settings, tech_stack: e.target.value })} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="glass-input" placeholder="头像 URL（或右侧上传）" value={settings.owner_avatar || ''} onChange={(e) => setSettings({ ...settings, owner_avatar: e.target.value })} />
              <label className="glass-pill" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                <ImagePlus size={14} /> {avatarUploading ? '上传中...' : '上传头像'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setAvatarUploading(true);
                    try {
                      const res = await api.uploadRawFile(f, 'media');
                      setSettings((prev) => ({ ...prev, owner_avatar: res.url }));
                      flash('头像已上传，请点击保存设置');
                    } catch (err) {
                      flash((err as Error).message);
                    } finally {
                      setAvatarUploading(false);
                    }
                  }}
                />
              </label>
            </div>
            <input className="glass-input" placeholder="ICP 备案号（选填）" value={settings.icp_number || ''} onChange={(e) => setSettings({ ...settings, icp_number: e.target.value })} />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={settings.auto_approve_comments === '1'}
                onChange={(e) => setSettings({ ...settings, auto_approve_comments: e.target.checked ? '1' : '0' })}
              />
              自动通过新评论与留言（不勾选则需后台审核）
            </label>
            <textarea
              className="glass-textarea"
              placeholder="关于页面 / 个人履历 Markdown"
              value={settings.about_markdown || ''}
              onChange={(e) => setSettings({ ...settings, about_markdown: e.target.value })}
            />
            <button type="submit" className="glass-btn glass-btn-primary">
              <Save size={14} /> 保存全部设置
            </button>
          </form>

          <form
            className="glass-panel"
            style={{ display: 'flex', flexDirection: 'column', gap: 12, alignSelf: 'start' }}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.changePassword(pwForm);
                setPwForm({ current_password: '', new_password: '', new_username: '' });
                flash('管理员账号密码已更新');
              } catch (err) {
                flash((err as Error).message);
              }
            }}
          >
            <h2 className="section-heading">修改管理员凭据</h2>
            <input
              className="glass-input"
              type="password"
              placeholder="当前密码 *"
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              required
            />
            <input
              className="glass-input"
              placeholder="新用户名（留空不修改）"
              value={pwForm.new_username}
              onChange={(e) => setPwForm({ ...pwForm, new_username: e.target.value })}
            />
            <input
              className="glass-input"
              type="password"
              placeholder="新密码（至少6位）"
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
            />
            <button type="submit" className="glass-btn glass-btn-primary">更新管理员凭据</button>
          </form>
        </div>
      )}
    </div>
  );
};
