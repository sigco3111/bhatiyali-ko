// World is always simulated as a 1600 x 900 river flowing left to right.
// The renderer swaps the axes on portrait screens, so the rules never change.
export const WORLD = { w: 1600, h: 900 };
export const GRID = { w: 128, h: 72, cell: 12.5 };
export const TICK = 1 / 60;

export const TUNE = {
  strokeRadius: 42,
  strokeSpeed: 235, // speed the finger drags water up to
  strokeCost: 1 / 1500, // tide used per world unit drawn
  tideRegen: 0.17, // per second, finger up
  tideRegenBusy: 0.05, // per second, finger down
  currentDecay: 0.5, // how quickly drawn currents fade
  boatRadius: 28,
  boatGrip: 2.4, // how tightly a boat follows the water
  ghatRadius: 66,
  lives: 3,
  comboWindow: 9,
  lotusArea: 2400, // smallest loop that counts
  lotusMax: 3, // per boat
  ferryWarn: 3.6,
  ferrySpeed: 95,
  eddyLife: 3.4, // drawing a closed circle leaves a spinning eddy
  eddyMin: 68,
  eddyMax: 120,
  eddySpeed: 175,
  gustWarn: 2.2,
  gustTime: 2.6,
  gustPush: 85,
};

// Each cargo has a colour and a shape, so colour is never the only cue.
export const CARGO = [
  { id: 'sun', color: '#f0563f', name: 'Sun' },
  { id: 'fish', color: '#f7b733', name: 'Fish' },
  { id: 'leaf', color: '#5fc98b', name: 'Leaf' },
  { id: 'moon', color: '#e79be0', name: 'Moon' },
];
