/**
 * 동의 화면 — 가입 전, 그리고 약관·처리방침이 바뀐 뒤 로그인할 때.
 * 모든 필수 항목에 체크해야 확인 버튼이 눌린다. 항목마다 «보기» 로 전문을 펼친다.
 */
import { useState } from 'react'
import { CONSENTS, type LegalDoc } from './texts.ts'

type Key = (typeof CONSENTS)[number]['key']

/** 문서 전문 */
export function DocView({ doc }: { doc: LegalDoc }) {
  return (
    <div className="legal-doc">
      <h3>
        {doc.title} <small>({doc.version} 시행)</small>
      </h3>
      {doc.sections.map((s) => (
        <section key={s.h}>
          <h4>{s.h}</h4>
          {s.p.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </section>
      ))}
    </div>
  )
}

/** 문서 하나를 띄우는 창 (로그인 화면 아래 링크) */
export function DocModal({ doc, onClose }: { doc: LegalDoc; onClose: () => void }) {
  return (
    <div className="menu-veil" onPointerDown={onClose}>
      <div className="menu legal" onPointerDown={(e) => e.stopPropagation()}>
        <DocView doc={doc} />
        <button onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}

/**
 * @param keys 물을 항목 (가입: 셋 다 · 다시 동의: 약관·처리방침)
 * @param title 머리말
 * @param confirm 확인 버튼 글
 */
export function ConsentDialog(p: { keys: readonly Key[]; title: string; lead?: string; confirm: string; cancel: string; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const items = CONSENTS.filter((c) => p.keys.includes(c.key))
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [open, setOpen] = useState<string | null>(null)
  const all = items.every((c) => checked[c.key])
  return (
    <div className="menu-veil">
      <div className="menu legal" onPointerDown={(e) => e.stopPropagation()}>
        <h2>{p.title}</h2>
        {p.lead && <p className="hint">{p.lead}</p>}
        <label className="check all">
          <input type="checkbox" checked={all} onChange={(e) => setChecked(Object.fromEntries(items.map((c) => [c.key, e.target.checked])))} />
          모두 동의합니다
        </label>
        {items.map((c) => (
          <div key={c.key}>
            <div className="check-row">
              <label className="check">
                <input type="checkbox" checked={!!checked[c.key]} onChange={(e) => setChecked({ ...checked, [c.key]: e.target.checked })} />
                <span className="req">[필수]</span> {c.label}
              </label>
              {c.doc && (
                <button type="button" className="link" onClick={() => setOpen(open === c.key ? null : c.key)}>
                  {open === c.key ? '접기' : '보기'}
                </button>
              )}
            </div>
            {open === c.key && c.doc && <DocView doc={c.doc} />}
          </div>
        ))}
        <button disabled={!all || p.busy} onClick={p.onConfirm}>
          {p.confirm}
        </button>
        <button className="ghost" disabled={p.busy} onClick={p.onCancel}>
          {p.cancel}
        </button>
      </div>
    </div>
  )
}
