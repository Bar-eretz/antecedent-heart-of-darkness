import type { ContradictionThread, MarginaliaNote, PassageChunk } from '@antecedent/core';
import part1Raw from './verbatim/part-1.json';

export const PART_1_PASSAGES: PassageChunk[] = part1Raw as PassageChunk[];

export type BeatAtmosphere =
  | 'thames-mist'
  | 'roman-fog'
  | 'map-ink'
  | 'dust-motes'
  | 'cliff-smoke'
  | 'grove-gloom'
  | 'candle-flicker'
  | 'fire-embers'
  | 'moon-mist';

export interface BeatCharacterCue {
  name: string;
  role: string;
  side: 'left' | 'right';
  portraitSrc: string;
  caption?: string;
}

export interface BeatCard {
  id: string;
  speaker?: string;
  text: string;
  sourcePassageId: string;
  characterCue?: BeatCharacterCue;
  marginaliaId?: string;
  contradictionId?: string;
  cameraOffset?: [number, number, number];
}

export interface StoryBeat {
  id: string;
  order: number;
  part: 1;
  title: string;
  subtitle: string;
  mode: 'tableau' | 'river';
  scenePlate?: string;
  riverProfile?: 'coast' | 'mouth' | 'pool' | 'fire';
  darkness: number;
  audioRegion: 'thames' | 'coast' | 'outer' | 'pool' | 'central';
  atmosphere: BeatAtmosphere;
  loupeHint?: string;
  accentType?: 'none' | 'colonial-red' | 'torch-amber';
  unabridgedPassageIds: string[];
  cards: BeatCard[];
}

export const MARGINALIA_NOTES: MarginaliaNote[] = [
  {
    id: 'm1',
    code: '§1',
    sceneId: 'B03',
    passageId: 'p1_0016',
    title: 'Leopold II’s Private Estate (1885)',
    body: 'The Congo Free State was not a Belgian national colony in 1890, but King Leopold II’s personal fiefdom recognized at the Berlin Conference under anti-slavery rhetoric while operating as a brutal ivory and rubber monopoly.',
    sourceNote: 'Berlin General Act (1885); Royal Geographical Society charts',
  },
  {
    id: 'm2',
    code: '§2',
    sceneId: 'B04',
    passageId: 'p1_0020',
    title: 'The SAB & Captain Johannes Freiesleben',
    body: 'Marlow’s “Continental Trading Society” mirrors the Société Anonyme Belge pour le Commerce du Haut-Congo (Rue Bréderode, Brussels). Fresleven is modeled on Danish captain Johannes Freiesleben, killed at Tshumbiri in January 1890—the exact vacancy Conrad took.',
    sourceNote: 'Conrad’s Congo Diary & SAB archives (1890)',
  },
  {
    id: 'm3',
    code: '§3',
    sceneId: 'B11',
    passageId: 'p1_0035',
    title: 'Matadi Portage & The Cataract Railway',
    body: 'Between Matadi and Stanley Pool lay 32 impassable cataracts (Livingstone Falls). Everything—steamer boilers, provisions, ammunition—had to be hauled 200 miles overland on human shoulders while early railway blasting took a staggering toll.',
    sourceNote: 'Matadi–Kinshasa Caravan Trail records (1890–1898)',
  },
  {
    id: 'm4',
    code: '§4',
    sceneId: 'B16',
    passageId: 'p1_0051',
    title: 'The S.S. Roi des Belges (1890)',
    body: 'A real 15-ton, 75-foot wood-burning stern-wheeler drawing barely two feet of water. Conrad piloted her upriver from Kinshasa to Stanley Falls in August–September 1890 after she was hauled ashore and patched at Stanley Pool.',
    sourceNote: 'Marine Registry of the Upper Congo (1890)',
  },
  {
    id: 'm5',
    code: '§5',
    sceneId: 'B19',
    passageId: 'p1_0058',
    title: 'Camille Delcommune & Station Rivalries',
    body: 'The fever-proof Central Station Manager echoes Camille Delcommune, acting SAB director at Kinshasa who clashed bitterly with Conrad, amid cutthroat intrigue between commercial company agents and Leopold’s state officers.',
    sourceNote: 'Kinshasa Station Logs (1890)',
  },
];

export const CONTRADICTION_THREADS: ContradictionThread[] = [
  {
    id: 'ct1',
    passageId: 'p1_0017',
    phrase: 'an immense snake uncoiled',
    exhibitTitle: 'Map Erosion — Blank Space to Colonial Grid',
    exhibitText:
      'In boyhood, the unmapped white space was “delightful mystery”; by 1890, European treaties filled the interior with stations, concessions, and blood—yet Marlow notes it had become “a place of darkness.”',
    exhibitSource: '1887–1890 Congo Chart',
  },
  {
    id: 'ct2',
    passageId: 'p1_0027',
    phrase: 'weaning those ignorant millions from their horrid ways',
    exhibitTitle: 'Exhibit — Brussels Salon vs. Matadi Cliff',
    exhibitText:
      'The Aunt repeats Brussels’ humanitarian press copy verbatim, unaware that Marlow will step off the river onto chained workers in iron collars and the Grove of Death.',
    exhibitSource: 'Beats 12–13 Cross-Reference',
  },
  {
    id: 'ct3',
    passageId: 'p1_0043',
    phrase: 'in apple-pie order',
    exhibitTitle: 'Exhibit — Double-Entry Ledgers Beside the Grove',
    exhibitText:
      'Inside his hut, the Chief Accountant keeps spotless columns of ivory tallies and starched collars—twenty yards from dying carriers leaning against trees in “greenish gloom.”',
    exhibitSource: 'Outer Station Ledger',
  },
  {
    id: 'ct4',
    passageId: 'p1_0059',
    phrase: 'emissary of pity and science and progress',
    exhibitTitle: 'Exhibit — Kurtz’s Oil-Sketch of the Blindfolded Torchbearer',
    exhibitText:
      'While the Brickmaker recites European progress slogans, Kurtz’s own canvas depicts Justice/Civilization blindfolded in pitch darkness—lighted only by a sinister torch.',
    exhibitSource: 'Central Station Cabin',
  },
];

