// Pure data. Coordinates are world units, water flows towards +x.
export const LEVELS = [
  {
    name: '첫 실밥', seed: 0.4, base: 66, boats: 6, every: 6,
    hint: '물 위를 쓸어 배를 같은 문양의 선착장으로 보내세요.',
    isles: [],
    ghats: [{ cargo: 0, x: 1180, y: 185 }, { cargo: 1, x: 1180, y: 715 }],
  },
  {
    name: '연꽃 굽이', seed: 1.3, base: 60, boats: 8, every: 5.8,
    hint: '배를 둘러 원을 그리세요. 배가 돌며 연꽃이 피고 화물 점수가 150점 늘어요.',
    isles: [{ x: 760, y: 450, r: 105 }],
    ghats: [{ cargo: 0, x: 1290, y: 690 }, { cargo: 2, x: 1290, y: 210 }],
  },
  {
    name: '세 선착장', seed: 2.2, base: 64, boats: 11, every: 5,
    hint: '상류에 선착장이 하나 있어요. 그곳으로 갈 배를 일찍 잡아끌어 보세요.',
    isles: [{ x: 900, y: 280, r: 85 }, { x: 860, y: 640, r: 75 }],
    ghats: [{ cargo: 1, x: 520, y: 170 }, { cargo: 0, x: 1350, y: 450 }, { cargo: 2, x: 1130, y: 725 }],
  },
  {
    name: '나룻배', seed: 3.1, base: 64, boats: 12, every: 4.8,
    hint: '나룻배는 멈추지 않아요. 다 건널 때까지 등불배를 기다리게 하세요.',
    isles: [{ x: 420, y: 450, r: 80 }],
    ghats: [{ cargo: 0, x: 1240, y: 185 }, { cargo: 1, x: 1330, y: 450 }, { cargo: 3, x: 1240, y: 715 }],
    ferry: { x: 800, first: 10, every: 15 },
  },
  {
    name: '구르니', seed: 4.4, base: 62, boats: 12, every: 4.8,
    hint: '구르니의 중심은 배를 삼키지만, 가장자리에서는 연꽃을 피우기 쉬워요.',
    isles: [{ x: 1040, y: 450, r: 80 }],
    ghats: [{ cargo: 2, x: 820, y: 160 }, { cargo: 1, x: 1330, y: 240 }, { cargo: 3, x: 1330, y: 670 }],
    whirls: [{ x: 600, y: 520, r: 165, spin: 1 }],
  },
  {
    name: '바이샤키 폭풍', seed: 5.2, base: 66, boats: 14, every: 4.5,
    hint: '폭풍이 돛단배를 옆으로 밀어요. 바람 줄기가 향하는 쪽을 살펴보세요.',
    isles: [{ x: 620, y: 300, r: 80 }, { x: 980, y: 610, r: 90 }],
    ghats: [{ cargo: 0, x: 960, y: 165 }, { cargo: 2, x: 1370, y: 330 }, { cargo: 1, x: 640, y: 730 }],
    gust: { first: 9, every: 12 },
  },
  {
    name: '모호나 하구', seed: 6.3, base: 68, boats: 18, every: 4.2,
    hint: '네 가지 문양, 나룻배, 소용돌이, 바람이 한데 모여요. 이제 바다가 가까워요.',
    isles: [{ x: 470, y: 300, r: 75 }, { x: 1060, y: 450, r: 80 }],
    ghats: [{ cargo: 0, x: 760, y: 160 }, { cargo: 1, x: 1340, y: 210 }, { cargo: 2, x: 1340, y: 690 }, { cargo: 3, x: 700, y: 735 }],
    whirls: [{ x: 640, y: 480, r: 130, spin: -1 }],
    ferry: { x: 890, first: 16, every: 22 },
    gust: { first: 26, every: 22 },
  },
  {
    name: '끝없는 몬순', seed: 7.7, base: 64, boats: Infinity, every: 6, endless: true,
    hint: '배가 끝없이 흘러와요. 등불 세 개를 되도록 오래 지키세요.',
    isles: [{ x: 560, y: 450, r: 85 }, { x: 1050, y: 330, r: 70 }],
    ghats: [{ cargo: 0, x: 820, y: 160 }, { cargo: 1, x: 1370, y: 230 }, { cargo: 2, x: 1370, y: 680 }, { cargo: 3, x: 860, y: 735 }],
    ferry: { x: 720, first: 45, every: 24 },
    gust: { first: 32, every: 21 },
  },
];
