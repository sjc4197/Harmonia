/** 음이름 안의 올림·내림표만 따로 감싸서 크기와 간격을 맞춘다. */
export function Acc({ text }: { text: string }) {
  const parts = text.split(/([♭♯]+)/)
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="acc">{p}</span> : p))}</>
}
