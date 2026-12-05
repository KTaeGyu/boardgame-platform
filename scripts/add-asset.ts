/**
 * 그림 파일을 내장 에셋으로 더한다 — 내용의 sha256 을 이름으로 `games/assets/` 에 복사하고, 게임 JSON 에 쓸 값을 찍는다.
 *   npm run asset -- path/to/board.svg [더 많은 파일…]
 * 받는 것: svg · png · webp. 같은 내용은 한 번만 들어간다(이름이 같으니).
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const dir = join(import.meta.dirname, '..', 'games', 'assets')
const ok = new Set(['.svg', '.png', '.webp'])
let failed = 0
for (const f of process.argv.slice(2)) {
  const ext = extname(f).toLowerCase()
  if (!ok.has(ext)) {
    console.log(`✗ ${f} — svg·png·webp 만`)
    failed++
    continue
  }
  const hash = createHash('sha256').update(readFileSync(f)).digest('hex')
  const out = join(dir, hash + ext)
  if (!existsSync(out)) copyFileSync(f, out)
  console.log(`${f} → "asset": "sha256:${hash}"`)
}
process.exit(failed ? 1 : 0)
