import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'app', 'src', 'content', 'verbatim');
const PG_URL = 'https://www.gutenberg.org/cache/epub/219/pg219.txt';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function paragraphToHtml(plainText) {
  let html = escapeHtml(plainText);
  // Convert Gutenberg _italic_ markers to <em>...</em> without modifying any words
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');
  return html;
}

function stripUnderscores(plainText) {
  return plainText.replace(/_([^_]+)_/g, '$1');
}

function countWords(text) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function parsePartParagraphs(rawPartText, partNum) {
  const normalized = rawPartText.replace(/\r\n/g, '\n').trim();
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter((b) => b.length > 0 && !/^(I|II|III)$/.test(b));

  return blocks.map((raw, idx) => {
    const plainText = stripUnderscores(raw);
    return {
      id: `p${partNum}_${String(idx + 1).padStart(4, '0')}`,
      part: partNum,
      index: idx,
      html: paragraphToHtml(raw),
      plainText,
      wordCount: countWords(plainText),
    };
  });
}

async function main() {
  console.log(`Fetching clean public-domain text from ${PG_URL}...`);
  const res = await fetch(PG_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch source text: HTTP ${res.status}`);
  }
  const raw = (await res.text()).replace(/\r\n/g, '\n');

  const startMarker = 'The Nellie, a cruising yawl, swung to her anchor';
  const endMarker = 'seemed to lead into the heart of an immense darkness.';

  const startIdx = raw.indexOf(startMarker);
  const endIdx = raw.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Could not locate canonical Conrad opening/closing markers.');
  }

  const body = raw.slice(startIdx, endIdx + endMarker.length);

  // Split cleanly on standalone Roman numeral II and III headings
  const part2Match = body.match(/\n\s*II\s*\n/);
  const part3Match = body.match(/\n\s*III\s*\n/);
  if (!part2Match || !part3Match || part2Match.index === undefined || part3Match.index === undefined) {
    throw new Error('Could not locate Part II / Part III Roman numeral dividers.');
  }

  const rawPart1 = body.slice(0, part2Match.index);
  const rawPart2 = body.slice(part2Match.index + part2Match[0].length, part3Match.index);
  const rawPart3 = body.slice(part3Match.index + part3Match[0].length);

  const part1 = parsePartParagraphs(rawPart1, 1);
  const part2 = parsePartParagraphs(rawPart2, 2);
  const part3 = parsePartParagraphs(rawPart3, 3);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'part-1.json'), JSON.stringify(part1, null, 2), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'part-2.json'), JSON.stringify(part2, null, 2), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'part-3.json'), JSON.stringify(part3, null, 2), 'utf8');

  const findIdx = (arr, snippet) => {
    const i = arr.findIndex((p) => p.plainText.includes(snippet));
    if (i === -1) throw new Error(`Anchor not found: "${snippet}"`);
    return i;
  };

  const i2Start = findIdx(part1, 'I left in a French steamer');
  const i3Start = findIdx(part1, 'At last we opened a reach');
  const i4Start = findIdx(part1, 'I did not see the real significance of that wreck at once');
  const i5Start = findIdx(part1, 'I strolled up. There was no hurry.');

  const ranges = [
    { sceneId: 'I.1', start: 0, end: i2Start - 1 },
    { sceneId: 'I.2', start: i2Start, end: i3Start - 1 },
    { sceneId: 'I.3', start: i3Start, end: i4Start - 1 },
    { sceneId: 'I.4', start: i4Start, end: i5Start - 1 },
    { sceneId: 'I.5', start: i5Start, end: part1.length - 1 },
  ].map((r) => {
    const slice = part1.slice(r.start, r.end + 1);
    return {
      ...r,
      startId: slice[0].id,
      endId: slice[slice.length - 1].id,
      paragraphs: slice.length,
      words: slice.reduce((sum, p) => sum + p.wordCount, 0),
    };
  });

  const manifest = {
    title: 'Heart of Darkness',
    author: 'Joseph Conrad',
    edition: '1899/1902 Public Domain Verbatim Text',
    parts: [
      { part: 1, paragraphs: part1.length, words: part1.reduce((s, p) => s + p.wordCount, 0) },
      { part: 2, paragraphs: part2.length, words: part2.reduce((s, p) => s + p.wordCount, 0) },
      { part: 3, paragraphs: part3.length, words: part3.reduce((s, p) => s + p.wordCount, 0) },
    ],
    part1SceneRanges: ranges,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('Ingestion complete:', JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
