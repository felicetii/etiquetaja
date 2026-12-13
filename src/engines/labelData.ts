import { readSheet } from 'read-excel-file/browser'

export type DynamicFieldType = 'text' | 'number' | 'date' | 'select' | 'image' | 'url'
export type AggregationMode = 'first' | 'last' | 'join' | 'sum'
export type DynamicField = {
  key: string
  label: string
  type: DynamicFieldType
  required: boolean
  defaultValue?: string
  maxLength?: number
  mask?: string
  options?: string[]
  formula?: string
  aggregation?: AggregationMode
}
export type LabelRecord = Record<string, string>
export type ProductionRule = 'per-row' | 'per-group' | 'per-operation'
export type RemainderPolicy = 'include' | 'ignore' | 'block'
export type ProductionBatch = { index: number; firstRow: number; lastRow: number; count: number; values: LabelRecord }

export function keyFromLabel(label: string) {
  return label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'campo'
}

export function extractDynamicFields(items: Array<{ dynamicField?: DynamicField }>): DynamicField[] {
  const fields = new Map<string, DynamicField>()
  for (const item of items) if (item.dynamicField?.key) fields.set(item.dynamicField.key, item.dynamicField)
  return [...fields.values()]
}

export function parseDelimitedText(text: string): LabelRecord[] {
  const sample = text.split(/\r?\n/).slice(0, 5).join('\n')
  const candidates = [',', ';', '\t']
  const delimiter = candidates.map(char => ({ char, count: (sample.split('\n')[0] || '').split(char).length })).sort((a, b) => b.count - a.count)[0]?.char || ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i += 1 }
      else quoted = !quoted
    } else if (char === delimiter && !quoted) {
      row.push(cell); cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell); if (row.some(value => value.trim())) rows.push(row)
      row = []; cell = ''
    } else cell += char
  }
  if(quoted)throw new Error('CSV inválido: há uma aspa que não foi fechada.')
  row.push(cell)
  if (row.some(value => value.trim())) rows.push(row)
  if (rows.length < 2) return []
  const headers = rows[0].map((header, index) => (header.trim() || 'coluna_' + (index + 1)))
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, String(values[index] ?? '').trim()])))
}

export async function parseDataFile(file: File): Promise<LabelRecord[]> {
  const extension = file.name.toLowerCase().split('.').pop()
  if (extension === 'csv' || extension === 'txt') return parseDelimitedText(await file.text())
  if (extension === 'xlsx') {
    const sheet = await readSheet(file)
    if (!sheet.length) throw new Error('A planilha não contém uma aba com dados.')
    const headers = sheet[0].map((value,index) => String(value ?? '').trim() || 'coluna_' + (index + 1))
    const formatCell = (value: unknown) => {
      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const pad = (part:number) => String(part).padStart(2,'0')
        return pad(value.getDate()) + '/' + pad(value.getMonth()+1) + '/' + value.getFullYear()
      }
      return String(value ?? '').trim()
    }
    return sheet.slice(1).filter(row=>row.some(value=>String(value??'').trim()!=='')).map(row =>
      Object.fromEntries(headers.map((header,index) => [header,formatCell(row[index])]))
    )
  }
  throw new Error('Formato não suportado. Envie um arquivo Excel (.xlsx) ou CSV.')
}

export function mapImportedRows(rows: LabelRecord[], fields: DynamicField[], mapping: Record<string, string> = {}) {
  return rows.map(row => {
    const headers = Object.keys(row)
    const mapped: LabelRecord = {}
    for (const field of fields) {
      const selectedHeader = mapping[field.key] || headers.find(header => keyFromLabel(header) === field.key) || headers.find(header => keyFromLabel(header) === keyFromLabel(field.label))
      mapped[field.key] = selectedHeader ? String(row[selectedHeader] ?? '') : field.defaultValue || ''
    }
    return mapped
  })
}

function validDate(value: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const local = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const parts = iso ? [Number(iso[1]),Number(iso[2]),Number(iso[3])] : local ? [Number(local[3]),Number(local[2]),Number(local[1])] : null
  if (!parts) return false
  const [year,month,day] = parts
  const date = new Date(year,month-1,day)
  return date.getFullYear()===year && date.getMonth()===month-1 && date.getDate()===day
}

export function validateRecords(rows: LabelRecord[], fields: DynamicField[]) {
  const issues: Array<{ row: number; field: string; message: string }> = []
  rows.forEach((record, rowIndex) => {
    const resolved = resolveRecord(record, fields)
    fields.forEach(field => {
    const value = String(resolved[field.key] ?? '').trim()
    if (field.required && !value) issues.push({ row: rowIndex + 1, field: field.label, message: field.formula ? 'A fórmula não gerou um resultado válido.' : 'Campo obrigatório vazio.' })
    if (field.maxLength && value.length > field.maxLength) issues.push({ row: rowIndex + 1, field: field.label, message: 'Excede ' + field.maxLength + ' caracteres.' })
    if (field.type === 'number' && value && !Number.isFinite(Number(value.replace(',', '.')))) issues.push({ row: rowIndex + 1, field: field.label, message: 'Informe um número válido.' })
    if (field.type === 'date' && value && !validDate(value)) issues.push({ row: rowIndex + 1, field: field.label, message: 'Informe uma data válida (DD/MM/AAAA ou AAAA-MM-DD).' })
    if (field.type === 'select' && value && field.options?.length && !field.options.includes(value)) issues.push({ row: rowIndex + 1, field: field.label, message: 'Valor fora das opções permitidas.' })
    })
  })
  return issues
}

