import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VERBATIM_DIR = path.join(ROOT, 'app', 'src', 'content', 'verbatim');

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`Verbatim verification failed: ${msg}`);
  }
}

function loadPart(n) {
  const filePath = path.join(VERBATIM_DIR, `part-${n}.json`);
  assert(fs.existsSync(filePath), `Missing ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function main() {
  const p1 = loadPart(1);
  const p2 = loadPart(2);
  const p3 = loadPart(3);
  const manifest = JSON.parse(fs.readFileSync(path.join(VERBATIM_DIR, 'manifest.json'), 'utf8'));

  const all = [...p1, ...p2, ...p3];
  for (const chunk of all) {
    const lower = chunk.plainText.toLowerCase();
    assert(!lower.includes('gutenberg'), `Found Gutenberg trademark in ${chunk.id}`);
    assert(!lower.includes('ebook'), `Found EBook metadata in ${chunk.id}`);
    assert(chunk.plainText.length > 0, `Empty paragraph ${chunk.id}`);
  }

  assert(
    p1[0].plainText.startsWith('The Nellie, a cruising yawl, swung to her anchor'),
    'Part I opening line mismatch'
  );
  assert(
    p1[p1.length - 1].plainText.endsWith('how he would set about his work when there.”'),
    'Part I closing line mismatch'
  );
  assert(
    p3[p3.length - 1].plainText.endsWith('into the heart of an immense darkness.'),
    'Part III closing line mismatch'
  );

  // Verify Part I scene ranges partition 100% of p1 contiguously
  const ranges = manifest.part1SceneRanges;
  assert(Array.isArray(ranges) && ranges.length === 5, 'Expected 5 Part I scene ranges');
  let expectedStart = 0;
  for (const r of ranges) {
    assert(r.start === expectedStart, `Gap or overlap at ${r.sceneId}: expected ${expectedStart}, got ${r.start}`);
    assert(r.end >= r.start, `Invalid range for ${r.sceneId}`);
    assert(p1[r.start].id === r.startId && p1[r.end].id === r.endId, `ID mismatch in ${r.sceneId}`);
    expectedStart = r.end + 1;
  }
  assert(expectedStart === p1.length, `Part I scenes covered ${expectedStart} of ${p1.length} paragraphs`);

  const totalWords = all.reduce((s, p) => s + p.wordCount, 0);
  console.log(
    `VERBATIM OK: ${all.length} paragraphs, ${totalWords} total words across Parts I–III; Part I partitioned cleanly into I.1–I.5 (${p1.length} paragraphs).`
  );
}

main();
