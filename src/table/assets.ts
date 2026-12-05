/**
 * 내장 에셋 — `games/assets/<sha256>.<svg|png|webp>` 를 빌드에 싣고, 그리기 단위 image 의 `asset` 해시로 찾는다.
 * 나중에 이미지 저장소(DB)로 옮겨도 이름(해시)은 그대로다 — 찾는 곳만 바뀐다.
 * 파일을 더하는 것은 `npm run asset -- <파일>` (해시 이름으로 복사하고 쓸 값을 찍어 준다).
 */
const urls = import.meta.glob('../../games/assets/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const byHash = new Map(Object.entries(urls).map(([path, url]) => [`sha256:${path.split('/').pop()!.split('.')[0]}`, url]))
const cache = new Map<string, HTMLImageElement>()

/** 에셋 그림을 연다 — 다 읽히면 onLoad. 없는 해시면 null */
export function assetImage(asset: string, onLoad: () => void): HTMLImageElement | null {
  const url = byHash.get(asset)
  if (!url) return null
  let img = cache.get(asset)
  if (!img) {
    img = new window.Image()
    img.decoding = 'async'
    img.src = url
    cache.set(asset, img)
  }
  if (!img.complete) img.addEventListener('load', onLoad, { once: true })
  return img
}
