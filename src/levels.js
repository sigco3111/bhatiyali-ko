// Pure data. Coordinates are world units, water flows towards +x.
export const LEVELS = [
  {
    name: 'First Thread', seed: 0.4, base: 66, boats: 6, every: 6,
    hint: 'Drag across the water to bend the current. Bring each boat to the ghat with its sign.',
    isles: [],
    ghats: [{ cargo: 0, x: 1180, y: 185 }, { cargo: 1, x: 1180, y: 715 }],
  },
  {
    name: 'Lotus Bend', seed: 1.3, base: 60, boats: 8, every: 5.8,
    hint: 'Draw a circle around a boat. It spins, a lotus blooms, and its cargo is worth 150 more.',
    isles: [{ x: 760, y: 450, r: 105 }],
    ghats: [{ cargo: 0, x: 1290, y: 690 }, { cargo: 2, x: 1290, y: 210 }],
  },
  {
    name: 'Three Ghats', seed: 2.2, base: 64, boats: 11, every: 5,
    hint: 'One ghat sits early on the river. Catch those boats quickly.',
    isles: [{ x: 900, y: 280, r: 85 }, { x: 860, y: 640, r: 75 }],
    ghats: [{ cargo: 1, x: 520, y: 170 }, { cargo: 0, x: 1350, y: 450 }, { cargo: 2, x: 1130, y: 725 }],
  },
  {
    name: 'The Ferry', seed: 3.1, base: 64, boats: 12, every: 4.8,
    hint: 'The ferry stops for nobody. Hold boats back until it has crossed.',
    isles: [{ x: 420, y: 450, r: 80 }],
    ghats: [{ cargo: 0, x: 1240, y: 185 }, { cargo: 1, x: 1330, y: 450 }, { cargo: 3, x: 1240, y: 715 }],
    ferry: { x: 800, first: 10, every: 15 },
  },
  {
    name: 'Ghurni', seed: 4.4, base: 62, boats: 12, every: 4.8,
    hint: 'A ghurni swallows boats at its eye, but its rim spins easy lotuses.',
    isles: [{ x: 1040, y: 450, r: 80 }],
    ghats: [{ cargo: 2, x: 820, y: 160 }, { cargo: 1, x: 1330, y: 240 }, { cargo: 3, x: 1330, y: 670 }],
    whirls: [{ x: 600, y: 520, r: 165, spin: 1 }],
  },
  {
    name: 'Baishakhi Storm', seed: 5.2, base: 66, boats: 14, every: 4.5,
    hint: 'Storm wind shoves every sail sideways. Watch which way the streaks point.',
    isles: [{ x: 620, y: 300, r: 80 }, { x: 980, y: 610, r: 90 }],
    ghats: [{ cargo: 0, x: 960, y: 165 }, { cargo: 2, x: 1370, y: 330 }, { cargo: 1, x: 640, y: 730 }],
    gust: { first: 9, every: 12 },
  },
  {
    name: 'Mohona', seed: 6.3, base: 68, boats: 18, every: 4.2,
    hint: 'Four signs, a ferry, a ghurni and the wind. The sea is close.',
    isles: [{ x: 470, y: 300, r: 75 }, { x: 1060, y: 450, r: 80 }],
    ghats: [{ cargo: 0, x: 760, y: 160 }, { cargo: 1, x: 1340, y: 210 }, { cargo: 2, x: 1340, y: 690 }, { cargo: 3, x: 700, y: 735 }],
    whirls: [{ x: 640, y: 480, r: 130, spin: -1 }],
    ferry: { x: 890, first: 16, every: 22 },
    gust: { first: 26, every: 22 },
  },
  {
    name: 'Endless Monsoon', seed: 7.7, base: 64, boats: Infinity, every: 6, endless: true,
    hint: 'No last boat. Keep three lanterns burning as long as you can.',
    isles: [{ x: 560, y: 450, r: 85 }, { x: 1050, y: 330, r: 70 }],
    ghats: [{ cargo: 0, x: 820, y: 160 }, { cargo: 1, x: 1370, y: 230 }, { cargo: 2, x: 1370, y: 680 }, { cargo: 3, x: 860, y: 735 }],
    ferry: { x: 720, first: 45, every: 24 },
    gust: { first: 32, every: 21 },
  },
];
