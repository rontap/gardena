type Row = readonly [fill: string, x: number, y: number, width: number, height: number]

const LIT = '#a8703f'
const WOOD = '#8a5a32'
const DARK = '#6b4423'
const DEEP = '#4f321a'
const CREAM = '#cfc6b0'
const CREAM_SHADE = '#9c937e'

const markup = (rows: readonly Row[]): string =>
  rows.map(([fill, x, y, width, height]) => `<rect fill="${fill}" x="${x}" y="${y}" width="${width}" height="${height}"/>`).join('')

export const SEED_BAG_SIDE = 48
export const SEED_LABEL = { x: 12, y: 20 }

export const SEED_BAG = markup([
  [WOOD, 14, 3, 20, 5],
  [WOOD, 12, 2, 4, 3],
  [WOOD, 32, 1, 4, 4],
  [LIT, 13, 1, 4, 5],
  [LIT, 19, 0, 4, 7],
  [LIT, 26, 1, 4, 6],
  [LIT, 33, 2, 2, 3],
  [DARK, 17, 3, 1, 5],
  [DARK, 24, 2, 1, 6],
  [DARK, 31, 3, 1, 5],
  [CREAM, 18, 8, 12, 3],
  [CREAM_SHADE, 18, 10, 12, 1],
  [DARK, 16, 11, 16, 2],
  [WOOD, 13, 12, 22, 2],
  [WOOD, 10, 13, 28, 3],
  [WOOD, 8, 15, 32, 5],
  [WOOD, 7, 18, 34, 8],
  [WOOD, 6, 23, 36, 21],
  [WOOD, 7, 44, 34, 2],
  [DARK, 9, 45, 30, 2],
  [LIT, 14, 14, 20, 2],
  [LIT, 11, 16, 26, 4],
  [LIT, 8, 20, 32, 6],
  [LIT, 7, 25, 34, 18],
  [DARK, 18, 12, 1, 5],
  [DARK, 23, 12, 1, 4],
  [DARK, 29, 12, 1, 5],
  [WOOD, 14, 14, 1, 4],
  [WOOD, 33, 14, 1, 4],
  [CREAM_SHADE, 11, 19, 26, 26],
  [CREAM, 12, 20, 24, 24],
])

export const LOG_END = markup([
  [DARK, 9, 5, 6, 14],
  [DARK, 7, 6, 10, 12],
  [DARK, 6, 7, 12, 10],
  [DARK, 5, 9, 14, 6],
  [DEEP, 9, 5, 1, 1],
  [WOOD, 11, 5, 2, 1],
  [DEEP, 7, 6, 1, 1],
  [WOOD, 16, 6, 1, 1],
  [DEEP, 17, 8, 1, 1],
  [WOOD, 6, 7, 1, 1],
  [DEEP, 5, 10, 1, 1],
  [WOOD, 5, 12, 1, 2],
  [DEEP, 18, 11, 1, 2],
  [WOOD, 18, 14, 1, 1],
  [DEEP, 6, 16, 1, 1],
  [LIT, 9, 6, 6, 12],
  [LIT, 8, 7, 8, 10],
  [LIT, 7, 8, 10, 8],
  [LIT, 6, 9, 12, 6],
  [WOOD, 10, 8, 4, 8],
  [WOOD, 9, 9, 6, 6],
  [WOOD, 8, 10, 8, 4],
  [LIT, 10, 9, 4, 6],
  [LIT, 9, 10, 6, 4],
  [DARK, 11, 11, 2, 2],
  [WOOD, 13, 12, 5, 1],
])
