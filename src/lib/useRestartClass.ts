/** CSS 애니메이션을 처음부터 다시 돌린다. */
export function restartClass(el: Element | null | undefined, cls: string): void {
  if (!el) return
  el.classList.remove(cls)
  void el.getBoundingClientRect()
  el.classList.add(cls)
}
