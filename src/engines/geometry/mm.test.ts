import { describe, expect, it } from 'vitest'
import { calculateGrid, mmToPt } from './mm'

describe('print geometry', () => {
  it('converts millimeters to PDF points', () => {
    expect(mmToPt(25.4)).toBeCloseTo(72)
  })
  it('calculates an A4 grid', () => {
    const grid = calculateGrid(210, 297, 50, 30, 5, 5, 5, 5, 2, 2)
    expect(grid.columns).toBe(3)
    expect(grid.rows).toBe(9)
    expect(grid.capacity).toBe(27)
  })
  it('returns zero capacity when a label does not fit', () => {
    expect(calculateGrid(20, 20, 50, 50).capacity).toBe(0)
  })
})