/**
 * 진입점 — 로그인(약관 다시 동의) → 주소에 따라 화면.
 * - `/` 메인 화면 (게임 시작[방 찾기 · 방 만들기] · 게임 만들기 · 옵션 · 나가기)
 * - `/room/<코드>` 방 (격자 깔린 빈 테이블 → 위 시스템 메뉴로 게임 불러오기)
 * 배포 사이트는 모르는 주소도 index.html 을 준다(wrangler.jsonc 의 single-page-application) — 새로고침·링크가 그대로 된다.
 */
import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from './auth/LoginPage.tsx'
import { acceptLegal, logout, useSession } from './auth/session.ts'
import { ConsentDialog } from './legal/Consent.tsx'
import { Lobby } from './lobby/Lobby.tsx'
import { Room } from './room/Room.tsx'

export default function App() {
  const session = useSession()


  if (session === undefined) return <main className="page">불러오는 중…</main>
  if (!session) return <LoginPage />
  if (session.needsConsent)
    return (
      <ConsentDialog
        keys={['terms', 'privacy']}
        title="약관이 바뀌었어요"
        lead={'이용약관과 개인정보 처리방침이 바뀌었어요.\n계속 이용하려면 다시 동의해 주세요.\n동의하지 않으면 로그아웃돼요.'}
        confirm="동의하고 계속"
        cancel="동의하지 않고 로그아웃"
        onConfirm={() => void acceptLegal()}
        onCancel={() => void logout()}
      />
    )

  return (
    <Routes>
      <Route path="/" element={<Lobby session={session} />} />
      <Route path="/room/:code" element={<Room />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
