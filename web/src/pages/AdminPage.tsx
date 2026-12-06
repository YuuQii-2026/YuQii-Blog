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
  ExternalLinkItem,
  formatBytes,
  formatDate,
  FriendLinkItem,
  PostItem,
  ProjectItem,
  setStoredToken,
  SoftwareItem,
} from '../api/client';
import { useApp } from '../context/AppContext';
import { MarkdownView } from '../components/MarkdownView';
import { BentoCard } from '../components/BentoCard';

type TabKey = 'overview' | 'posts' | 'software' | 'comments' | 'portfolio' | 'settings';

export const AdminPage: React.FC = () => {
  const { adminUser, setAdminUser, logout, refreshSite } = useApp();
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

  // Software & versions
  const [softwareList, setSoftwareList] = useState<SoftwareItem[]>([]);
  const [editingSw, setEditingSw] = useState<Partial<SoftwareItem> | null>(null);
  const [swPlatformsText, setSwPlatformsText] = useState('Windows');
  const [swMediaUploading, setSwMediaUploading] = useState(false);
  const [activeSwId, setActiveSwId] = useState<number | null>(null);
  const [verForm, setVerForm] = useState({
    version: 'v1.0.0',
    platform: 'Windows x64',
    changelog: '',
    file_path: '',
    file_name: '',
    file_size: 0,
    sha256: '',
    is_latest: true,
    external_links: [] as ExternalLinkItem[],
  });
  const [uploadPct, setUploadPct] = useState<number | null>(null);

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
      } else if (t === 'software') {
        const res = await api.getAdminSoftware();
        setSoftwareList(res.items);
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
      setStoredToken(res.token);
      setAdminUser(res.user);
      setPassword('');
    } catch (err) {
      setLoginErr((err as Error).message);
    }
  };

  if (!adminUser) {
    return (
      <div style={{ maxWidth: 420, margin: '40px auto' }}>
        <BentoCard span="col-12">
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="eyebrow">ADMIN CONSOLE</div>
            <h1 style={{ margin: 0, fontSize: 24 }}>管理员登录</h1>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>
              默认账号 <code className="mono">admin</code>，初始密码 <code className="mono">GlassAdmin2026!</code>，登录后请在设置页修改。
            </p>
            <input
              className="glass-input"
              placeholder="用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              className="glass-input"
              type="password"
              placeholder="密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

  const uploadSoftwareMedia = async (file: File, field: 'icon_url' | 'cover_url') => {
    setSwMediaUploading(true);
    try {
      const res = await api.uploadRawFile(file, 'media');
      setEditingSw((prev) => (prev ? { ...prev, [field]: res.url } : prev));
      flash(field === 'icon_url' ? '软件图标已上传' : '聚光灯截图已上传');
    } catch (err) {
      flash((err as Error).message);
    } finally {
      setSwMediaUploading(false);
    }
  };

  const saveSoftware = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSw) return;
    const payload: Partial<SoftwareItem> = {
      ...editingSw,
      platforms: swPlatformsText
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingSw.id) {
        await api.updateSoftware(editingSw.id, payload);
        flash('软件信息已更新');
      } else {
        await api.createSoftware(payload);
        flash('软件已创建');
      }
      setEditingSw(null);
      await loadTabData('software');
      refreshSite();
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const handleSoftwareBinaryUpload = async (file: File) => {
    setUploadPct(0);
    try {
      const res = await api.uploadRawFile(file, 'software', (pct) => setUploadPct(pct));
      setVerForm((prev) => ({
        ...prev,
        file_path: res.file_path,
        file_name: res.file_name,
        file_size: res.file_size,
        sha256: res.sha256,
      }));
      flash(`上传完成 (${formatBytes(res.file_size)})`);
    } catch (err) {
      flash((err as Error).message);
    } finally {
      setUploadPct(null);
    }
  };

  const addVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSwId) return;
    try {
      await api.createVersion(activeSwId, {
        ...verForm,
        external_links: verForm.external_links.filter((x) => x.url.trim()),
      });
      setVerForm({
        version: 'v1.0.1',
        platform: 'Windows x64',
        changelog: '',
        file_path: '',
        file_name: '',
        file_size: 0,
        sha256: '',
        is_latest: true,
        external_links: [],
      });
      flash('新版本已发布');
      await loadTabData('software');
      refreshSite();
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const activeSw = softwareList.find((s) => s.id === activeSwId) || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel glass-panel-compact" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              ['overview', '概览'],
              ['posts', '文章管理'],
              ['software', '软件与上传'],
              ['comments', '评论审核'],
              ['portfolio', '项目与友链'],
              ['settings', '名片与限速设置'],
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
            <div className="muted" style={{ fontSize: 13 }}>文章 / 软件 / 总下载</div>
            <div className="tabular" style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
              {String(stats.posts_published ?? 0)} / {String(stats.software_total ?? 0)} / {String(stats.total_downloads ?? 0)}
            </div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>版本总数 {String(stats.versions_total ?? 0)}</div>
          </BentoCard>
          <BentoCard>
            <div className="muted" style={{ fontSize: 13 }}>待审评论 / 软件磁盘占用</div>
            <div className="tabular" style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>
              {String(stats.pending_comments ?? 0)} 条待审
            </div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
              已上传安装包 {formatBytes(Number(stats.software_storage_bytes ?? 0))}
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

      {tab === 'software' && (
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {!editingSw ? (
            <>
              <div className="section-header">
                <h2 className="section-heading">软件发布管理 ({softwareList.length})</h2>
                <button
                  className="glass-btn glass-btn-primary"
                  onClick={() => {
                    setEditingSw({
                      name: '',
                      slug: '',
                      tagline: '',
                      description: '',
                      icon_url: '',
                      cover_url: '',
                      license: 'MIT',
                      repo_url: 'https://github.com/YuuQii-2026',
                      is_featured: true,
                      is_published: true,
                    });
                    setSwPlatformsText('Windows, C++');
                  }}
                >
                  <Plus size={15} /> 新增软件项目
                </button>
              </div>
              <div className="editorial-list">
                {softwareList.map((sw) => (
                  <div key={sw.id} className="editorial-row" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>
                        {sw.name}{' '}
                        {sw.is_featured && <span className="tag-chip">聚光灯主打</span>}
                      </div>
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                        /{sw.slug} · 平台: {sw.platforms.join(', ')} · 下载 {sw.total_downloads}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className={`glass-btn ${activeSwId === sw.id ? 'glass-btn-primary' : ''}`}
                        onClick={() => setActiveSwId(activeSwId === sw.id ? null : sw.id)}
                      >
                        <FileUp size={14} /> 版本与安装包 ({sw.versions?.length || 0})
                      </button>
                      <button
                        className="glass-btn"
                        onClick={() => {
                          setEditingSw(sw);
                          setSwPlatformsText(sw.platforms.join(', '));
                        }}
                      >
                        <Edit3 size={14} /> 编辑
                      </button>
                      <button
                        className="glass-btn glass-btn-danger"
                        onClick={async () => {
                          if (!confirm(`确定删除软件《${sw.name}》？`)) return;
                          await api.deleteSoftware(sw.id);
                          if (activeSwId === sw.id) setActiveSwId(null);
                          flash('软件已删除');
                          loadTabData('software');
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
            <form onSubmit={saveSoftware} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="section-header">
                <h2 className="section-heading">{editingSw.id ? '编辑软件' : '新增软件'}</h2>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="glass-btn" onClick={() => setEditingSw(null)}>取消</button>
                  <button type="submit" className="glass-btn glass-btn-primary">
                    <Save size={14} /> 保存
                  </button>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <input className="glass-input" placeholder="软件名称 *" value={editingSw.name || ''} onChange={(e) => setEditingSw({ ...editingSw, name: e.target.value })} required />
                <input className="glass-input" placeholder="Slug（留空自动生成）" value={editingSw.slug || ''} onChange={(e) => setEditingSw({ ...editingSw, slug: e.target.value })} />
                <input className="glass-input" placeholder="支持平台（逗号分隔，如 Windows, C++）" value={swPlatformsText} onChange={(e) => setSwPlatformsText(e.target.value)} />
                <input className="glass-input" placeholder="开源协议 / 授权（如 MIT）" value={editingSw.license || ''} onChange={(e) => setEditingSw({ ...editingSw, license: e.target.value })} />
              </div>
              <input className="glass-input" placeholder="一句话卖点（显示在首页聚光灯）" value={editingSw.tagline || ''} onChange={(e) => setEditingSw({ ...editingSw, tagline: e.target.value })} />
              <input className="glass-input" placeholder="GitHub 源码仓库 URL" value={editingSw.repo_url || ''} onChange={(e) => setEditingSw({ ...editingSw, repo_url: e.target.value })} />

              <div className="grid-2" style={{ gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input className="glass-input" placeholder="图标 URL（或右侧上传）" value={editingSw.icon_url || ''} onChange={(e) => setEditingSw({ ...editingSw, icon_url: e.target.value })} />
                  <label className="glass-pill" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <ImagePlus size={14} /> 上传图标
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSoftwareMedia(f, 'icon_url'); }} />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input className="glass-input" placeholder="聚光灯预览截图 URL（或右侧上传）" value={editingSw.cover_url || ''} onChange={(e) => setEditingSw({ ...editingSw, cover_url: e.target.value })} />
                  <label className="glass-pill" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <ImagePlus size={14} /> 上传截图
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSoftwareMedia(f, 'cover_url'); }} />
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editingSw.is_featured ?? true}
                    onChange={(e) => setEditingSw({ ...editingSw, is_featured: e.target.checked })}
                  />
                  设为首页聚光灯主打软件
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editingSw.is_published ?? true}
                    onChange={(e) => setEditingSw({ ...editingSw, is_published: e.target.checked })}
                  />
                  公开展示
                </label>
                {swMediaUploading && <span className="muted" style={{ fontSize: 13 }}>图片上传中...</span>}
              </div>

              <textarea className="glass-textarea" placeholder="详细介绍（支持 Markdown）" value={editingSw.description || ''} onChange={(e) => setEditingSw({ ...editingSw, description: e.target.value })} />
            </form>
          )}

          {activeSw && (
            <div className="window-frame" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0 }}>《{activeSw.name}》版本发布与安装包上传</h3>

              <form onSubmit={addVersion} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                <div className="grid-2" style={{ gap: 12 }}>
                  <input className="glass-input" placeholder="版本号（如 v1.0.0）" value={verForm.version} onChange={(e) => setVerForm({ ...verForm, version: e.target.value })} required />
                  <input className="glass-input" placeholder="目标平台（如 Windows x64 / Android APK）" value={verForm.platform} onChange={(e) => setVerForm({ ...verForm, platform: e.target.value })} required />
                </div>

                <div style={{ padding: 14, borderRadius: 14, border: '1px solid var(--hairline)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>本地安装包流式上传（自动计算 SHA-256）</div>
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        {verForm.file_path
                          ? `已就绪: ${verForm.file_name} (${formatBytes(verForm.file_size)}) · SHA-256: ${verForm.sha256.slice(0, 16)}...`
                          : '小体积工具推荐直传服务器；大包可仅填写下方 GitHub / 网盘外链'}
                      </div>
                    </div>
                    <label className="glass-btn glass-btn-primary" style={{ cursor: 'pointer' }}>
                      <FileUp size={14} /> 选择安装包
                      <input
                        type="file"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleSoftwareBinaryUpload(f);
                        }}
                      />
                    </label>
                  </div>
                  {uploadPct !== null && (
                    <div style={{ marginTop: 12 }}>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${uploadPct}%` }} />
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>正在流式上传: {uploadPct}%</div>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="muted" style={{ fontSize: 13 }}>外链镜像（GitHub Releases / 网盘，可选）</span>
                    <button
                      type="button"
                      className="glass-pill"
                      onClick={() =>
                        setVerForm({
                          ...verForm,
                          external_links: [...verForm.external_links, { label: 'GitHub Releases', url: '', code: '' }],
                        })
                      }
                    >
                      <Plus size={12} /> 添加外链
                    </button>
                  </div>
                  {verForm.external_links.map((ext, idx) => (
                    <div key={idx} className="grid-3" style={{ gap: 8 }}>
                      <input
                        className="glass-input"
                        placeholder="标签"
                        value={ext.label}
                        onChange={(e) => {
                          const next = [...verForm.external_links];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setVerForm({ ...verForm, external_links: next });
                        }}
                      />
                      <input
                        className="glass-input"
                        placeholder="链接 URL"
                        value={ext.url}
                        onChange={(e) => {
                          const next = [...verForm.external_links];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setVerForm({ ...verForm, external_links: next });
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          className="glass-input"
                          placeholder="提取码（选填）"
                          value={ext.code || ''}
                          onChange={(e) => {
                            const next = [...verForm.external_links];
                            next[idx] = { ...next[idx], code: e.target.value };
                            setVerForm({ ...verForm, external_links: next });
                          }}
                        />
                        <button
                          type="button"
                          className="glass-btn glass-btn-danger"
                          onClick={() => {
                            const next = verForm.external_links.filter((_, i) => i !== idx);
                            setVerForm({ ...verForm, external_links: next });
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <textarea
                  className="glass-textarea"
                  placeholder="版本更新日志（支持 Markdown）"
                  value={verForm.changelog}
                  onChange={(e) => setVerForm({ ...verForm, changelog: e.target.value })}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={verForm.is_latest}
                      onChange={(e) => setVerForm({ ...verForm, is_latest: e.target.checked })}
                    />
                    设为最新版本
                  </label>
                  <button type="submit" className="glass-btn glass-btn-primary">
                    <Plus size={14} /> 发布此版本
                  </button>
                </div>
              </form>

              <div className="editorial-list">
                {(activeSw.versions || []).map((v) => (
                  <div key={v.id} className="editorial-row">
                    <div>
                      <strong>{v.version}</strong> ({v.platform}) {v.is_latest && <span className="tag-chip">最新</span>}
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                        {v.file_name ? `${v.file_name} (${formatBytes(v.file_size)})` : '仅外链'} · 直下 {v.download_count} · 外链点击 {v.external_hits}
                      </div>
                    </div>
                    <button
                      className="glass-btn glass-btn-danger"
                      onClick={async () => {
                        await api.deleteVersion(v.id);
                        flash('版本已删除');
                        loadTabData('software');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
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
              flash('个人名片与限速配置已实时生效');
              refreshSite();
            }}
          >
            <h2 className="section-heading">个人名片、GitHub 与 4M 带宽限速</h2>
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
            <div className="grid-2" style={{ gap: 10 }}>
              <div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>全局下载限速 (KB/s, 4M推荐380)</div>
                <input
                  className="glass-input"
                  type="number"
                  value={settings.global_download_kbps || '380'}
                  onChange={(e) => setSettings({ ...settings, global_download_kbps: e.target.value })}
                />
              </div>
              <div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>单连接限速 (KB/s, 推荐280)</div>
                <input
                  className="glass-input"
                  type="number"
                  value={settings.per_stream_kbps || '280'}
                  onChange={(e) => setSettings({ ...settings, per_stream_kbps: e.target.value })}
                />
              </div>
            </div>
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
