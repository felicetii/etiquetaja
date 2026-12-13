export type GenerationRule = 'per-item' | 'per-group' | 'per-operation'
export type RemainderPolicy = 'include' | 'ignore' | 'block'
export type WorkflowConfig = {
  name: string
  widthMm: number
  heightMm: number
  quantityLabel: string
  itemLabel: string
  rule: GenerationRule
  groupSize: number
  remainder: RemainderPolicy
  prefix: string
  startAt: number
}
export type GeneratedLabel = { index: number; firstItem: number; lastItem: number; quantity: number; code: string }

export const defaultWorkflow: WorkflowConfig = {
  name: 'Identificação operacional',
  widthMm: 50,
  heightMm: 16,
  quantityLabel: 'Quantidade de itens',
  itemLabel: 'Itens',
  rule: 'per-item',
  groupSize: 3,
  remainder: 'include',
  prefix: '',
  startAt: 1,
}

export function generateLabels(total: number, config: WorkflowConfig): GeneratedLabel[] {
  if (!Number.isInteger(total) || total < 1 || total > 100000) throw new Error('Informe uma quantidade inteira entre 1 e 100.000.')
  if (!Number.isFinite(config.widthMm) || !Number.isFinite(config.heightMm) || config.widthMm <= 0 || config.heightMm <= 0) throw new Error('As dimensões da etiqueta precisam ser maiores que zero.')
  const groupSize = Math.max(1, Math.floor(config.groupSize))
  let count = config.rule === 'per-item' ? total : config.rule === 'per-operation' ? 1 : Math.floor(total / groupSize)
  const remainder = config.rule === 'per-group' ? total % groupSize : 0
  if (remainder && config.remainder === 'include') count += 1
  if (remainder && config.remainder === 'block') throw new Error('A quantidade não fecha um grupo completo. Ajuste a quantidade ou a regra de restante.')
  return Array.from({ length: count }, (_, index) => {
    const firstItem = config.rule === 'per-item' ? index + 1 : config.rule === 'per-operation' ? 1 : index * groupSize + 1
    const lastItem = config.rule === 'per-item' || config.rule === 'per-operation' ? (config.rule === 'per-item' ? index + 1 : total) : Math.min(total, (index + 1) * groupSize)
    return { index: index + 1, firstItem, lastItem, quantity: lastItem - firstItem + 1, code: config.prefix + String(config.startAt + index).padStart(4, '0') }
  })
}
