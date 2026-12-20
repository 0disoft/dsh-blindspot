export function render(rules) {
  if (!rules.length) return ''
  return ['## 구현 시 확인할 사항','',...rules.map(r=>'- '+r.instruction),''].join('\n')
}
