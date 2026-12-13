export type LabelPresetId = 'product' | 'storage' | 'shipping' | 'badge'

export interface LabelDocument {
  id: string
  name: string
  widthMm: number
  heightMm: number
  title: string
  subtitle: string
  accentColor: string
  preset: LabelPresetId
}