export const PART_1_BEATS: StoryBeat[] = [
  {
    id: 'B01',
    order: 1,
    part: 1,
    title: 'The Nellie at Dusk',
    subtitle: 'Gravesend Reach · Thames Estuary',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_01_nellie_thames.jpg',
    darkness: 0.05,
    audioRegion: 'thames',
    atmosphere: 'thames-mist',
    loupeHint: 'Drag to shift perspective · Toggle Brass Loupe to inspect the distant London gloom.',
    unabridgedPassageIds: ['p1_0001', 'p1_0002', 'p1_0003', 'p1_0004', 'p1_0005', 'p1_0006', 'p1_0007', 'p1_0008', 'p1_0009'],
    cards: [
      {
        id: 'b01_1',
        speaker: 'Narrator',
        text: 'The Nellie, a cruising yawl, swung to her anchor without a flutter of the sails, and was at rest. The flood had made, the wind was nearly calm, and being bound down the river, the only thing for it was to come to and wait for the turn of the tide.',
        sourcePassageId: 'p1_0001',
        cameraOffset: [0, 0, 0],
      },
      {
        id: 'b01_2',
        speaker: 'Narrator',
        text: 'The sun set; the dusk fell on the stream, and lights began to appear along the shore. And farther west on the upper reaches the place of the monstrous town was still marked ominously on the sky, a brooding gloom in sunshine, a lurid glare under the stars.',
        sourcePassageId: 'p1_0007',
        cameraOffset: [-0.3, 0.1, 0.55],
      },
      {
        id: 'b01_3',
        speaker: 'Charles Marlow',
        text: '“And this also,” said Marlow suddenly, “has been one of the dark places of the earth.”',
        sourcePassageId: 'p1_0008',
        characterCue: {
          name: 'Charles Marlow',
          role: 'Master Mariner',
          side: 'left',
          portraitSrc: './assets/portraits/marlow-calm.png',
          caption: 'Aboard the Nellie, leaning aft against the mizzen-mast.',
        },
        cameraOffset: [0.15, -0.05, 0.9],
      },
    ],
  },
  {
    id: 'B02',
    order: 2,
    part: 1,
    title: 'Roman Britain',
    subtitle: 'Nineteen Hundred Years Ago — The Other Day',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_02_roman_britain.jpg',
    darkness: 0.10,
    audioRegion: 'thames',
    atmosphere: 'roman-fog',
    loupeHint: 'Notice how the Thames vanishes into primeval marsh and Roman fog.',
    unabridgedPassageIds: ['p1_0010', 'p1_0011', 'p1_0012', 'p1_0013', 'p1_0014', 'p1_0015'],
    cards: [
      {
        id: 'b02_1',
        speaker: 'Charles Marlow',
        text: '“I was thinking of very old times, when the Romans first came here, nineteen hundred years ago—the other day .... Light came out of this river since—you say Knights? Yes; but it is like a running blaze on a plain, like a flash of lightning in the clouds. We live in the flicker—may it last as long as the old earth keeps rolling! But darkness was here yesterday.”',
        sourcePassageId: 'p1_0010',
        characterCue: {
          name: 'Charles Marlow',
          role: 'Master Mariner',
          side: 'left',
          portraitSrc: './assets/portraits/marlow-calm.png',
        },
        cameraOffset: [0, 0, 0.3],
      },
      {
        id: 'b02_2',
        speaker: 'Charles Marlow',
        text: '“Land in a swamp, march through the woods, and in some inland post feel the savagery, the utter savagery, had closed round him—all that mysterious life of the wilderness that stirs in the forest, in the jungles, in the hearts of wild men. And it has a fascination, too, that goes to work upon him. The fascination of the abomination—you know, imagine the growing regrets, the longing to escape, the powerless disgust, the surrender, the hate.”',
        sourcePassageId: 'p1_0010',
        cameraOffset: [-0.25, 0.08, 0.8],
      },
      {
        id: 'b02_3',
        speaker: 'Charles Marlow',
        text: '“The conquest of the earth, which mostly means the taking it away from those who have a different complexion or slightly flatter noses than ourselves, is not a pretty thing when you look into it too much. What redeems it is the idea only.”',
        sourcePassageId: 'p1_0012',
        cameraOffset: [0.2, 0.02, 1.0],
      },
      {
        id: 'b02_4',
        speaker: 'Charles Marlow',
        text: '“yet to understand the effect of it on me you ought to know how I got out there, what I saw, how I went up that river to the place where I first met the poor chap. It was the farthest point of navigation and the culminating point of my experience.”',
        sourcePassageId: 'p1_0014',
        cameraOffset: [0, 0, 0.4],
      },
    ],
  },
  {
    id: 'B03',
    order: 3,
    part: 1,
    title: 'The Blank Map & The Snake',
    subtitle: '1887 Congo Free State Cartography · Fleet Street',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_03_map_snake.jpg',
    darkness: 0.11,
    audioRegion: 'thames',
    atmosphere: 'map-ink',
    accentType: 'colonial-red',
    loupeHint: 'Use the Brass Loupe to trace the immense river uncoiled across the 1887 chart.',
    unabridgedPassageIds: ['p1_0016', 'p1_0017'],
    cards: [
      {
        id: 'b03_1',
        speaker: 'Charles Marlow',
        text: '“Now when I was a little chap I had a passion for maps. At that time there were many blank spaces on the earth, and when I saw one that looked particularly inviting on a map (but they all look that) I would put my finger on it and say, ‘When I grow up I will go there.’”',
        sourcePassageId: 'p1_0016',
        marginaliaId: 'm1',
        cameraOffset: [0, 0.1, 0.25],
      },
      {
        id: 'b03_2',
        speaker: 'Charles Marlow',
        text: '“True, by this time it was not a blank space any more. It had got filled since my boyhood with rivers and lakes and names. It had ceased to be a blank space of delightful mystery—a white patch for a boy to dream gloriously over. It had become a place of darkness.”',
        sourcePassageId: 'p1_0017',
        cameraOffset: [0.1, -0.05, 0.7],
      },
      {
        id: 'b03_3',
        speaker: 'Charles Marlow',
        text: '“But there was in it one river especially, a mighty big river, that you could see on the map, resembling an immense snake uncoiled, with its head in the sea, its body at rest curving afar over a vast country, and its tail lost in the depths of the land. The snake had charmed me.”',
        sourcePassageId: 'p1_0017',
        contradictionId: 'ct1',
        cameraOffset: [-0.15, -0.1, 1.1],
      },
    ],
  },
  {
    id: 'B04',
    order: 4,
    part: 1,
    title: 'Fresleven’s Grass',
    subtitle: 'The Vacancy on the River',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_04_fresleven_grass.jpg',
    darkness: 0.13,
    audioRegion: 'outer',
    atmosphere: 'dust-motes',
    loupeHint: 'Examine the deserted clearing and tall grass hiding Marlow’s predecessor.',
    unabridgedPassageIds: ['p1_0018', 'p1_0019', 'p1_0020'],
    cards: [
      {
        id: 'b04_1',
        speaker: 'Charles Marlow',
        text: '“I got my appointment—of course; and I got it very quick. It appears the Company had received news that one of their captains had been killed in a scuffle with the natives. Yes, two black hens.”',
        sourcePassageId: 'p1_0020',
        marginaliaId: 'm2',
        cameraOffset: [0, 0, 0.2],
      },
      {
        id: 'b04_2',
        speaker: 'Charles Marlow',
        text: '“I couldn’t let it rest, though; but when an opportunity offered at last to meet my predecessor, the grass growing through his ribs was tall enough to hide his bones. They were all there. And the village was deserted, the huts gaped black, rotting, all askew within the fallen enclosures.”',
        sourcePassageId: 'p1_0020',
        cameraOffset: [0.25, -0.1, 0.9],
      },
    ],
  },
  {
    id: 'B05',
    order: 5,
    part: 1,
    title: 'The Whited Sepulchre',
    subtitle: 'Company Anteroom · Brussels',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_05_brussels_anteroom.jpg',
    darkness: 0.14,
    audioRegion: 'thames',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0021', 'p1_0022', 'p1_0024'],
    cards: [
      {
        id: 'b05_1',
        speaker: 'Charles Marlow',
        text: '“In a very few hours I arrived in a city that always makes me think of a whited sepulchre.”',
        sourcePassageId: 'p1_0021',
        cameraOffset: [0, 0, 0.25],
      },
      {
        id: 'b05_2',
        speaker: 'Charles Marlow',
        text: '“Two women, one fat and the other slim, sat on straw-bottomed chairs, knitting black wool. Her dress was as plain as an umbrella-cover, and she turned round without a word and preceded me into a waiting-room.”',
        sourcePassageId: 'p1_0022',
        characterCue: {
          name: 'The Knitting Women',
          role: 'Company Anteroom',
          side: 'left',
          portraitSrc: './assets/portraits/knitting-women-knitting.png',
          caption: 'Knitting black wool as for a warm pall.',
        },
        cameraOffset: [-0.2, 0.05, 0.7],
      },
      {
        id: 'b05_3',
        speaker: 'Charles Marlow',
        text: '“She glanced at me above the glasses. The swift and indifferent placidity of that look troubled me. Often far away there I thought of these two, guarding the door of Darkness, knitting black wool as for a warm pall, one introducing, introducing continuously to the unknown, the other scrutinizing the cheery and foolish faces with unconcerned old eyes. Ave! Old knitter of black wool. Morituri te salutant.”',
        sourcePassageId: 'p1_0024',
        characterCue: {
          name: 'The Knitting Women',
          role: 'Company Anteroom',
          side: 'left',
          portraitSrc: './assets/portraits/knitting-women-gaze.png',
          caption: 'She glanced up above the glasses—uncanny and fateful.',
        },
        cameraOffset: [0.15, 0.02, 1.0],
      },
    ],
  },
  {
    id: 'B06',
    order: 6,
    part: 1,
    title: 'The Inner Sanctuary',
    subtitle: '45 Seconds with the Great Man & His Contract',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_06_company_office.jpg',
    darkness: 0.15,
    audioRegion: 'thames',
    atmosphere: 'dust-motes',
    accentType: 'colonial-red',
    unabridgedPassageIds: ['p1_0022', 'p1_0023'],
    cards: [
      {
        id: 'b06_1',
        speaker: 'Charles Marlow',
        text: '“There was a vast amount of red—good to see at any time, because one knows that some real work is done in there, a deuce of a lot of blue, a little green, smears of orange, and, on the East Coast, a purple patch, to show where the jolly pioneers of progress drink the jolly lager-beer. However, I wasn’t going into any of these. I was going into the yellow. Dead in the centre.”',
        sourcePassageId: 'p1_0022',
        cameraOffset: [0, 0.1, 0.5],
      },
      {
        id: 'b06_2',
        speaker: 'Charles Marlow',
        text: '“In about forty-five seconds I found myself again in the waiting-room with the compassionate secretary, who, full of desolation and sympathy, made me sign some document. I believe I undertook amongst other things not to disclose any trade secrets. Well, I am not going to.”',
        sourcePassageId: 'p1_0023',
        cameraOffset: [-0.15, -0.05, 0.9],
      },
    ],
  },
  {
    id: 'B07',
    order: 7,
    part: 1,
    title: 'The Cranial Doctor’s Study',
    subtitle: 'Full Verbatim Dialogue · Brussels',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_07_doctors_study.jpg',
    darkness: 0.16,
    audioRegion: 'thames',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0025', 'p1_0026'],
    cards: [
      {
        id: 'b07_1',
        speaker: 'The Company Doctor',
        text: '“Good, good for there,” he mumbled. ‘I always ask leave, in the interests of science, to measure the crania of those going out there,’ he said. ‘And when they come back, too?’ I asked. ‘Oh, I never see them,’ he remarked; ‘and, moreover, the changes take place inside, you know.’',
        sourcePassageId: 'p1_0026',
        characterCue: {
          name: 'The Company Doctor',
          role: 'Brussels Physician',
          side: 'left',
          portraitSrc: './assets/portraits/doctor-measuring.png',
          caption: 'Measuring crania back and front with brass calipers.',
        },
        cameraOffset: [0, 0, 0.45],
      },
      {
        id: 'b07_2',
        speaker: 'The Company Doctor',
        text: '‘Ever any madness in your family?’ he asked, in a matter-of-fact tone. ‘Is that question in the interests of science, too?’ ‘It would be,’ he said, without taking notice of my irritation, ‘interesting for science to watch the mental changes of individuals, on the spot, but...’ ‘Are you an alienist?’ I interrupted. ‘Every doctor should be—a little,’ answered that original, imperturbably.',
        sourcePassageId: 'p1_0026',
        characterCue: {
          name: 'The Company Doctor',
          role: 'Brussels Physician',
          side: 'left',
          portraitSrc: './assets/portraits/doctor-warning.png',
          caption: 'Lifting a warning forefinger.',
        },
        cameraOffset: [0.15, 0.05, 0.85],
      },
      {
        id: 'b07_3',
        speaker: 'The Company Doctor',
        text: '‘Avoid irritation more than exposure to the sun. Adieu. How do you English say, eh? Good-bye. Ah! Good-bye. Adieu. In the tropics one must before everything keep calm.’... He lifted a warning forefinger.... ‘Du calme, du calme.’',
        sourcePassageId: 'p1_0026',
        cameraOffset: [0.22, 0.08, 1.05],
      },
    ],
  },
  {
    id: 'B08',
    order: 8,
    part: 1,
    title: 'The Aunt’s Tea Parlour',
    subtitle: 'Peak Daylight Before Departure',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_08_aunts_parlour.jpg',
    darkness: 0.04,
    audioRegion: 'thames',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0027', 'p1_0028', 'p1_0029'],
    cards: [
      {
        id: 'b08_1',
        speaker: 'The Aunt & Marlow',
        text: 'She talked about ‘weaning those ignorant millions from their horrid ways,’ till, upon my word, she made me quite uncomfortable. I ventured to hint that the Company was run for profit.',
        sourcePassageId: 'p1_0027',
        contradictionId: 'ct2',
        characterCue: {
          name: 'Marlow’s Aunt',
          role: 'Brussels Salon',
          side: 'right',
          portraitSrc: './assets/portraits/aunt-tea.png',
          caption: '“A lower sort of apostle.”',
        },
        cameraOffset: [0, 0, 0.45],
      },
      {
        id: 'b08_1b',
        speaker: 'The Aunt & Marlow',
        text: '“‘You forget, dear Charlie, that the labourer is worthy of his hire,’ she said, brightly.',
        sourcePassageId: 'p1_0028',
        characterCue: {
          name: 'Marlow’s Aunt',
          role: 'Brussels Salon',
          side: 'right',
          portraitSrc: './assets/portraits/aunt-tea.png',
        },
        cameraOffset: [0.12, 0.02, 0.65],
      },
      {
        id: 'b08_2',
        speaker: 'Charles Marlow',
        text: '“The best way I can explain it to you is by saying that, for a second or two, I felt as though, instead of going to the centre of a continent, I were about to set off for the centre of the earth.”',
        sourcePassageId: 'p1_0029',
        cameraOffset: [-0.2, 0.05, 0.85],
      },
    ],
  },
  {
    id: 'B09',
    order: 9,
    part: 1,
    title: 'The Coast of Smiles & The Gunboat',
    subtitle: '3D River Voyage · Firing Into a Continent',
    mode: 'river',
    riverProfile: 'coast',
    darkness: 0.22,
    audioRegion: 'coast',
    atmosphere: 'thames-mist',
    unabridgedPassageIds: ['p1_0030', 'p1_0031'],
    cards: [
      {
        id: 'b09_1',
        speaker: 'Charles Marlow',
        text: '“I watched the coast. Watching a coast as it slips by the ship is like thinking about an enigma. There it is before you—smiling, frowning, inviting, grand, mean, insipid, or savage, and always mute with an air of whispering, ‘Come and find out.’”',
        sourcePassageId: 'p1_0030',
      },
      {
        id: 'b09_2',
        speaker: 'Charles Marlow',
        text: '“Once, I remember, we came upon a man-of-war anchored off the coast. There wasn’t even a shed there, and she was shelling the bush. In the empty immensity of earth, sky, and water, there she was, incomprehensible, firing into a continent.”',
        sourcePassageId: 'p1_0030',
      },
      {
        id: 'b09_3',
        speaker: 'Charles Marlow',
        text: '“Pop, would go one of the six-inch guns; a small flame would dart and vanish, a little white smoke would disappear, a tiny projectile would give a feeble screech—and nothing happened. Nothing could happen.”',
        sourcePassageId: 'p1_0030',
      },
    ],
  },
  {
    id: 'B10',
    order: 10,
    part: 1,
    title: 'Mouth of the Snake — The Swede’s Steamer',
    subtitle: '3D River Voyage · Boma to Matadi',
    mode: 'river',
    riverProfile: 'mouth',
    darkness: 0.30,
    audioRegion: 'coast',
    atmosphere: 'thames-mist',
    unabridgedPassageIds: ['p1_0032', 'p1_0033'],
    cards: [
      {
        id: 'b10_1',
        speaker: 'The Swedish Captain',
        text: '“‘Been living there?’ he asked. I said, ‘Yes.’ ‘Fine lot these government chaps—are they not?’ he went on, speaking English with great precision and considerable bitterness. ‘It is funny what some people will do for a few francs a month. I wonder what becomes of that kind when it goes upcountry?’”',
        sourcePassageId: 'p1_0033',
        characterCue: {
          name: 'The Swedish Captain',
          role: 'River Steamer Bridge',
          side: 'right',
          portraitSrc: './assets/portraits/swede-captain.png',
          caption: '“Keep one eye ahead vigilantly.”',
        },
      },
      {
        id: 'b10_2',
        speaker: 'The Swedish Captain',
        text: '“‘Don’t be too sure,’ he continued. ‘The other day I took up a man who hanged himself on the road. He was a Swede, too.’ ‘Hanged himself! Why, in God’s name?’ I cried. He kept on looking out watchfully. ‘Who knows? The sun too much for him, or the country perhaps.’”',
        sourcePassageId: 'p1_0033',
        characterCue: {
          name: 'The Swedish Captain',
          role: 'River Steamer Bridge',
          side: 'right',
          portraitSrc: './assets/portraits/swede-captain.png',
        },
      },
    ],
  },
  {
    id: 'B11',
    order: 11,
    part: 1,
    title: 'Matadi — Boiler & Objectless Blasting',
    subtitle: 'The Outer Station Hillside',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_11_matadi_boiler.jpg',
    darkness: 0.35,
    audioRegion: 'outer',
    atmosphere: 'cliff-smoke',
    loupeHint: 'Inspect the wallowing boiler, broken truck, and cliff smoke.',
    unabridgedPassageIds: ['p1_0034', 'p1_0035'],
    cards: [
      {
        id: 'b11_1',
        speaker: 'The Swedish Captain',
        text: '“‘There’s your Company’s station,’ said the Swede, pointing to three wooden barrack-like structures on the rocky slope. ‘I will send your things up. Four boxes did you say? So. Farewell.’”',
        sourcePassageId: 'p1_0034',
        marginaliaId: 'm3',
        cameraOffset: [0, 0, 0.3],
      },
      {
        id: 'b11_2',
        speaker: 'Charles Marlow',
        text: '“A heavy and dull detonation shook the ground, a puff of smoke came out of the cliff, and that was all. No change appeared on the face of the rock. They were building a railway. The cliff was not in the way or anything; but this objectless blasting was all the work going on.”',
        sourcePassageId: 'p1_0035',
        cameraOffset: [-0.25, 0.1, 0.85],
      },
    ],
  },
  {
    id: 'B12',
    order: 12,
    part: 1,
    title: 'The Chain-Gang Path',
    subtitle: 'Six Men Connected by Iron Collars',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_12_chain_gang.jpg',
    darkness: 0.39,
    audioRegion: 'outer',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0036', 'p1_0037'],
    cards: [
      {
        id: 'b12_1',
        speaker: 'Charles Marlow',
        text: '“I could see every rib, the joints of their limbs were like knots in a rope; each had an iron collar on his neck, and all were connected together with a chain whose bights swung between them, rhythmically clinking. They passed me within six inches, without a glance, with that complete, deathlike indifference of unhappy savages.”',
        sourcePassageId: 'p1_0036',
        cameraOffset: [0, 0, 0.4],
      },
      {
        id: 'b12_2',
        speaker: 'Charles Marlow',
        text: '“But as I stood on this hillside, I foresaw that in the blinding sunshine of that land I would become acquainted with a flabby, pretending, weak-eyed devil of a rapacious and pitiless folly.”',
        sourcePassageId: 'p1_0037',
        cameraOffset: [0.2, 0.05, 0.9],
      },
    ],
  },
  {
    id: 'B13',
    order: 13,
    part: 1,
    title: 'The Grove of Death',
    subtitle: 'Greenish Gloom · Delayed Decoding',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_13_grove_of_death.jpg',
    darkness: 0.45,
    audioRegion: 'outer',
    atmosphere: 'grove-gloom',
    loupeHint: 'Sweep the Brass Loupe into the deep cross-hatched roots beneath the trees.',
    unabridgedPassageIds: ['p1_0038', 'p1_0039', 'p1_0040', 'p1_0041'],
    cards: [
      {
        id: 'b13_1',
        speaker: 'Charles Marlow',
        text: '“They were dying slowly—it was very clear. They were not enemies, they were not criminals, they were nothing earthly now—nothing but black shadows of disease and starvation, lying confusedly in the greenish gloom.”',
        sourcePassageId: 'p1_0040',
        cameraOffset: [0, 0, 0.45],
      },
      {
        id: 'b13_2',
        speaker: 'Charles Marlow',
        text: '“He had tied a bit of white worsted round his neck—Why? Where did he get it? It looked startling round his black neck, this bit of white thread from beyond the seas.”',
        sourcePassageId: 'p1_0040',
        cameraOffset: [-0.2, -0.15, 1.15],
      },
    ],
  },
  {
    id: 'B14',
    order: 14,
    part: 1,
    title: 'The Chief Accountant’s Hut',
    subtitle: 'Full Verbatim Dialogue · First Naming of Mr. Kurtz',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_14_accountant_hut.jpg',
    darkness: 0.41,
    audioRegion: 'outer',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0042', 'p1_0043', 'p1_0044', 'p1_0045', 'p1_0046', 'p1_0047', 'p1_0048'],
    cards: [
      {
        id: 'b14_1',
        speaker: 'The Chief Accountant',
        text: '“I’ve been teaching one of the native women about the station. It was difficult. She had a distaste for the work.” Thus this man had verily accomplished something. And he was devoted to his books, which were in apple-pie order.',
        sourcePassageId: 'p1_0043',
        contradictionId: 'ct3',
        characterCue: {
          name: 'The Chief Accountant',
          role: 'Outer Station',
          side: 'left',
          portraitSrc: './assets/portraits/accountant-immaculate.png',
          caption: 'Starched collar, snowy cuffs, spotless ledger.',
        },
        cameraOffset: [0, 0, 0.4],
      },
      {
        id: 'b14_2',
        speaker: 'The Chief Accountant',
        text: '“One day he remarked, without lifting his head, ‘In the interior you will no doubt meet Mr. Kurtz.’ ‘He is a very remarkable person.’ Mr. Kurtz was at present in charge of a trading-post, a very important one, in the true ivory-country, at ‘the very bottom of there. Sends in as much ivory as all the others put together...’”',
        sourcePassageId: 'p1_0046',
        characterCue: {
          name: 'The Chief Accountant',
          role: 'Outer Station',
          side: 'left',
          portraitSrc: './assets/portraits/accountant-immaculate.png',
        },
        cameraOffset: [0.15, 0.05, 0.75],
      },
      {
        id: 'b14_3',
        speaker: 'The Chief Accountant',
        text: '“‘What a frightful row,’ he said. ‘He does not hear.’ ‘What! Dead?’ I asked, startled. ‘No, not yet,’ he answered, with great composure. ‘When one has got to make correct entries, one comes to hate those savages—hate them to the death.’”',
        sourcePassageId: 'p1_0047',
        characterCue: {
          name: 'The Chief Accountant',
          role: 'Outer Station',
          side: 'left',
          portraitSrc: './assets/portraits/accountant-annoyed.png',
          caption: '“It is extremely difficult to guard against clerical errors in this climate.”',
        },
        cameraOffset: [-0.1, 0.02, 1.0],
      },
      {
        id: 'b14_4',
        speaker: 'The Chief Accountant',
        text: '‘When you see Mr. Kurtz’ he went on, ‘tell him from me that everything here’—he glanced at the deck—‘is very satisfactory. ‘Oh, he will go far, very far,’ he began again. ‘He will be a somebody in the Administration before long. They, above—the Council in Europe, you know—mean him to be.’',
        sourcePassageId: 'p1_0047',
        characterCue: {
          name: 'The Chief Accountant',
          role: 'Outer Station',
          side: 'left',
          portraitSrc: './assets/portraits/accountant-annoyed.png',
        },
        cameraOffset: [0, 0, 0.6],
      },
    ],
  },
  {
    id: 'B15',
    order: 15,
    part: 1,
    title: 'The 200-Mile Caravan Trail',
    subtitle: 'Sixty Men Under 60-lb Loads',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_15_caravan_trail.jpg',
    darkness: 0.46,
    audioRegion: 'outer',
    atmosphere: 'dust-motes',
    unabridgedPassageIds: ['p1_0049', 'p1_0050'],
    cards: [
      {
        id: 'b15_1',
        speaker: 'Charles Marlow',
        text: '“Next day I left that station at last, with a caravan of sixty men, for a two-hundred-mile tramp.',
        sourcePassageId: 'p1_0049',
        cameraOffset: [0, 0, 0.35],
      },
      {
        id: 'b15_1b',
        speaker: 'Charles Marlow',
        text: '“No use telling you much about that. Paths, paths, everywhere; a stamped-in network of paths spreading over the empty land, through the long grass, through burnt grass, through thickets, down and up chilly ravines, up and down stony hills ablaze with heat; and a solitude, a solitude, nobody, not a hut.',
        sourcePassageId: 'p1_0050',
        cameraOffset: [0.1, 0.03, 0.65],
      },
      {
        id: 'b15_2',
        speaker: 'Charles Marlow',
        text: '“Perhaps on some quiet night the tremor of far-off drums, sinking, swelling, a tremor vast, faint; a sound weird, appealing, suggestive, and wild—and perhaps with as profound a meaning as the sound of bells in a Christian country.”',
        sourcePassageId: 'p1_0050',
        cameraOffset: [0.25, 0.08, 0.95],
      },
    ],
  },
  {
    id: 'B16',
    order: 16,
    part: 1,
    title: 'The Wreck in Stanley Pool',
    subtitle: '3D River Approach · Fishing Up the Tin-Pot Steamer',
    mode: 'river',
    riverProfile: 'pool',
    darkness: 0.50,
    audioRegion: 'pool',
    atmosphere: 'thames-mist',
    unabridgedPassageIds: ['p1_0051'],
    cards: [
      {
        id: 'b16_1',
        speaker: 'Charles Marlow',
        text: '“The steamer was sunk. They had started two days before in a sudden hurry up the river with the manager on board, in charge of some volunteer skipper, and before they had been out three hours they tore the bottom out of her on stones, and she sank near the south bank.”',
        sourcePassageId: 'p1_0051',
        marginaliaId: 'm4',
      },
      {
        id: 'b16_2',
        speaker: 'Charles Marlow',
        text: '“As a matter of fact, I had plenty to do in fishing my command out of the river. I had to set about it the very next day. That, and the repairs when I brought the pieces to the station, took some months.”',
        sourcePassageId: 'p1_0051',
      },
    ],
  },
  {
    id: 'B17',
    order: 17,
    part: 1,
    title: 'The Manager’s Clay Hut',
    subtitle: 'Full Verbatim Interview · Central Station',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_17_manager_hut.jpg',
    darkness: 0.53,
    audioRegion: 'central',
    atmosphere: 'candle-flicker',
    unabridgedPassageIds: ['p1_0052', 'p1_0053', 'p1_0054'],
    cards: [
      {
        id: 'b17_1',
        speaker: 'The Manager',
        text: '“He originated nothing, he could keep the routine going—that’s all. But he was great. Once when various tropical diseases had laid low almost every ‘agent’ in the station, he was heard to say, ‘Men who come out here should have no entrails.’ He sealed the utterance with that smile of his, as though it had been a door opening into a darkness he had in his keeping.',
        sourcePassageId: 'p1_0052',
        characterCue: {
          name: 'Central Station Manager',
          role: 'Stanley Pool',
          side: 'left',
          portraitSrc: './assets/portraits/manager-hollow.png',
          caption: '“Perhaps there was nothing within him.”',
        },
        cameraOffset: [0, 0, 0.4],
      },
      {
        id: 'b17_2',
        speaker: 'The Manager & Marlow',
        text: 'I interrupted him by saying I had heard of Mr. Kurtz on the coast. ‘Ah! So they talk of him down there,’ he murmured to himself. Then he began again, assuring me Mr. Kurtz was the best agent he had, an exceptional man, of the greatest importance to the Company; therefore I could understand his anxiety.',
        sourcePassageId: 'p1_0053',
        characterCue: {
          name: 'Central Station Manager',
          role: 'Stanley Pool',
          side: 'left',
          portraitSrc: './assets/portraits/manager-calculating.png',
          caption: 'Playing with a stick of sealing-wax until it snaps.',
        },
        cameraOffset: [0.15, -0.05, 0.8],
      },
      {
        id: 'b17_3',
        speaker: 'The Manager & Marlow',
        text: '“‘How can I tell?’ I said. ‘I haven’t even seen the wreck yet—some months, no doubt.’ ‘Some months,’ he said. ‘Well, let us say three months before we can make a start. Yes. That ought to do the affair.’”',
        sourcePassageId: 'p1_0053',
        characterCue: {
          name: 'Central Station Manager',
          role: 'Stanley Pool',
          side: 'left',
          portraitSrc: './assets/portraits/manager-calculating.png',
        },
        cameraOffset: [-0.15, 0, 1.0],
      },
    ],
  },
  {
    id: 'B18',
    order: 18,
    part: 1,
    title: 'The Burning Grass Shed',
    subtitle: '3D River Shore · Pilgrims & The Leaking Pail',
    mode: 'river',
    riverProfile: 'fire',
    darkness: 0.55,
    audioRegion: 'pool',
    atmosphere: 'fire-embers',
    unabridgedPassageIds: ['p1_0055'],
    cards: [
      {
        id: 'b18_1',
        speaker: 'Charles Marlow',
        text: '“One evening a grass shed full of calico, cotton prints, beads, and I don’t know what else, burst into a blaze so suddenly that you would have thought the earth had opened to let an avenging fire consume all that trash.”',
        sourcePassageId: 'p1_0055',
      },
      {
        id: 'b18_2',
        speaker: 'Charles Marlow',
        text: '“the stout man with moustaches came tearing down to the river, a tin pail in his hand, assured me that everybody was ‘behaving splendidly, splendidly,’ dipped about a quart of water and tore back again. I noticed there was a hole in the bottom of his pail.”',
        sourcePassageId: 'p1_0055',
      },
    ],
  },
  {
    id: 'B19',
    order: 19,
    part: 1,
    title: 'The Brickmaker’s Candlelit Cabin',
    subtitle: 'Kurtz’s Sketch & The Gang of Virtue',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_19_brickmaker_cabin.jpg',
    darkness: 0.57,
    audioRegion: 'central',
    atmosphere: 'candle-flicker',
    accentType: 'torch-amber',
    loupeHint: 'Examine the candlelight and Kurtz’s dark oil-sketch in the margin.',
    unabridgedPassageIds: ['p1_0056', 'p1_0057', 'p1_0058', 'p1_0059', 'p1_0060'],
    cards: [
      {
        id: 'b19_1',
        speaker: 'The Brickmaker',
        text: 'Then I noticed a small sketch in oils, on a panel, representing a woman, draped and blindfolded, carrying a lighted torch. The background was sombre—almost black. The movement of the woman was stately, and the effect of the torchlight on the face was sinister.',
        sourcePassageId: 'p1_0057',
        marginaliaId: 'm5',
        characterCue: {
          name: 'The Brickmaker',
          role: 'First-Class Agent',
          side: 'left',
          portraitSrc: './assets/portraits/brickmaker-flattering.png',
          caption: 'Holding a candle stuck in an empty champagne bottle.',
        },
        cameraOffset: [0, 0, 0.4],
      },
      {
        id: 'b19_2',
        speaker: 'The Brickmaker & Marlow',
        text: 'To my question he said Mr. Kurtz had painted this—in this very station more than a year ago—while waiting for means to go to his trading post. ‘Tell me, pray,’ said I, ‘who is this Mr. Kurtz?’',
        sourcePassageId: 'p1_0058',
        characterCue: {
          name: 'Kurtz’s Oil-Sketch',
          role: 'Painted at Central Station',
          side: 'right',
          portraitSrc: './assets/portraits/kurtz-torchbearer-raw.jpg',
          caption: '“The effect of the torchlight on the face was sinister.”',
        },
        cameraOffset: [0.22, 0.08, 0.9],
      },
      {
        id: 'b19_3',
        speaker: 'The Brickmaker & Marlow',
        text: '“‘The chief of the Inner Station,’ he answered in a short tone, looking away. ‘He is a prodigy,’ he said at last. ‘He is an emissary of pity and science and progress, and devil knows what else. We want,’ he began to declaim suddenly, ‘for the guidance of the cause intrusted to us by Europe, so to speak, higher intelligence, wide sympathies, a singleness of purpose.’',
        sourcePassageId: 'p1_0059',
        contradictionId: 'ct4',
        characterCue: {
          name: 'The Brickmaker',
          role: 'First-Class Agent',
          side: 'left',
          portraitSrc: './assets/portraits/brickmaker-probing.png',
          caption: '“His little eyes glittered like mica discs—pumping me.”',
        },
        cameraOffset: [-0.15, 0, 0.75],
      },
      {
        id: 'b19_4',
        speaker: 'The Brickmaker & Marlow',
        text: '“‘You are of the new gang—the gang of virtue. The same people who sent him specially also recommended you.’ ‘Do you read the Company’s confidential correspondence?’ I asked. ‘When Mr. Kurtz,’ I continued, severely, ‘is General Manager, you won’t have the opportunity.’”',
        sourcePassageId: 'p1_0059',
        characterCue: {
          name: 'The Brickmaker',
          role: 'First-Class Agent',
          side: 'left',
          portraitSrc: './assets/portraits/brickmaker-probing.png',
        },
        cameraOffset: [0.1, -0.05, 1.0],
      },
    ],
  },
  {
    id: 'B20',
    order: 20,
    part: 1,
    title: 'Moonlit Deck & Upriver Curtain',
    subtitle: 'Rivets, The Eldorado Gang & Part I Close',
    mode: 'tableau',
    scenePlate: './assets/scenes/scene_20_upriver_moonlight.jpg',
    darkness: 0.60,
    audioRegion: 'central',
    atmosphere: 'moon-mist',
    unabridgedPassageIds: [
      'p1_0061', 'p1_0062', 'p1_0063', 'p1_0064', 'p1_0065', 'p1_0066',
      'p1_0067', 'p1_0068', 'p1_0069', 'p1_0070', 'p1_0071', 'p1_0072', 'p1_0073', 'p1_0074',
    ],
    cards: [
      {
        id: 'b20_1',
        speaker: 'Charles Marlow',
        text: '“No, it is impossible; it is impossible to convey the life-sensation of any given epoch of one’s existence—that which makes its truth, its meaning—its subtle and penetrating essence. It is impossible. We live, as we dream—alone....”',
        sourcePassageId: 'p1_0063',
        characterCue: {
          name: 'Charles Marlow',
          role: 'Aboard the Nellie in Pitch Dark',
          side: 'left',
          portraitSrc: './assets/portraits/marlow-haunted.png',
          caption: 'No more to his listeners than a voice in the night-air.',
        },
        cameraOffset: [0, 0, 0.35],
      },
      {
        id: 'b20_2',
        speaker: 'Marlow & Boiler-Maker',
        text: '“I slapped him on the back and shouted, ‘We shall have rivets!’ He scrambled to his feet exclaiming, ‘No! Rivets!’ ‘Good for you!’ he cried. ‘After all,’ said the boiler-maker in a reasonable tone, ‘why shouldn’t we get the rivets?’ ‘They’ll come in three weeks,’ I said confidently.”',
        sourcePassageId: 'p1_0070',
        cameraOffset: [-0.2, 0.05, 0.75],
      },
      {
        id: 'b20_3',
        speaker: 'Charles Marlow',
        text: '“This devoted band called itself the Eldorado Exploring Expedition, and I believe they were sworn to secrecy. To tear treasure out of the bowels of the land was their desire, with no more moral purpose at the back of it than there is in burglars breaking into a safe.”',
        sourcePassageId: 'p1_0072',
        cameraOffset: [0.2, 0.02, 0.9],
      },
      {
        id: 'b20_4',
        speaker: 'Charles Marlow',
        text: '“I had plenty of time for meditation, and now and then I would give some thought to Kurtz. I wasn’t very interested in him. No. Still, I was curious to see whether this man, who had come out equipped with moral ideas of some sort, would climb to the top after all and how he would set about his work when there.”',
        sourcePassageId: 'p1_0074',
        characterCue: {
          name: 'Charles Marlow',
          role: 'End of Part I',
          side: 'left',
          portraitSrc: './assets/portraits/marlow-haunted.png',
        },
        cameraOffset: [0, 0.05, 1.1],
      },
    ],
  },
];

