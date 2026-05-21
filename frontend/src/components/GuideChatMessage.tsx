import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

const INTERNAL_PATH_RE = /^(\/[a-zA-Z0-9/?#=&_.%-]+)/;

/** Paths the assistant may link to inside the app */
const PATH_TOKEN_RE =
  /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\/(?:dashboard|notifications|profile|settings|guide|legal)[a-zA-Z0-9/?#=&_.%-]*)/g;

function parseInline(text: string, variant: 'user' | 'assistant'): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = PATH_TOKEN_RE;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={match.index} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={match.index}
          className={cn(
            'px-1 py-0.5 rounded text-[0.85em] font-mono',
            variant === 'user' ? 'bg-primary-foreground/20' : 'bg-background/80'
          )}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        nodes.push(renderLink(href, label, match.index, variant));
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('/')) {
      nodes.push(renderLink(token, token, match.index, variant));
    } else {
      nodes.push(token);
    }
    last = match.index + token.length;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes.length ? nodes : [text];
}

function renderLink(href: string, label: string, key: number, variant: 'user' | 'assistant') {
  const path = href.split('#')[0];
  if (INTERNAL_PATH_RE.test(path)) {
    return (
      <Link
        key={key}
        to={href}
        className={cn(
          'underline underline-offset-2 font-medium',
          variant === 'user' ? 'text-primary-foreground' : 'text-primary'
        )}
      >
        {label}
      </Link>
    );
  }
  return (
    <a
      key={key}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'underline underline-offset-2',
        variant === 'user' ? 'text-primary-foreground' : 'text-primary'
      )}
    >
      {label}
    </a>
  );
}

function renderBlock(line: string, variant: 'user' | 'assistant', key: number) {
  const bullet = line.match(/^[-*•]\s+(.+)$/);
  if (bullet) {
    return (
      <li key={key} className="ml-4 list-disc">
        {parseInline(bullet[1], variant)}
      </li>
    );
  }
  const numbered = line.match(/^\d+\.\s+(.+)$/);
  if (numbered) {
    return (
      <li key={key} className="ml-4 list-decimal">
        {parseInline(numbered[1], variant)}
      </li>
    );
  }
  if (!line.trim()) return <br key={key} />;
  return (
    <p key={key} className="mb-1.5 last:mb-0">
      {parseInline(line, variant)}
    </p>
  );
}

export function GuideChatMessage({
  content,
  variant,
}: {
  content: string;
  variant: 'user' | 'assistant';
}) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listBuffer: { type: 'ul' | 'ol'; items: ReactNode[] } | null = null;
  let key = 0;

  const flushList = () => {
    if (!listBuffer) return;
    blocks.push(
      listBuffer.type === 'ul' ? (
        <ul key={key++} className="mb-2 space-y-1">
          {listBuffer.items}
        </ul>
      ) : (
        <ol key={key++} className="mb-2 space-y-1">
          {listBuffer.items}
        </ol>
      )
    );
    listBuffer = null;
  };

  for (const line of lines) {
    const isBullet = /^[-*•]\s+/.test(line);
    const isNumbered = /^\d+\.\s+/.test(line);

    if (isBullet) {
      if (listBuffer?.type !== 'ul') {
        flushList();
        listBuffer = { type: 'ul', items: [] };
      }
      listBuffer.items.push(renderBlock(line, variant, key++));
      continue;
    }
    if (isNumbered) {
      if (listBuffer?.type !== 'ol') {
        flushList();
        listBuffer = { type: 'ol', items: [] };
      }
      listBuffer.items.push(renderBlock(line, variant, key++));
      continue;
    }
    flushList();
    blocks.push(renderBlock(line, variant, key++));
  }
  flushList();

  return <div className="text-sm leading-relaxed">{blocks}</div>;
}
