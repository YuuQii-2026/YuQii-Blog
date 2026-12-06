export interface ExternalLinkItem {
  label: string;
  url: string;
  code?: string;
}

export interface PostItem {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content?: string;
  category: string;
  tags: string[];
  cover_url: string;
  is_pinned: boolean;
  is_published: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
  published_at: string;
}

export interface SoftwareVersion {
  id: number;
  software_id: number;
  version: string;
  platform: string;
  changelog: string;
  file_path: string;
  file_name: string;
  file_size: number;
  sha256: string;
  external_links: ExternalLinkItem[];
  download_count: number;
  external_hits: number;
  is_latest: boolean;
  created_at: string;
}

export interface SoftwareItem {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  icon_url: string;
  cover_url: string;
  platforms: string[];
  license: string;
  repo_url: string;
  is_featured: boolean;
  is_published: boolean;
  total_downloads: number;
  created_at: string;
  updated_at: string;
  latest_version?: SoftwareVersion | null;
  versions?: SoftwareVersion[];
}

export interface CommentItem {
  id: number;
  target_type: 'post' | 'software' | 'guestbook';
  target_id: number;
  author_name: string;
  author_email?: string;
  author_url: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_reply: string;
  ip_address?: string;
  created_at: string;
}

export interface ProjectItem {
  id: number;
  name: string;
  description: string;
  url: string;
  repo_url: string;
  cover_url: string;
  tags: string[];
  sort_order: number;
}

export interface FriendLinkItem {
  id: number;
  name: string;
  url: string;
  avatar_url: string;
  description: string;
  sort_order: number;
}

export interface SitePayload {
  site: Record<string, string>;
  stats: {
    posts: number;
    software: number;
    total_downloads: number;
    comments: number;
    projects?: number;
  };
}

export interface UploadResult {
  kind: 'software' | 'media';
  file_path: string;
  file_name: string;
  file_size: number;
  sha256: string;
  url: string;
}

