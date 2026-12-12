import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const part1 = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'app', 'src', 'content', 'verbatim', 'part-1.json'), 'utf8')
);
const beatsTs = fs.readFileSync(
  path.join(ROOT, 'app', 'src', 'content', 'part1-beats.ts'),
  'utf8'
);

const byId = new Map(part1.map((p) => [p.id, p.plainText]));
const fullPart1Norm = part1.map((p) => p.plainText).join(' ').replace(/\s+/g, ' ').trim();

const cardRegex =
  /\{\s*id:\s*'(b\d+_\d+[a-z]?)'[\s\S]*?text:\s*'([^']+)'[\s\S]*?sourcePassageId:\s*'(p1_\d+)'/g;

function normalize(s) {
  return s.replace(/\s+/g, ' ').trim();
}

let match;
let cardCount = 0;
let wordCount = 0;
const errors = [];

while ((match = cardRegex.exec(beatsTs)) !== null) {
  const [, cardId, text, passageId] = match;
  cardCount++;
  wordCount += text.trim().split(/\s+/).length;

  const fullPara = byId.get(passageId);
  if (!fullPara) {
    errors.push(`Card ${cardId}: missing sourcePassageId ${passageId}`);
    continue;
  }

  const normCard = normalize(text);
  const sentences = normCard
    .split(/(?<=[.?!’”])\s+/)
    .map((s) => s.replace(/^[‘“']+|[’”']+$/g, '').trim())
    .filter((s) => s.length >= 22);

  for (const frag of sentences) {
    if (!fullPart1Norm.includes(frag)) {
      errors.push(`Mismatch in ${cardId} (${passageId}): "${frag}"`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

if (cardCount < 60) {
  throw new Error(`Expected >= 60 curated cards across 20 beats, found ${cardCount}`);
}
if (wordCount < 4500) {
  throw new Error(`Expected >= 4500 curated words for complete narrative continuity, found ${wordCount}`);
}

console.log(
  `BEATS VERBATIM OK: ${cardCount} cards across 20 Part I beats (${wordCount} curated spoken+narrative words vs. 14,258 unabridged).`
);
