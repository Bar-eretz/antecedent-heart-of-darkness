# Asset & Text Provenance — *Heart of Darkness* (Antecedent Works)

## 1. Literary Source Text (Triple-Lock Public Domain Clearance: PASS)
- **Title:** *Heart of Darkness* (serialized *Blackwood's Edinburgh Magazine*, Feb–Apr 1899; book edition 1902)
- **Author:** Joseph Conrad (1857–1924, died Aug 3, 1924 — globally public domain)
- **Source File:** Public-domain clean English text sourced from Project Gutenberg EBook #219 (`https://www.gutenberg.org/cache/epub/219/pg219.txt`), with **all Gutenberg headers, footers, metadata, and trademarks stripped** at ingestion and verified by `scripts/verify-verbatim.mjs` and `scripts/verify-beats.mjs`.

## 2. Pre-1900 Public-Domain Archival Engravings & Cartography (Wikimedia Commons)
1. `congo-map-1887.jpg` (also mounted as `scenes/scene_03_map_snake.jpg`) — *Map of Congo Free State and West Coast of Africa* (c. 1887, Wikimedia Commons, Public Domain)
2. `congo-map-1890.gif` — *Map of Congo Free State (ca. 1890)* (c. 1890, Wikimedia Commons, Public Domain)
3. `stanley-ville-danvers-1885.jpg` — *La Ville d'Anvers Steamer* from Henry Morton Stanley, *The Congo and the Founding of Its Free State* (1885, Wikimedia Commons, Public Domain)
4. `stanley-upper-congo-1885.jpg` — *The Banks of the Upper Congo* from Henry Morton Stanley, *The Congo and the Founding of Its Free State* (1885, Wikimedia Commons, Public Domain)
5. `stanley-le-stanley-1885.jpg` — *The Sectional Steamer Le Stanley Leaving Vivi Beach* from Henry Morton Stanley, *The Congo and the Founding of Its Free State* (1885, Wikimedia Commons, Public Domain)

## 3. Procedural 3D Woodcut Shaders & Web Audio
- All 3D cross-hatching Tonal Art Maps, rag paper grain, depth-relief heightmaps, botanical silhouettes, sculpted 3D river terrain/stern-wheeler geometry, and Web Audio soundscapes are deterministically synthesized in TypeScript / Canvas2D / WebGL2 at runtime.

## 4. Path A Woodcut Scene Plates & 2D Character Expression Plates (Chairman-Approved Disclosure)
Per explicit Chairman direction approving **Path A** (high-detail 19th-century Doré/Bewick woodcut environmental tableaux + between-sentence character portrait expression overlays), the following assets were generated via AI woodcut synthesis and post-processed via `scripts/process-woodcuts.ps1`:
- **15 Widescreen 16:9 Environmental Woodcut Plates (`app/public/assets/scenes/`):** `scene_01_nellie_thames.jpg`, `scene_02_roman_britain.jpg`, `scene_04_fresleven_grass.jpg`, `scene_05_brussels_anteroom.jpg`, `scene_06_company_office.jpg`, `scene_07_doctors_study.jpg`, `scene_08_aunts_parlour.jpg`, `scene_11_matadi_boiler.jpg`, `scene_12_chain_gang.jpg`, `scene_13_grove_of_death.jpg`, `scene_14_accountant_hut.jpg`, `scene_15_caravan_trail.jpg`, `scene_17_manager_hut.jpg`, `scene_19_brickmaker_cabin.jpg`, `scene_20_upriver_moonlight.jpg`.
- **15 Transparent 2D Character & Sketch Plates (`app/public/assets/portraits/`):** `marlow-calm.png`, `marlow-haunted.png`, `knitting-women-knitting.png`, `knitting-women-gaze.png`, `doctor-measuring.png`, `doctor-warning.png`, `aunt-tea.png`, `swede-captain.png`, `accountant-immaculate.png`, `accountant-annoyed.png`, `manager-hollow.png`, `manager-calculating.png`, `brickmaker-flattering.png`, `brickmaker-probing.png`, and `kurtz-torchbearer-raw.jpg` (now rendered physically inside the 3D multiplane scene Layer 2 rather than floating HTML overlays).
- **12 Transparent 3D Multiplane Diorama & Streaming River Woodcut Cutouts (`app/public/assets/layers/`):**
  - *Foreground Proscenium Framing Cutouts (Layer 3, `z=+2.75`):* `fg-ship-rigging.png`, `fg-victorian-arch.png`, `fg-jungle-lianas.png`, `fg-cabin-frame.png`, `fg-marsh-reeds.png`.
  - *3D Streaming River Boat Bow, Botanical Cutouts & Landmarks:* `river-bow-steamer.png`, `river-tree-palm.png`, `river-tree-canopy.png`, `river-tree-mangrove.png`, `river-gunboat-woodcut.png`, `river-wreck-woodcut.png`, `river-fire-shed-woodcut.png`.