const TOKEN_KEY = 'glassblog_admin_token';

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}, auth = false): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    const errMsg = (data as { error?: string })?.error || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getSite: () => request<SitePayload>('/api/site'),
  getPosts: (params?: { category?: string; tag?: string; q?: string; page?: number; page_size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.tag) sp.set('tag', params.tag);
    if (params?.q) sp.set('q', params.q);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.page_size) sp.set('page_size', String(params.page_size));
    return request<{ items: PostItem[]; total: number; page: number; page_size: number; categories: { name: string; count: number }[] }>(
      `/api/posts?${sp.toString()}`
    );
  },
  getPost: (slug: string) => request<PostItem>(`/api/posts/${encodeURIComponent(slug)}`),
  getSoftwareList: (params?: { platform?: string; q?: string; page?: number; page_size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.platform) sp.set('platform', params.platform);
    if (params?.q) sp.set('q', params.q);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.page_size) sp.set('page_size', String(params.page_size));
    return request<{ items: SoftwareItem[]; total: number }>(`/api/software?${sp.toString()}`);
  },
  getSoftware: (slug: string) => request<SoftwareItem>(`/api/software/${encodeURIComponent(slug)}`),
  hitExternal: (versionId: number) => request<{ ok: boolean }>(`/api/software/version/${versionId}/external-hit`, { method: 'POST' }),
  getComments: (targetType: string, targetId = 0) =>
    request<{ items: CommentItem[]; total: number }>(`/api/comments?target_type=${encodeURIComponent(targetType)}&target_id=${targetId}&page_size=50`),
  postComment: (body: { target_type: string; target_id: number; author_name: string; author_email?: string; author_url?: string; content: string; website_hp?: string }) =>
    request<CommentItem>('/api/comments', { method: 'POST', body: JSON.stringify(body) }),
  getProjects: () => request<{ items: ProjectItem[] }>('/api/projects'),
  getLinks: () => request<{ items: FriendLinkItem[] }>('/api/links'),
  search: (q: string) => request<{ posts: PostItem[]; software: SoftwareItem[] }>(`/api/search?q=${encodeURIComponent(q)}`),

  // Auth & Admin
  login: (username: string, password: string) =>
    request<{ token: string; user: { id: number; username: string; role: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, true),
  me: () => request<{ user: { id: number; username: string; role: string } }>('/api/auth/me', {}, true),
  changePassword: (body: { current_password: string; new_password?: string; new_username?: string }) =>
    request<{ ok: boolean }>('/api/auth/password', { method: 'PUT', body: JSON.stringify(body) }, true),
  getAdminStats: () => request<Record<string, unknown>>('/api/admin/stats', {}, true),

  getAdminPosts: () => request<{ items: PostItem[]; total: number }>('/api/admin/posts?page_size=100', {}, true),
  createPost: (body: Partial<PostItem>) => request<PostItem>('/api/admin/posts', { method: 'POST', body: JSON.stringify(body) }, true),
  updatePost: (id: number, body: Partial<PostItem>) => request<PostItem>(`/api/admin/posts/${id}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deletePost: (id: number) => request<{ ok: boolean }>(`/api/admin/posts/${id}`, { method: 'DELETE' }, true),

  getAdminSoftware: () => request<{ items: SoftwareItem[]; total: number }>('/api/admin/software?page_size=100', {}, true),
  createSoftware: (body: Partial<SoftwareItem>) => request<SoftwareItem>('/api/admin/software', { method: 'POST', body: JSON.stringify(body) }, true),
  updateSoftware: (id: number, body: Partial<SoftwareItem>) => request<SoftwareItem>(`/api/admin/software/${id}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deleteSoftware: (id: number) => request<{ ok: boolean }>(`/api/admin/software/${id}`, { method: 'DELETE' }, true),

  createVersion: (swId: number, body: Partial<SoftwareVersion>) =>
    request<SoftwareVersion>(`/api/admin/software/${swId}/versions`, { method: 'POST', body: JSON.stringify(body) }, true),
  updateVersion: (vid: number, body: Partial<SoftwareVersion>) =>
    request<SoftwareVersion>(`/api/admin/versions/${vid}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deleteVersion: (vid: number) =>
    request<{ ok: boolean }>(`/api/admin/versions/${vid}`, { method: 'DELETE' }, true),

  getAdminComments: (status = 'all') =>
    request<{ items: CommentItem[]; total: number }>(`/api/admin/comments?status=${encodeURIComponent(status)}&page_size=100`, {}, true),
  updateComment: (id: number, body: { status?: string; admin_reply?: string }) =>
    request<CommentItem>(`/api/admin/comments/${id}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deleteComment: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/comments/${id}`, { method: 'DELETE' }, true),

  createProject: (body: Partial<ProjectItem>) => request<ProjectItem>('/api/admin/projects', { method: 'POST', body: JSON.stringify(body) }, true),
  updateProject: (id: number, body: Partial<ProjectItem>) => request<ProjectItem>(`/api/admin/projects/${id}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deleteProject: (id: number) => request<{ ok: boolean }>(`/api/admin/projects/${id}`, { method: 'DELETE' }, true),

  createLink: (body: Partial<FriendLinkItem>) => request<FriendLinkItem>('/api/admin/links', { method: 'POST', body: JSON.stringify(body) }, true),
  updateLink: (id: number, body: Partial<FriendLinkItem>) => request<FriendLinkItem>(`/api/admin/links/${id}`, { method: 'PUT', body: JSON.stringify(body) }, true),
  deleteLink: (id: number) => request<{ ok: boolean }>(`/api/admin/links/${id}`, { method: 'DELETE' }, true),

  getSettings: () => request<{ settings: Record<string, string> }>('/api/admin/settings', {}, true),
  saveSettings: (patch: Record<string, string>) =>
    request<{ settings: Record<string, string> }>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(patch) }, true),

  uploadRawFile: (file: File, kind: 'software' | 'media', onProgress?: (pct: number) => void): Promise<UploadResult> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = `/api/admin/upload/raw?kind=${kind}&filename=${encodeURIComponent(file.name)}`;
      xhr.open('POST', url, true);
      const token = getStoredToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed as UploadResult);
          } else {
            reject(new Error(parsed.error || `上传失败 HTTP ${xhr.status}`));
          }
        } catch {
          reject(new Error(`上传失败 HTTP ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('网络错误，上传中断'));
      xhr.send(file);
    });
  },
};

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}
