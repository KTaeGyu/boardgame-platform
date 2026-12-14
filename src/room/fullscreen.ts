/**
 * 전체화면 — 폰에서 주소창이 판을 가리지 않게.
 * 아이폰 사파리는 화면 요소의 전체화면을 막아 두었다 — 그때는 «홈 화면에 추가» 로 연다(index.html · manifest).
 */
import { useEffect, useState } from 'react'

type Doc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> }
type El = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }

const doc = document as Doc
const el = () => doc.documentElement as El

/** 이 브라우저가 화면 전체화면을 해 주나 */
export const canFullscreen = !!(el().requestFullscreen || el().webkitRequestFullscreen)

const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null

/** 홈 화면에서 앱처럼 열렸나 — 이미 주소창이 없다 */
export const standalone =
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

type Orient = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> }
/** 전체화면이 된 뒤 가로로 고정 — 안드로이드 크롬만 해 준다(아이폰·PC 는 거절 → 그대로). 전체화면을 나가면 브라우저가 저절로 푼다 */
const lockLandscape = () => void (screen.orientation as Orient | undefined)?.lock?.('landscape').catch(() => {})

export function useFullscreen() {
  const [on, setOn] = useState(() => current() !== null)
  useEffect(() => {
    const sync = () => setOn(current() !== null)
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])
  /** 켜기가 거절되면(앱 안 브라우저 등) onFail */
  const toggle = (onFail: () => void) => {
    if (current()) void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.())?.catch(() => {})
    else
      (el().requestFullscreen?.({ navigationUI: 'hide' }) ?? el().webkitRequestFullscreen?.())
        ?.then(lockLandscape)
        .catch(onFail)
  }
  return { on, toggle }
}
