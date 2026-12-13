import { describe, expect, it } from 'vitest'
import { defaultWorkflow, generateLabels } from './operations'

describe('operational label generation', () => {
  it('creates one label per item', () => {
    expect(generateLabels(30, { ...defaultWorkflow, rule: 'per-item' })).toHaveLength(30)
  })
  it('creates one label per group of three', () => {
    const labels = generateLabels(30, { ...defaultWorkflow, rule: 'per-group', groupSize: 3 })
    expect(labels).toHaveLength(10)
    expect(labels[0]).toMatchObject({ firstItem: 1, lastItem: 3, quantity: 3 })
    expect(labels[9]).toMatchObject({ firstItem: 28, lastItem: 30, quantity: 3 })
  })
  it('includes a partial final group when configured', () => {
    const labels = generateLabels(10, { ...defaultWorkflow, rule: 'per-group', groupSize: 3, remainder: 'include' })
    expect(labels).toHaveLength(4)
    expect(labels[3]).toMatchObject({ firstItem: 10, lastItem: 10, quantity: 1 })
  })
  it('ignores a partial final group when configured', () => {
    expect(generateLabels(10, { ...defaultWorkflow, rule: 'per-group', groupSize: 3, remainder: 'ignore' })).toHaveLength(3)
  })
  it('blocks an incomplete group when configured', () => {
    expect(() => generateLabels(10, { ...defaultWorkflow, rule: 'per-group', groupSize: 3, remainder: 'block' })).toThrow()
  })
  it('creates one label per operation', () => {
    expect(generateLabels(30, { ...defaultWorkflow, rule: 'per-operation' })).toHaveLength(1)
  })
  it('rejects invalid quantities', () => {
    expect(() => generateLabels(0, defaultWorkflow)).toThrow()
  })
})
