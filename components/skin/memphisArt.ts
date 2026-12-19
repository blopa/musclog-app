export type MemphisArt = {
  line: string;
  outline: string;
  curve: string;
  dots: string;
};

export const MEMPHIS_ART: readonly MemphisArt[] = [
  {
    line: 'M75 26l12 -13 14 8 12 -14 14 7 11 -12 M270 492l12 -13 14 8 12 -14',
    outline: 'M-12 312l38 8 -25 28z M22 682l29 8 -23 20z',
    curve: 'M300 177a70 70 0 0 1 70 -70 M294 663a84 84 0 0 1 84 -84',
    dots: 'M304 56h0.5 M314 56h0.5 M324 56h0.5 M334 56h0.5 M344 56h0.5 M309 66h0.5 M319 66h0.5 M329 66h0.5 M339 66h0.5 M314 76h0.5 M324 76h0.5 M334 76h0.5 M319 86h0.5 M329 86h0.5 M324 96h0.5 M4 545h0.5 M14 545h0.5 M24 545h0.5 M9 555h0.5 M19 555h0.5 M14 565h0.5',
  },
  {
    line: 'M16 104q7 -12 14 0t14 0t14 0t14 0 M282 372q7 -12 14 0t14 0t14 0t14 0 M104 724q7 -12 14 0t14 0t14 0t14 0',
    outline:
      'M304 66a17 17 0 1 0 34 0a17 17 0 1 0 -34 0 M-14 452a24 24 0 1 0 48 0a24 24 0 1 0 -48 0 M318 708a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',
    curve: 'M-4 214a46 46 0 0 1 0 92 M364 524a54 54 0 0 0 0 108',
    dots: 'M300 216h0.5 M312 216h0.5 M324 216h0.5 M336 216h0.5 M300 228h0.5 M312 228h0.5 M324 228h0.5 M336 228h0.5 M300 240h0.5 M312 240h0.5 M324 240h0.5 M336 240h0.5 M20 640h0.5 M32 640h0.5 M44 640h0.5 M20 652h0.5 M32 652h0.5 M44 652h0.5 M20 664h0.5 M32 664h0.5 M44 664h0.5',
  },
  {
    line: 'M38 52v18 M29 61h18 M322 164v14 M315 171h14 M26 392v14 M19 399h14 M330 566v18 M321 575h18 M70 704v14 M63 711h14',
    outline:
      'M326 270l17 17 -17 17 -17 -17z M22 182l13 13 -13 13 -13 -13z M300 700l21 21 -21 21 -21 -21z',
    curve: 'M-4 110a92 92 0 0 0 92 -92 M366 418a64 64 0 0 0 -64 64 M-6 596a58 58 0 0 1 58 58',
    dots: 'M282 30h0.5 M292 40h0.5 M302 50h0.5 M312 60h0.5 M322 70h0.5 M332 80h0.5 M342 90h0.5 M292 30h0.5 M302 40h0.5 M312 50h0.5 M322 60h0.5 M332 70h0.5 M342 80h0.5 M12 496h0.5 M22 506h0.5 M32 516h0.5 M42 526h0.5 M22 496h0.5 M32 506h0.5 M42 516h0.5',
  },
  {
    line: 'M296 116l20 -20 M304 128l32 -32 M316 136l32 -32 M328 144l20 -20 M14 612l20 -20 M22 624l32 -32 M34 632l32 -32 M46 640l20 -20',
    outline:
      'M18 72a24 24 0 0 1 48 0z M334 432a22 22 0 0 0 0 44z M262 726l16 -26 16 26z M-8 256l30 -6 -10 30z',
    curve: 'M-10 444c22 -36 44 36 66 0s44 36 66 0 M258 604c20 -32 40 32 60 0s40 32 60 0',
    dots: 'M318 312h0.5 M328 312h0.5 M338 312h0.5 M348 312h0.5 M323 302h0.5 M333 302h0.5 M343 302h0.5 M328 292h0.5 M338 292h0.5 M333 282h0.5 M110 34h0.5 M122 34h0.5 M134 34h0.5 M146 34h0.5 M158 34h0.5 M116 44h0.5 M128 44h0.5 M140 44h0.5 M152 44h0.5',
  },
];

export const MEMPHIS_TILE_SIZE = 96;
export const MEMPHIS_ART_WIDTH = 360;
export const MEMPHIS_ART_HEIGHT = 760;
export const MEMPHIS_WRAPPED_COLUMNS = [-MEMPHIS_ART_WIDTH, 0, MEMPHIS_ART_WIDTH];

function grainPath(seed: number, count: number): string {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  return Array.from({ length: count }, () => {
    const x = (next() * (MEMPHIS_TILE_SIZE - 1)).toFixed(1);
    const y = (next() * (MEMPHIS_TILE_SIZE - 1)).toFixed(1);
    return `M${x} ${y}h0.5`;
  }).join(' ');
}

export const MEMPHIS_GRAIN = { ink: grainPath(19, 650), tint: grainPath(73, 450) };

export type MemphisSurface = 'screen' | 'modal' | 'sheet';

function drawLaunchArt(): Record<MemphisSurface, MemphisArt> {
  const pool = [...MEMPHIS_ART];
  const draw = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];

  return { screen: draw(), modal: draw(), sheet: draw() };
}

export const LAUNCH_ART = drawLaunchArt();