function calculate(expression: string, values: LabelRecord): string {
  const prepared = expression.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => String(Number(String(values[key] ?? '0').replace(',', '.')) || 0))
  if (!prepared.trim() || Array.from(prepared).some(char => !'0123456789.+-*/() \\t'.includes(char))) throw new Error('Fórmula inválida')
  const tokens = prepared.match(/\d+(?:\.\d+)?|[()+\-*/]/g) || []
  let index = 0
  const primary = (): number => {
    const token = tokens[index++]
    if (token === '(') { const result = sum(); if (tokens[index] !== ')') throw new Error('Parênteses inválidos'); index += 1; return result }
    if (token === '-') return -primary()
    if (!token || !/^\d/.test(token)) throw new Error('Fórmula inválida')
    return Number(token)
  }
  const product = (): number => { let value = primary(); while (tokens[index] === '*' || tokens[index] === '/') { const op = tokens[index++]; const next = primary(); value = op === '*' ? value * next : next === 0 ? (() => { throw new Error('Divisão por zero') })() : value / next } return value }
  const sum = (): number => { let value = product(); while (tokens[index] === '+' || tokens[index] === '-') { const op = tokens[index++]; const next = product(); value = op === '+' ? value + next : value - next } return value }
  const result = sum()
  if (index !== tokens.length) throw new Error('Fórmula inválida')
  return Number.isFinite(result) ? String(Number(result.toFixed(6))) : ''
}

export function resolveRecord(record: LabelRecord, fields: DynamicField[]): LabelRecord {
  const result = { ...record }
  const formulaFields=fields.filter(field=>field.formula?.trim())
  const byKey=new Map(formulaFields.map(field=>[field.key,field]))
  const visiting=new Set<string>()
  const visited=new Set<string>()
  const ordered:DynamicField[]=[]
  const visit=(field:DynamicField)=>{
    if(visited.has(field.key))return
    if(visiting.has(field.key))throw new Error('Fórmulas circulares não são permitidas.')
    visiting.add(field.key)
    const dependencies=Array.from((field.formula||'').matchAll(/\{([a-zA-Z0-9_]+)\}/g),match=>match[1])
    for(const dependency of dependencies){
      const dependencyField=byKey.get(dependency)
      if(dependencyField)visit(dependencyField)
    }
    visiting.delete(field.key)
    visited.add(field.key)
    ordered.push(field)
  }
  try{
    formulaFields.forEach(visit)
  }catch{
    formulaFields.forEach(field=>{result[field.key]=''})
    return result
  }
  for(const field of ordered){
    try{result[field.key]=calculate(field.formula||'',result)}
    catch{result[field.key]=''}
  }
  return result
}

export function generateProductionBatches(
  rows: LabelRecord[],
  fields: DynamicField[],
  rule: ProductionRule,
  groupSize = 3,
  remainder: RemainderPolicy = 'include',
): ProductionBatch[] {
  if (!rows.length) return []
  const size = Math.max(1, Math.floor(groupSize))
  const groups: LabelRecord[][] = []
  if (rule === 'per-row') rows.forEach(row => groups.push([row]))
  else if (rule === 'per-operation') groups.push(rows)
  else {
    const full = Math.floor(rows.length / size)
    const rest = rows.length % size
    if (rest && remainder === 'block') throw new Error('A quantidade não fecha um grupo completo. Ajuste a planilha ou a regra de restante.')
    for (let index = 0; index < full; index += 1) groups.push(rows.slice(index * size, (index + 1) * size))
    if (rest && remainder === 'include') groups.push(rows.slice(full * size))
  }
  return groups.map((group, index) => {
    const values: LabelRecord = {}
    for (const field of fields) {
      const source = group.map(row => String(row[field.key] ?? '')).filter(Boolean)
      const mode = rule === 'per-row' ? 'first' : rule === 'per-operation' ? field.aggregation || (field.type === 'number' ? 'sum' : 'join') : field.aggregation || 'first'
      if (mode === 'last') values[field.key] = source[source.length - 1] || ''
      else if (mode === 'sum') values[field.key] = String(source.reduce((sum, value) => sum + (Number(value.replace(',', '.')) || 0), 0))
      else if (mode === 'join') values[field.key] = [...new Set(source)].join(', ')
      else values[field.key] = source[0] || field.defaultValue || ''
    }
    const resolved = resolveRecord(values, fields)
    return { index: index + 1, firstRow: rows.indexOf(group[0]) + 1, lastRow: rows.indexOf(group[group.length - 1]) + 1, count: group.length, values: resolved }
  })
}

export function applyMask(value: string, mask?: string) {
  if (!mask) return value
  const chars = value.replace(/[^a-zA-Z0-9]/g, '')
  let cursor = 0
  return mask.replace(/[9Aa]/g, token => {
    const next = chars[cursor++]
    if (!next) return ''
    return token === '9' ? (/\d/.test(next) ? next : '') : token === 'A' ? next.toUpperCase() : next
  })
}
