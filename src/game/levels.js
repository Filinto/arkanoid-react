// Level maps. Each character in the map string is a brick.
// Legend:
//   .  empty
//   W O C G R B P Y  colored bricks (1 hit)
//   S  silver (multi-hit, scales with level)
//   #  gold (indestructible)
//   *  bomb (destroys neighbors in radius)

export const LEVEL_COLS = 13;

export const LEVELS = [
  // 1 — classic rainbow
  [
    'RRRRRRRRRRRRR',
    'OOOOOOOOOOOOO',
    'YYYYYYYYYYYYY',
    'GGGGGGGGGGGGG',
    'CCCCCCCCCCCCC',
    'BBBBBBBBBBBBB',
  ],
  // 2 — pyramid with silver
  [
    '......S......',
    '.....SRS.....',
    '....SRORS....',
    '...SROYORS...',
    '..SROYGYORS..',
    '.SROYGCGYORS.',
  ],
  // 3 — walls of gold + bombs
  [
    '#############',
    '.R.*.R.*.R.*.',
    '.O.O.O.O.O.O.',
    '.Y.*.Y.*.Y.*.',
    '.G.G.G.G.G.G.',
    '.R.*.R.*.R.*.',
  ],
  // 4 — checker with bombs
  [
    'R.O.Y.G.C.B.P',
    '.O.Y.G.C.B.P.',
    'Y.G.*.B.P.R.O',
    '.G.*.B.P.R.O.',
    'C.B.P.R.O.Y.G',
    '.B.P.R.O.Y.G.',
  ],
  // 5 — fortress
  [
    '#SSSSSSSSSSS#',
    '#R.........R#',
    '#.OYGCBP.YG.#',
    '#.PBCGYO.CB.#',
    '#R....*....R#',
    '#SSSSSSSSSSS#',
  ],
  // 6 — diamond
  [
    '......R......',
    '.....RYR.....',
    '....RYOYR....',
    '...RYOROYR...',
    '....YOSOY....',
    '.....OSO.....',
    '......*......',
  ],
  // 7 — spiral
  [
    '#############',
    '#...........#',
    '#.RRRRRRRR#.#',
    '#.R......R#.#',
    '#.R.*BB*.R#.#',
    '#.RRRRRRRR#.#',
    '#...........#',
  ],
  // 8 — corridor of silver + bomb core
  [
    'SSSSSSSSSSSSS',
    'S...........S',
    'S.RYGCBPYGCR.S',
    'S....***....S',
    'S.RYGCBPYGCR.S',
    'S...........S',
    'SSSSSSSSSSSSS',
  ],
];

export function parseLevel(index) {
  const map = LEVELS[index % LEVELS.length];
  return { rows: map.length, cols: LEVEL_COLS, map };
}

export const COLOR_POINTS = {
  W: 50, O: 60, C: 70, G: 80, R: 90, B: 100, P: 110, Y: 120,
};

export const COLOR_HEX = {
  W: '#b8b9bb',
  O: '#78654c',
  C: '#697071',
  G: '#4d5b53',
  R: '#6d4846',
  B: '#475c6a',
  P: '#6a5f6f',
  Y: '#7b6d4e',
  S: '#9c9ea1',
  '#': '#4f4a42',
  '*': '#8b4d32',
};
