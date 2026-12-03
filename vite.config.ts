import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/** public/_headers 의 `/*` 묶음을 읽는다 — `npm run preview` 가 배포 사이트와 같은 보안 헤더로 뜨게 */
function siteHeaders(): Record<string, string> {
  const out: Record<string, string> = {}
  let on = false
  for (const line of readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue
    if (!/^\s/.test(line)) {
      on = line.trim() === '/*'
      continue
    }
    const i = line.indexOf(':')
    if (on && i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return out
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  preview: { headers: siteHeaders() },
})
