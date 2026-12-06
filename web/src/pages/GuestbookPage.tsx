import React from 'react';
import { CommentSection } from '../components/CommentSection';

export const GuestbookPage: React.FC = () => {
  return (
    <div className="prose-reading reveal">
      <header className="page-header" style={{ marginBottom: 8 }}>
        <div className="page-header-copy">
          <div className="eyebrow">Guestbook</div>
          <h1 className="page-title">留言与交流</h1>
          <p className="page-lead">
            欢迎交流 C++ / Windows 驱动、系统工程笔记或工作与技术合作意向（需登录后留言）。
          </p>
        </div>
      </header>
      <CommentSection targetType="guestbook" targetId={0} title="全部留言" />
    </div>
  );
};
