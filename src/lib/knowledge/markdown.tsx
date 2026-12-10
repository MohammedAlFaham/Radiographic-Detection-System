import type { ReactNode } from 'react';

function inlineMarkdown(text: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(pattern);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded bg-muted px-1.5 py-0.5 text-[0.92em]">{part.slice(1, -1)}</code>;
    return part;
  });
}

/** Small, safe Markdown subset. Raw HTML and arbitrary links are rendered as text, never injected. */
export function SafeMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const nodes: ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (!list.length) return;
    nodes.push(<ul key={`list-${nodes.length}`} className="my-3 list-disc space-y-1 pl-6">{list.map((item, index) => <li key={index}>{inlineMarkdown(item)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const item = trimmed.match(/^[-*]\s+(.+)$/);
    if (item) { list.push(item[1]); return; }
    flushList();
    if (!trimmed) return;
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const className = level === 1 ? 'mt-7 text-2xl font-bold' : level === 2 ? 'mt-6 text-xl font-semibold' : 'mt-5 text-lg font-semibold';
      const content = inlineMarkdown(heading[2]);
      nodes.push(level === 1 ? <h1 key={index} className={className}>{content}</h1> : level === 2 ? <h2 key={index} className={className}>{content}</h2> : <h3 key={index} className={className}>{content}</h3>);
      return;
    }
    nodes.push(<p key={index} className="my-3 whitespace-pre-wrap leading-7">{inlineMarkdown(trimmed)}</p>);
  });
  flushList();
  return <div className="max-w-none text-sm text-foreground">{nodes}</div>;
}
