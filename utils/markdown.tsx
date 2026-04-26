import React from 'react';

// ============================================================
// Custom zero-dependency Markdown + LaTeX parser → React nodes
// ============================================================

type Node = React.ReactNode;

// ---------- LaTeX rendering (simple fallback) ----------

function renderLatex(latex: string, display: boolean): Node {
  // Attempt to use KaTeX if loaded globally
  const katex = (window as any).katex;
  if (katex) {
    try {
      const html = katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
      });
      return (
        <span
          dangerouslySetInnerHTML={{ __html: html }}
          className={display ? 'katex-display block my-3 text-center' : 'katex-inline'}
        />
      );
    } catch {
      // fall through to fallback
    }
  }

  // Fallback: styled monospace
  if (display) {
    return (
      <div className="my-3 flex justify-center">
        <span className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 font-mono text-sm text-zinc-300 italic">
          {latex}
        </span>
      </div>
    );
  }
  return (
    <span className="mx-0.5 rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-xs text-zinc-300 italic">
      {latex}
    </span>
  );
}

// ---------- Inline parsing ----------

function parseInline(text: string): Node[] {
  const nodes: Node[] = [];
  // Patterns: $$...$$ display, $...$ inline, **bold**, *italic*, `code`, [text](url), ~~strike~~
  const inlineRe = /\$\$([\s\S]+?)\$\$|\$([^\$\n]+?)\$|\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+?)`|\[([^\]]+)\]\(([^)]+)\)|~~(.+?)~~/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = inlineRe.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }

    const [
      ,
      displayMath,
      inlineMath,
      bold,
      italic,
      code,
      linkText,
      linkUrl,
      strike,
    ] = match;

    if (displayMath !== undefined) {
      nodes.push(<React.Fragment key={`dm${key++}`}>{renderLatex(displayMath, true)}</React.Fragment>);
    } else if (inlineMath !== undefined) {
      nodes.push(<React.Fragment key={`im${key++}`}>{renderLatex(inlineMath, false)}</React.Fragment>);
    } else if (bold !== undefined) {
      nodes.push(<strong key={`b${key++}`} className="font-semibold text-zinc-100">{parseInline(bold)}</strong>);
    } else if (italic !== undefined) {
      nodes.push(<em key={`i${key++}`}>{parseInline(italic)}</em>);
    } else if (code !== undefined) {
      nodes.push(<code key={`c${key++}`} className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-amber-300 font-mono">{code}</code>);
    } else if (linkText !== undefined) {
      nodes.push(<a key={`a${key++}`} href={linkUrl} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline">{linkText}</a>);
    } else if (strike !== undefined) {
      nodes.push(<del key={`s${key++}`} className="text-zinc-500">{strike}</del>);
    }

    last = match.index + match[0].length;
  }

  if (last < text.length) {
    nodes.push(text.slice(last));
  }

  return nodes;
}

// ---------- Block-level parsing ----------

export function parseMarkdown(raw: string): Node[] {
  const lines = raw.split('\n');
  const elements: Node[] = [];
  let key = 0;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // --- Code fence ---
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <pre key={key++} className="my-3 overflow-x-auto rounded-lg border border-zinc-700 bg-zinc-900 p-4">
          <code className="text-xs text-zinc-300 font-mono whitespace-pre-wrap break-words">{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // --- Display math block $$...$$ ---
    if (line.trimStart().startsWith('$$')) {
      const mathLines: string[] = [];
      if (line.trimEnd().endsWith('$$') && line.trimStart().length > 2) {
        // Single-line display math
        const m = line.trimStart().slice(2, -2).trim();
        elements.push(<div key={key++}>{renderLatex(m, true)}</div>);
        i++;
        continue;
      }
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('$$')) {
        mathLines.push(lines[i]);
        i++;
      }
      i++; // skip closing $$
      elements.push(<div key={key++}>{renderLatex(mathLines.join('\n').trim(), true)}</div>);
      continue;
    }

    // --- Headings ---
    const headingMatch = line.match(/^(#{1,4})\s+(.+)/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls = level === 1
        ? 'text-xl font-bold text-zinc-50 mt-6 mb-3'
        : level === 2
        ? 'text-lg font-bold text-zinc-100 mt-5 mb-2 border-b border-zinc-700 pb-1'
        : level === 3
        ? 'text-base font-semibold text-zinc-200 mt-4 mb-1'
        : 'text-sm font-semibold text-zinc-300 mt-3 mb-1';
      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      elements.push(React.createElement(Tag, { key: key++, className: cls }, parseInline(text)));
      i++;
      continue;
    }

    // --- Horizontal rule ---
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={key++} className="my-4 border-zinc-700" />);
      i++;
      continue;
    }

    // --- Checkbox list ---
    const checkMatch = line.match(/^(\s*)- \[([ xX])\]\s+(.+)/);
    if (checkMatch) {
      const checked = checkMatch[2] !== ' ';
      const text = checkMatch[3];
      elements.push(
        <div key={key++} className="flex items-start gap-2 my-0.5">
          <input type="checkbox" checked={checked} readOnly className="mt-1 h-3.5 w-3.5 accent-amber-500 rounded flex-shrink-0" />
          <span className={checked ? 'text-zinc-400 line-through' : 'text-zinc-300'}>{parseInline(text)}</span>
        </div>
      );
      i++;
      continue;
    }

    // --- Unordered list ---
    const ulMatch = line.match(/^(\s*)-\s+(.+)/);
    if (ulMatch) {
      const items: string[] = [ulMatch[2]];
      i++;
      while (i < lines.length && /^\s+-\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s+-\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={key++} className="list-disc pl-5 my-1 space-y-0.5 text-zinc-300">
          {items.map((item, idx) => <li key={idx}>{parseInline(item)}</li>)}
        </ul>
      );
      continue;
    }

    // --- Ordered list ---
    const olMatch = line.match(/^(\s*)\d+\.\s+(.+)/);
    if (olMatch) {
      const items: string[] = [olMatch[2]];
      i++;
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={key++} className="list-decimal pl-5 my-1 space-y-0.5 text-zinc-300">
          {items.map((item, idx) => <li key={idx}>{parseInline(item)}</li>)}
        </ol>
      );
      continue;
    }

    // --- Blockquote ---
    if (line.startsWith('>')) {
      const quoteLines: string[] = [line.replace(/^>\s?/, '')];
      i++;
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote key={key++} className="border-l-3 border-amber-500 pl-4 my-2 text-zinc-400 italic">
          {quoteLines.map((ql, idx) => (
            <p key={idx} className="my-1">{parseInline(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // --- Empty line ---
    if (line.trim() === '') {
      i++;
      continue;
    }

    // --- Paragraph (collect consecutive non-special lines) ---
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trimStart().startsWith('```') &&
      !lines[i].trimStart().startsWith('$$') &&
      !lines[i].match(/^#{1,4}\s/) &&
      !lines[i].match(/^---+$/) &&
      !lines[i].match(/^\s*- \[/) &&
      !lines[i].match(/^\s*-\s+/) &&
      !lines[i].match(/^\s*\d+\.\s+/) &&
      !lines[i].startsWith('>')
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={key++} className="my-2 text-zinc-300">{parseInline(paraLines.join(' '))}</p>
    );
  }

  return elements;
}