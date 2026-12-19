import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Strips trailing "Follow-up suggestions:" sections from assistant markdown
 * so clickable follow-up chips can render cleanly outside the message body.
 */
export function stripFollowUpSection(text: string): {
  cleanText: string;
  followUps: string[];
} {
  const match = text.match(
    /\n*(?:\*\*)?(?:follow[\s-]?up suggestions?|suggested follow[\s-]?ups?)\s*:?(?:\*\*)?\s*(?:\n([\s\S]*))?$/i,
  );
  if (!match || match.index === undefined) {
    return { cleanText: text.trim(), followUps: [] };
  }
  const rawList = match[1] ?? '';
  const followUps = rawList
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
        .replace(/[*_`]+/g, '')
        .trim(),
    )
    .filter((line) => line.length >= 4 && line.length <= 140)
    .slice(0, 3);

  return {
    cleanText: text.slice(0, match.index).trim(),
    followUps,
  };
}

function classifySafeUrl(rawUrl: string): { kind: 'internal' | 'external'; href: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  // Allow strictly single-slash internal SPA routes
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return { kind: 'internal', href: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return { kind: 'external', href: parsed.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

const INLINE_TOKEN_RE =
  /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIdx = 0;

  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null = INLINE_TOKEN_RE.exec(text);

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (linkMatch) {
        const label = linkMatch[1];
        const safe = classifySafeUrl(linkMatch[2]);
        if (safe?.kind === 'internal') {
          nodes.push(
            <Link
              key={key}
              to={safe.href}
              className="font-medium text-brand-deep underline decoration-gold/70 underline-offset-2 transition-colors hover:text-saffron-hover"
            >
              {label}
            </Link>,
          );
        } else if (safe?.kind === 'external') {
          nodes.push(
            <a
              key={key}
              href={safe.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand-deep underline decoration-gold/70 underline-offset-2 transition-colors hover:text-saffron-hover"
            >
              {label}
            </a>,
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-ivory-warm px-1.5 py-0.5 font-mono text-[0.88em] text-brand-deep"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-ink-muted">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = INLINE_TOKEN_RE.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface SafeMarkdownProps {
  content: string;
}

/**
 * Pure React JSX markdown renderer with zero raw HTML injection.
 * Only internal SPA paths and https:// links are rendered as anchors.
 */
export function SafeMarkdown({ content }: SafeMarkdownProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'font-serif text-base font-semibold text-brand-deep'
          : 'text-sm font-semibold text-brand-deep';
      blocks.push(
        <p key={`h-${i}`} className={cls}>
          {renderInline(text, `h-${i}`)}
        </p>,
      );
      i++;
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${start}`} className="list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`uli-${start}-${idx}`}>{renderInline(item, `uli-${start}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${start}`} className="list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`oli-${start}-${idx}`}>{renderInline(item, `oli-${start}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (combine consecutive plain lines)
    const paraLines: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${start}`} className="leading-relaxed">
        {renderInline(paraLines.join(' '), `p-${start}`)}
      </p>,
    );
  }

  return <div className="space-y-2.5 text-sm leading-relaxed text-ink">{blocks}</div>;
}
