import { describe, expect, it } from 'vitest'
import {
  applyMask, generateProductionBatches, mapImportedRows, parseDelimitedText,
  resolveRecord, validateRecords, type DynamicField, type LabelRecord,
} from './labelData'

const fields: DynamicField[] = [
  { key: 'produto', label: 'Produto', type: 'text', required: true },
  { key: 'quantidade', label: 'Quantidade', type: 'number', required: true },
  { key: 'preco', label: 'Preço', type: 'number', required: true },
  { key: 'total', label: 'Total', type: 'number', required: false, formula: '{quantidade} * {preco}' },
]

describe('label data engine', () => {
  it('reads CSV with semicolon and quoted separators', () => {
    const rows = parseDelimitedText('Produto;Quantidade\n"Produto A; Premium";2\nProduto B;3')
    expect(rows).toEqual([
      { Produto: 'Produto A; Premium', Quantidade: '2' },
      { Produto: 'Produto B', Quantidade: '3' },
    ])
  })

  it('rejects an unclosed CSV quote', () => {
    expect(() => parseDelimitedText('Produto;Quantidade\n"Produto A;2')).toThrow(/aspa/)
  })

  it('maps imported headers to dynamic field keys', () => {
    const rows = mapImportedRows([{ Produto: 'Produto A', Quantidade: '5', Preço: '2.50' }], fields)
    expect(rows[0]).toMatchObject({ produto: 'Produto A', quantidade: '5', preco: '2.50' })
  })

  it('validates required, numeric and date values', () => {
    const dateField: DynamicField = { key: 'validade', label: 'Validade', type: 'date', required: true }
    expect(validateRecords([{ produto: '', quantidade: 'x', preco: '1', total: '', validade: '31/02/2026' }], [...fields, dateField])).toHaveLength(3)
  })

  it('applies numeric masks', () => {
    expect(applyMask('12345678', '99999-999')).toBe('12345-678')
  })

  it('calculates safe arithmetic formulas from field values', () => {
    expect(resolveRecord({ quantidade: '3', preco: '12.5' }, fields).total).toBe('37.5')
  })

  it('resolves formulas even when dependencies appear later and rejects cycles', () => {
    const formulaFields: DynamicField[] = [
      { key: 'valor_final', label: 'Valor final', type: 'number', required: true, formula: '{subtotal} + {taxa}' },
      { key: 'subtotal', label: 'Subtotal', type: 'number', required: true, formula: '{quantidade} * {preco}' },
      { key: 'taxa', label: 'Taxa', type: 'number', required: false },
      { key: 'quantidade', label: 'Quantidade', type: 'number', required: true },
      { key: 'preco', label: 'Preço', type: 'number', required: true },
    ]
    expect(resolveRecord({ quantidade: '2', preco: '10', taxa: '3' }, formulaFields).valor_final).toBe('23')
    const cyclic = resolveRecord({}, [
      { key: 'a', label: 'A', type: 'number', required: false, formula: '{b}+1' },
      { key: 'b', label: 'B', type: 'number', required: false, formula: '{a}+1' },
    ])
    expect(cyclic).toMatchObject({ a: '', b: '' })
  })

  it('aggregates rows into groups and includes the remainder', () => {
    const rows: LabelRecord[] = [
      { produto: 'A', quantidade: '2', preco: '10' },
      { produto: 'B', quantidade: '3', preco: '10' },
      { produto: 'C', quantidade: '4', preco: '5' },
      { produto: 'D', quantidade: '1', preco: '5' },
      { produto: 'E', quantidade: '1', preco: '2' },
    ]
    const batches = generateProductionBatches(rows, fields, 'per-group', 2, 'include')
    expect(batches).toHaveLength(3)
    expect(batches[0].values.produto).toBe('A')
    expect(batches[0].values.quantidade).toBe('2')
    expect(batches[2].count).toBe(1)
  })

  it('can ignore or block an incomplete group', () => {
    const rows: LabelRecord[] = [{ produto: 'A', quantidade: '1', preco: '1' }, { produto: 'B', quantidade: '1', preco: '1' }, { produto: 'C', quantidade: '1', preco: '1' }]
    expect(generateProductionBatches(rows, fields, 'per-group', 2, 'ignore')).toHaveLength(1)
    expect(() => generateProductionBatches(rows, fields, 'per-group', 2, 'block')).toThrow(/grupo completo/)
  })

  it('supports last-value and numeric-sum aggregation', () => {
    const rows: LabelRecord[] = [
      { produto: 'A', quantidade: '2', preco: '1' },
      { produto: 'B', quantidade: '3', preco: '2' },
    ]
    const testFields = fields.map(field => ({ ...field, aggregation: field.key === 'produto' ? 'last' as const : field.key === 'quantidade' ? 'sum' as const : 'first' as const }))
    const result = generateProductionBatches(rows, testFields, 'per-operation')[0]
    expect(result.values.produto).toBe('B')
    expect(result.values.quantidade).toBe('5')
  })

  it('creates exactly one result for an operation and joins values', () => {
    const rows: LabelRecord[] = [{ produto: 'A', quantidade: '2', preco: '1' }, { produto: 'B', quantidade: '3', preco: '1' }]
    const batch = generateProductionBatches(rows, fields, 'per-operation')[0]
    expect(batch.count).toBe(2)
    expect(batch.values.produto).toBe('A, B')
  })
})