// Roadmap placeholder scenes for Parts II & III (Gate 5)
export interface LockedPartRoadmap {
  id: string;
  part: 2 | 3;
  title: string;
  subtitle: string;
  mode: 'tableau' | 'river';
}

export const LOCKED_ROADMAP: LockedPartRoadmap[] = [
  { id: 'II.1', part: 2, title: 'The Prehistoric River', subtitle: 'Snags, fireman’s gauge & hidden drums', mode: 'river' },
  { id: 'II.2', part: 2, title: 'The Reed Hut & Towson’s Book', subtitle: '“Wood for you. Hurry up. Approach cautiously.”', mode: 'tableau' },
  { id: 'II.3', part: 2, title: 'The White Fog & Arrow Ambush', subtitle: 'Blind sounding & the shrieking steam-whistle', mode: 'river' },
  { id: 'II.4', part: 2, title: 'Blood in the Shoes & The Report', subtitle: '“Exterminate all the brutes!”', mode: 'tableau' },
  { id: 'II.5', part: 2, title: 'Sighting the Inner Station', subtitle: 'The Harlequin beside the ornamental fence-knobs', mode: 'river' },
  { id: 'III.1', part: 3, title: 'The Harlequin, Skulls & Stretcher', subtitle: 'Field-glasses reveal the fence-knobs', mode: 'tableau' },
  { id: 'III.2', part: 3, title: 'Midnight in the Grass & Current', subtitle: 'Intercepting Kurtz crawling ashore', mode: 'river' },
  { id: 'III.3', part: 3, title: 'The Packet, Whisper & Intended', subtitle: '“The horror! The horror!” & Marlow’s Lie', mode: 'tableau' },
  { id: 'III.4', part: 3, title: 'The Offing Barred by Black Clouds', subtitle: 'Thames Coda — “heart of an immense darkness”', mode: 'river' },
];
