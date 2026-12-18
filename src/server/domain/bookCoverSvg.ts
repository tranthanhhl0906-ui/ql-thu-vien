/**
 * Pure domain helper generating editorial 2:3 SVG book covers.
 * Zero dependency on DB/filesystem so Parnas separation stays intact.
 */

export interface BookCoverInput {
  id: number;
  title: string;
  author: string;
  isbn: string;
  publisher?: string | null;
  publish_year?: number | null;
  cover_color?: string | null;
  category_name?: string | null;
  category_code?: string | null;
}

const escapeXml = (raw: string): string =>
  raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const wrapTitle = (title: string, maxCharsPerLine = 17, maxLines = 4): string[] => {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Đầu sách thư viện'];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word.length > maxCharsPerLine ? word.slice(0, maxCharsPerLine - 1) + '…' : word;
      } else {
        lines.push(word.slice(0, maxCharsPerLine - 1) + '…');
        current = '';
      }
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = last.slice(0, Math.max(1, maxCharsPerLine - 2)) + '…';
    }
  }

  return lines;
};

const normalizeHex = (color?: string | null): string => {
  const cleaned = (color ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned;
  return '#1E3A5F';
};

export function renderBookCoverSvg(book: BookCoverInput): string {
  const baseColor = normalizeHex(book.cover_color);
  const titleLines = wrapTitle(book.title, 16, 4);
  const authorText = book.author.trim().length > 26
    ? `${book.author.trim().slice(0, 25)}…`
    : book.author.trim() || 'Nhiều tác giả';
  const categoryLabel = (book.category_code || book.category_name || 'THƯ VIỆN').toUpperCase();
  const publisherYear = [
    book.publisher?.trim() || 'NXB Thư viện',
    book.publish_year ? String(book.publish_year) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const isbnLabel = book.isbn.trim() || `BK-${String(book.id).padStart(4, '0')}`;

  const titleStartY = 128;
  const lineHeight = 26;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="34" y="${titleStartY + idx * lineHeight}" font-family="'Segoe UI', Arial, sans-serif" font-size="18.5" font-weight="700" fill="#FFFFFF" letter-spacing="-0.2">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  const dividerY = titleStartY + titleLines.length * lineHeight + 12;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="360" viewBox="0 0 240 360" role="img" aria-label="${escapeXml(book.title)}">
  <defs>
    <linearGradient id="coverGrad-${book.id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${baseColor}" stop-opacity="1"/>
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0.96"/>
    </linearGradient>
    <linearGradient id="spineShadow-${book.id}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.38"/>
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="240" height="360" rx="8" fill="url(#coverGrad-${book.id})"/>
  <rect x="0" y="0" width="18" height="360" rx="4" fill="url(#spineShadow-${book.id})"/>
  <line x1="18" y1="0" x2="18" y2="360" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="1"/>

  <circle cx="212" cy="48" r="56" fill="#FFFFFF" fill-opacity="0.06"/>
  <circle cx="196" cy="316" r="74" fill="#FFFFFF" fill-opacity="0.05"/>
  <rect x="30" y="24" width="184" height="312" rx="4" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>

  <rect x="34" y="34" width="84" height="22" rx="4" fill="#FFFFFF" fill-opacity="0.18"/>
  <text x="42" y="49" font-family="'Segoe UI', Arial, sans-serif" font-size="10.5" font-weight="700" fill="#F8FAFC" letter-spacing="0.8">${escapeXml(categoryLabel.slice(0, 12))}</text>

  <text x="34" y="80" font-family="'Segoe UI', Arial, sans-serif" font-size="9.5" fill="#E2E8F0" fill-opacity="0.85">${escapeXml(publisherYear.slice(0, 30))}</text>
  <line x1="34" y1="92" x2="90" y2="92" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/>

  ${titleSvg}

  <line x1="34" y1="${dividerY}" x2="202" y2="${dividerY}" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1"/>
  <text x="34" y="${dividerY + 22}" font-family="'Segoe UI', Arial, sans-serif" font-size="12" font-weight="600" fill="#F1F5F9">${escapeXml(authorText)}</text>

  <rect x="34" y="304" width="170" height="22" rx="4" fill="#0F172A" fill-opacity="0.35"/>
  <text x="42" y="319" font-family="Consolas, monospace" font-size="10" fill="#CBD5E1">ISBN ${escapeXml(isbnLabel)}</text>
</svg>
`;
}
