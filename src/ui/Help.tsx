/**
 * (?) 도움말 — 마우스를 올리거나 눌러(포커스) 펼친다. 늘 보일 필요가 없는 설명은 여기에 넣는다.
 * 글의 줄바꿈(\n)은 그대로 줄이 된다.
 */
export function Help({ text, align = 'center' }: { text: string; align?: 'center' | 'left' | 'right' }) {
  return (
    <span className={`help ${align}`} tabIndex={0} role="note" aria-label={text}>
      ?<span className="help-tip">{text}</span>
    </span>
  )
}
