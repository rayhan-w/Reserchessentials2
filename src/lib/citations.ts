// Citation helpers for research papers
// Generates APA, MLA, and BibTeX strings from post metadata.

export interface CitationSource {
  title: string;
  authors?: string | null; // comma-separated
  publication_year?: number | null;
  journal?: string | null;
  publisher?: string | null;
  doi?: string | null;
  url?: string | null;
  fallback_author?: string; // profile name when authors empty
  fallback_year?: number;   // year from created_at
}

const splitAuthors = (raw?: string | null): string[] => {
  if (!raw) return [];
  return raw
    .split(/[,;]| and /i)
    .map((a) => a.trim())
    .filter(Boolean);
};

// "Jane Doe" -> "Doe, J."
const apaAuthor = (full: string): string => {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((n) => `${n[0]?.toUpperCase()}.`)
    .join(' ');
  return `${last}, ${initials}`;
};

// "Jane Doe" -> "Doe, Jane"
const mlaPrimaryAuthor = (full: string): string => {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  const rest = parts.slice(0, -1).join(' ');
  return `${last}, ${rest}`;
};

const joinApa = (list: string[]): string => {
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]}, & ${list[1]}`;
  return `${list.slice(0, -1).join(', ')}, & ${list[list.length - 1]}`;
};

export function formatAPA(src: CitationSource): string {
  const authorList = splitAuthors(src.authors);
  const authors =
    authorList.length > 0
      ? joinApa(authorList.map(apaAuthor))
      : src.fallback_author
      ? apaAuthor(src.fallback_author)
      : 'Unknown Author';
  const year = src.publication_year ?? src.fallback_year ?? 'n.d.';
  const title = src.title.replace(/\.$/, '');
  const venue = src.journal || src.publisher;
  const venuePart = venue ? ` *${venue}*.` : '';
  const doiPart = src.doi
    ? ` https://doi.org/${src.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}`
    : src.url
    ? ` ${src.url}`
    : '';
  return `${authors} (${year}). ${title}.${venuePart}${doiPart}`.trim();
}

export function formatMLA(src: CitationSource): string {
  const authorList = splitAuthors(src.authors);
  let authors: string;
  if (authorList.length === 0) {
    authors = src.fallback_author ? mlaPrimaryAuthor(src.fallback_author) : 'Unknown Author';
  } else if (authorList.length === 1) {
    authors = mlaPrimaryAuthor(authorList[0]);
  } else if (authorList.length === 2) {
    authors = `${mlaPrimaryAuthor(authorList[0])}, and ${authorList[1]}`;
  } else {
    authors = `${mlaPrimaryAuthor(authorList[0])}, et al`;
  }
  const year = src.publication_year ?? src.fallback_year ?? 'n.d.';
  const title = `"${src.title.replace(/\.$/, '')}."`;
  const venue = src.journal || src.publisher;
  const venuePart = venue ? ` *${venue}*,` : '';
  const doiPart = src.doi
    ? ` doi:${src.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}.`
    : src.url
    ? ` ${src.url}.`
    : '';
  return `${authors}. ${title}${venuePart} ${year}.${doiPart}`.trim();
}

export function formatBibTeX(src: CitationSource, citeKey?: string): string {
  const authorList = splitAuthors(src.authors);
  const authors =
    authorList.length > 0
      ? authorList.join(' and ')
      : src.fallback_author || 'Unknown';
  const year = src.publication_year ?? src.fallback_year ?? '';
  const firstAuthorLast = (authorList[0] || src.fallback_author || 'unknown')
    .trim()
    .split(/\s+/)
    .pop()!
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const key = citeKey || `${firstAuthorLast}${year || ''}`;
  const type = src.journal ? 'article' : 'misc';
  const lines = [
    `@${type}{${key},`,
    `  title   = {${src.title}},`,
    `  author  = {${authors}},`,
  ];
  if (year) lines.push(`  year    = {${year}},`);
  if (src.journal) lines.push(`  journal = {${src.journal}},`);
  if (src.publisher) lines.push(`  publisher = {${src.publisher}},`);
  if (src.doi)
    lines.push(
      `  doi     = {${src.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}},`,
    );
  if (src.url) lines.push(`  url     = {${src.url}},`);
  lines.push('}');
  return lines.join('\n');
}
