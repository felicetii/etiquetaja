import { describe, expect, it } from 'vitest'
import { validateImportedProject } from './projectImport'
const item = { id:'a1', kind:'text', x:0, y:0, w:20, h:8, text:'Olá', color:'#123456', fontSize:12, fontFamily:'Arial', bold:true, value:'', rotation:0, opacity:100 }
const project = { format:'etiquetaja', version:1, name:'Teste', size:{w:80,h:50}, items:[item] }
describe('project import validation', () => {
  it('accepts a valid EtiquetaJá backup', () => expect(validateImportedProject(project)).toBe(true))
  it('rejects unknown formats and versions', () => expect(validateImportedProject({...project,version:99})).toBe(false))
  it('rejects invalid dimensions', () => expect(validateImportedProject({...project,size:{w:-1,h:50}})).toBe(false))
  it('rejects unsupported item kinds', () => expect(validateImportedProject({...project,items:[{...item,kind:'script'}]})).toBe(false))
  it('rejects oversized item collections', () => expect(validateImportedProject({...project,items:Array(501).fill(item)})).toBe(false))
  it('rejects remote image URLs', () => expect(validateImportedProject({...project,items:[{...item,src:'https://example.com/image.png'}]})).toBe(false))
})
