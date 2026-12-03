/** 픽셀아트 rows·palette 를 1칸 = 1px 캔버스로 그린다. 확대는 Konva 가 번짐 없이 한다. */
export function pixelCanvas(rows: readonly string[], palette: readonly string[]): HTMLCanvasElement {
  const cols = rows[0]?.length ?? 0
  const c = document.createElement('canvas')
  c.width = Math.max(1, cols)
  c.height = Math.max(1, rows.length)
  const ctx = c.getContext('2d')!
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch === '.') continue
      ctx.fillStyle = palette[parseInt(ch, 16)] ?? '#ff00ff'
      ctx.fillRect(x, y, 1, 1)
    }
  })
  return c
}
