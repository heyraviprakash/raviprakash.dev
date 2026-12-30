import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import csharp from 'highlight.js/lib/languages/csharp';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import json from 'highlight.js/lib/languages/json';
import nginx from 'highlight.js/lib/languages/nginx';
import powershell from 'highlight.js/lib/languages/powershell';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import yaml from 'highlight.js/lib/languages/yaml';
import { Marked, Renderer, type Tokens } from 'marked';
import { slugifyHeading } from './format';

hljs.registerLanguage('csharp', csharp);
hljs.registerLanguage('cs', csharp);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('powershell', powershell);
hljs.registerLanguage('ps1', powershell);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('docker', dockerfile);
hljs.registerLanguage('json', json);
hljs.registerLanguage('nginx', nginx);

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface NoteFrontmatter {
  title?: string;
  summary?: string;
  date?: string;
  readTime?: number;
  tags?: string[];
}

export interface ParsedMarkdown {
  html: string;
  headings: TocHeading[];
  frontmatter: NoteFrontmatter;
  hasMermaid: boolean;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLanguageLabel(lang: string): string {
  const clean = lang.trim().toLowerCase();
  const labels: Record<string, string> = {
    cs: 'C#',
    csharp: 'C#',
    py: 'Python',
    python: 'Python',
    yaml: 'YAML',
    yml: 'YAML',
    bash: 'Bash',
    sh: 'Shell',
    shell: 'Shell',
    powershell: 'PowerShell',
    ps1: 'PowerShell',
    sql: 'SQL',
    dockerfile: 'Dockerfile',
    docker: 'Dockerfile',
    json: 'JSON',
    nginx: 'nginx',
    hcl: 'HCL',
    text: 'Text',
  };
  return labels[clean] ?? (clean ? clean.toUpperCase() : 'Code');
}

export function extractFrontmatter(raw: string): {
  frontmatter: NoteFrontmatter;
  content: string;
} {
  const match = raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { frontmatter: {}, content: raw };
  }

  const frontmatter: NoteFrontmatter = {};
  const lines = match[1].split(/\r?\n/);

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    if (key === 'title' || key === 'summary' || key === 'date') {
      frontmatter[key] = rawVal.replace(/^["']|["']$/g, '');
    } else if (key === 'readTime') {
      const parsedNum = Number.parseInt(rawVal, 10);
      if (!Number.isNaN(parsedNum) && parsedNum > 0) {
        frontmatter.readTime = parsedNum;
      }
    } else if (key === 'tags') {
      const bracketMatch = rawVal.match(/^\[(.*)\]$/);
      if (bracketMatch) {
        frontmatter.tags = bracketMatch[1]
          .split(',')
          .map((item) => item.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
      }
    }
  }

  return {
    frontmatter,
    content: raw.slice(match[0].length).trimStart(),
  };
}

export function stripFrontmatter(raw: string): string {
  return extractFrontmatter(raw).content;
}

/**
 * Drops a "Contents" list of in-page links, with the rule under it: the
 * "On this page" menu beside the note already shows the same sections.
 */
function stripContentsList(content: string): string {
  return content.replace(
    /^##[ \t]+(?:table of )?contents[ \t]*\r?\n\s*(?:[ \t]*(?:\d+\.|[-*])[ \t]+\[[^\n]+\]\(#[^)\n]*\)[ \t]*(?:\r?\n|$))+(?:\s*^---[ \t]*(?:\r?\n|$))?\s*/im,
    '',
  );
}

export function parseMarkdown(markdown: string): ParsedMarkdown {
  const { frontmatter, content: rawContent } = extractFrontmatter(markdown);
  const content = stripContentsList(rawContent);
  const headings: TocHeading[] = [];
  const usedIds = new Map<string, number>();
  let hasMermaid = false;

  const renderer = new Renderer();

  renderer.heading = function (this: Renderer, token: Tokens.Heading): string {
    const renderedText = this.parser.parseInline(token.tokens);
    const plainText = token.text.replace(/`([^`]+)`/g, '$1').trim();
    const baseId = slugifyHeading(plainText) || 'section';
    const seen = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, seen + 1);
    const uniqueId = seen === 0 ? baseId : `${baseId}-${seen}`;

    if (token.depth === 2 || token.depth === 3) {
      headings.push({
        id: uniqueId,
        text: plainText,
        level: token.depth,
      });
    }

    return `<h${token.depth} id="${escapeHtml(uniqueId)}">${renderedText}</h${token.depth}>\n`;
  };

  renderer.code = function (token: Tokens.Code): string {
    const rawLang = (token.lang || '').split(/\s+/)[0].toLowerCase();

    if (rawLang === 'mermaid') {
      hasMermaid = true;
      const encoded = encodeURIComponent(token.text);
      return `<div class="cn-mermaid" data-mermaid="${encoded}"><pre><code>${escapeHtml(token.text)}</code></pre></div>`;
    }

    const label = normalizeLanguageLabel(rawLang);
    let highlighted: string;

    if (rawLang && hljs.getLanguage(rawLang)) {
      highlighted = hljs.highlight(token.text, { language: rawLang }).value;
    } else {
      highlighted = escapeHtml(token.text);
    }

    const encodedCode = encodeURIComponent(token.text);
    return [
      '<div class="cn-code-block">',
      '  <div class="cn-code-header">',
      `    <span>${escapeHtml(label)}</span>`,
      `    <button type="button" class="cn-code-copy" data-copy-code="${encodedCode}" aria-label="Copy ${escapeHtml(label)} code">Copy</button>`,
      '  </div>',
      `  <pre><code class="hljs language-${escapeHtml(rawLang || 'text')}">${highlighted}</code></pre>`,
      '</div>',
    ].join('\n');
  };

  const markedInstance = new Marked({
    renderer,
    gfm: true,
    breaks: false,
  });

  const rawHtml = markedInstance.parse(content) as string;

  // DOMPurify needs a real DOM. At build time there is none, and the input is
  // this repository's own Markdown; the browser sanitizes it again on load.
  const cleanHtml = DOMPurify.isSupported
    ? DOMPurify.sanitize(rawHtml, {
        ADD_ATTR: ['data-copy-code', 'data-copied', 'data-mermaid', 'aria-label', 'id', 'class'],
        ADD_TAGS: ['button'],
      })
    : rawHtml;

  return {
    html: cleanHtml,
    headings,
    frontmatter,
    hasMermaid,
  };
}
