/**
 * games/*.json 을 검사한다 — AI 가 게임을 만든 뒤 스스로 돌려 고치는 용도.
 *   npm run validate            → 전부
 *   npm run validate -- demo    → games/demo.json 만
 * 틀린 것이 하나라도 있으면 종료 코드 1.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseGame } from '../src/engine/parse.ts'

const dir = join(import.meta.dirname, '..', 'games')
const assets = new Set(existsSync(join(dir, 'assets')) ? readdirSync(join(dir, 'assets')).map((f) => `sha256:${f.split('.')[0]}`) : [])
const only = process.argv[2]
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && (!only || f === `${only}.json` || f === only))

let failed = 0
for (const f of files) {
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(join(dir, f), 'utf8'))
  } catch (e) {
    console.log(`✗ ${f} — JSON 문법 오류: ${(e as Error).message}`)
    failed++
    continue
  }
  const r = parseGame(raw)
  if (r.ok) {
    const g = r.game
    // 그림(image)이 가리키는 에셋이 games/assets 에 있나
    const missing = new Set(g.objects.flatMap((o) => o.faces.flatMap((fc) => fc.draw.flatMap((d) => (d.shape === 'image' && !assets.has(d.asset) ? [`${o.id}: ${d.asset}`] : [])))))
    if (missing.size) {
      console.log(`✗ ${f} — 없는 에셋 (npm run asset -- <파일> 로 더한다): ${[...missing].join(' · ')}`)
      failed++
      continue
    }
    const n = g.objects.reduce((a, o) => a + o.count * (o.spawn?.perPlayer ? g.players : 1), 0)
    console.log(`✓ ${f} — 정의 ${g.objects.length} · 배치 ${n} · ${g.players}인`)
  } else {
    console.log(`✗ ${f}\n${r.error}\n`)
    failed++
  }
}
if (!files.length) console.log('검사할 파일이 없다')
process.exit(failed ? 1 : 0)
