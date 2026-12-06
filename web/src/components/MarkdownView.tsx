import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js';
import 'highlight.js/styles/atom-one-dark.css';
import { Check, Copy } from 'lucide-react';

export interface HeadingItem {
  id: string;
  level: number;
  text: string;
}

function normalizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'section';
}

export function extractHeadings(markdown: string): HeadingItem[] {
  if (!markdown) return [];
  const lines = markdown.split('\n');
  const counts = new Map<string, number>();
  const out: HeadingItem[] = [];
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const level = m[1].length;
    const text = m[2].replace(/[`*_~]/g, '').trim();
    const base = normalizeSlug(text);
    const seen = counts.get(base) || 0;
    counts.set(base, seen + 1);
    const id = seen === 0 ? base : `${base}-${seen}`;
    out.push({ id, level, text });
  }
  return out;
}

function getNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getNodeText(node.props.children);
  }
  return '';
}

const CodeBlock: React.FC<{ children?: React.ReactNode; className?: string }> = ({ children, className }) => {
  const [copied, setCopied] = useState(false);
  const raw = String(children || '');
  const text = raw.replace(/\n$/, '');
  const isInline = !className && !raw.includes('\n');

  const langMatch = /language-([a-zA-Z0-9_+-]+)/.exec(className || '');
  const lang = langMatch?.[1] || '';

  const highlighted = useMemo(() => {
    if (isInline) return '';
    try {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(text, { language: lang }).value;
      }
      return hljs.highlightAuto(text).value;
    } catch {
      return '';
    }
  }, [text, lang, isInline]);

  if (isInline) {
    return <code>{children}</code>;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="code-block-wrap">
      <div className="code-block-header">
        <span className="code-block-lang">{lang || 'code'}</span>
        <button type="button" onClick={handleCopy} className="code-copy-btn">
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>
      <pre>
        {highlighted ? (
          <code className={`hljs ${className || ''}`} dangerouslySetInnerHTML={{ __html: highlighted }} />
        ) : (
          <code className={className}>{children}</code>
        )}
      </pre>
    </div>
  );
};

export const MarkdownView: React.FC<{ content: string }> = ({ content }) => {
  const counts = new Map<string, number>();

  const nextId = (children: React.ReactNode) => {
    const base = normalizeSlug(getNodeText(children));
    const seen = counts.get(base) || 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };

  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 id={nextId(children)}>{children}</h1>,
          h2: ({ children }) => <h2 id={nextId(children)}>{children}</h2>,
          h3: ({ children }) => <h3 id={nextId(children)}>{children}</h3>,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => <CodeBlock className={className}>{children}</CodeBlock>,
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
};
