export type ImportedLabelItem = {
  id: string; kind: 'text'|'rect'|'circle'|'qr'|'barcode'|'image'
  x: number; y: number; w: number; h: number; text: string; color: string
  fontSize: number; fontFamily: string; bold: boolean; value: string
  src?: string; rotation: number; opacity: number
}
export type ImportedProject = {
  format: 'etiquetaja'; version: 1; name?: string
  size: { w: number; h: number }; items: ImportedLabelItem[]
  printSetup?: { mode: string; pageW: number; pageH: number; margin: number; gap: number; columns: number; dpi: number; orientation: string }
}
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
export function validateImportedProject(value: unknown): value is ImportedProject {
  if (!value || typeof value !== 'object') return false
  const p = value as Record<string, unknown>
  if (p.format !== 'etiquetaja' || p.version !== 1) return false
  if (!p.size || typeof p.size !== 'object') return false
  const size = p.size as Record<string, unknown>
  if (!finite(size.w) || !finite(size.h) || size.w < 10 || size.h < 10 || size.w > 1000 || size.h > 1000) return false
  if (!Array.isArray(p.items) || p.items.length > 500) return false
  const kinds = new Set(['text','rect','circle','qr','barcode','image'])
  for (const raw of p.items) {
    if (!raw || typeof raw !== 'object') return false
    const i = raw as Record<string, unknown>
    if (typeof i.id !== 'string' || i.id.length > 100 || typeof i.kind !== 'string' || !kinds.has(i.kind)) return false
    for (const k of ['x','y','w','h','fontSize','rotation','opacity']) if (!finite(i[k])) return false
    if ((i.x as number) < 0 || (i.y as number) < 0 || (i.w as number) <= 0 || (i.h as number) <= 0 || (i.w as number) > 1000 || (i.h as number) > 1000) return false
    if ((i.fontSize as number) < 1 || (i.fontSize as number) > 500 || (i.opacity as number) < 0 || (i.opacity as number) > 100) return false
    if (typeof i.text !== 'string' || i.text.length > 10000 || typeof i.value !== 'string' || i.value.length > 10000) return false
    if (typeof i.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(i.color)) return false
    if (typeof i.fontFamily !== 'string' || i.fontFamily.length > 80 || typeof i.bold !== 'boolean') return false
    if (i.src !== undefined && (typeof i.src !== 'string' || i.src.length > 3_000_000 || !/^data:image\/(png|jpeg|webp);base64,/i.test(i.src) && !/^data:image\/svg\+xml;charset=utf-8,/i.test(i.src))) return false
  }
  if (p.name !== undefined && (typeof p.name !== 'string' || p.name.length > 120)) return false
  if (p.printSetup !== undefined) {
    if (!p.printSetup || typeof p.printSetup !== 'object') return false
    const s = p.printSetup as Record<string, unknown>
    if (!['a4','roll','custom'].includes(String(s.mode)) || !['portrait','landscape'].includes(String(s.orientation))) return false
    for (const k of ['pageW','pageH','margin','gap','columns','dpi']) if (!finite(s[k])) return false
    if ((s.pageW as number) < 20 || (s.pageW as number) > 1000 || (s.pageH as number) < 20 || (s.pageH as number) > 1000) return false
    if ((s.margin as number) < 0 || (s.margin as number) > 100 || (s.gap as number) < 0 || (s.gap as number) > 100) return false
    if ((s.columns as number) < 1 || (s.columns as number) > 100 || (s.dpi as number) < 72 || (s.dpi as number) > 1200) return false
  }
  return true
}
