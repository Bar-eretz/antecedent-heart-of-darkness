# Heart of Darkness — Antecedent Works (Track A Living Woodcut Edition)

An illuminated, browser-native interactive adaptation of Joseph Conrad's *Heart of Darkness* (1899/1902), published under **Antecedent Works** (`OPCO-06`).

## Architecture
- `packages/antecedent-core`: Shared book-first runtime (verbatim prose engine, persistent save/export, Chapter-Skip & Auto-Read bar, Historical Marginalia & Case-Book drawer, Web Audio procedural soundscape core, and Free Part I Unlock Gate).
- `app`: Living Three.js WebGL2 woodcut renderer unifying **3D Station Tableaux** (with curated vantage anchors, Brass Loupe, and 2D woodcut character portrait slide-ins) and **3D River Passages** (with helm steering, lead-line depth sounding, steam whistle, spyglass, capstan winch, and 1-click Auto-Pilot).
- `scripts/ingest-text.mjs` & `scripts/verify-verbatim.mjs`: Verifies 100% unmodified verbatim text integrity.

## Local Commands
```bash
npm install
npm run verify:verbatim
npm run dev
npm run build
```
