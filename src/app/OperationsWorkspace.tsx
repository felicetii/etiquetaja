import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, FileSpreadsheet, Layers3, Plus, Printer, Upload, WandSparkles, Trash2, Pencil, CircleAlert, CheckCircle2, Search, Download } from 'lucide-react'
import QRCode from 'qrcode'
import JsBarcode from 'jsbarcode'
import { supabase } from '../lib/supabase'
import {
  applyMask, extractDynamicFields, generateProductionBatches, mapImportedRows, parseDataFile,
  validateRecords, type DynamicField, type LabelRecord, type ProductionRule, type RemainderPolicy,
} from '../engines/labelData'

type DesignItem = {
  id: string; kind: 'text'|'rect'|'circle'|'qr'|'barcode'|'image'; x: number; y: number; w: number; h: number
  text: string; color: string; fontSize: number; fontFamily: string; bold: boolean; value: string
  src?: string; rotation: number; opacity: number; dynamicField?: DynamicField; condition?: {field:string;operator:'equals'|'not-equals'|'not-empty'|'empty';value:string}
}
type SavedTemplate = { id: string; name: string; size?: { w: number; h: number }; items?: DesignItem[]; printSetup?: any; workflow?: any; templateFamilyId?: string; templateVersion?: number; createdAt?: string }
type HistoryEntry = { id: string; name: string; date: string; labels: number; rows: number; rule: string; version?: number; sourceFile?: string; dataSnapshot?: LabelRecord[]; designSnapshot?: { schemaVersion: number; template: SavedTemplate }; settings?: Record<string,any> }
type Props = { savedTemplates: SavedTemplate[]; userId: string | null; initialTemplateId?: string; initialTab?: 'manual'|'import'; historyOnly?: boolean; onEditTemplate: (template: SavedTemplate) => void }

const blankRow = (fields: DynamicField[]): LabelRecord => Object.fromEntries(fields.map(field => [field.key, field.defaultValue || '']))
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')

export default function OperationsWorkspace({ savedTemplates, userId, initialTemplateId, initialTab = 'manual', historyOnly = false, onEditTemplate }: Props) {
  const designs = useMemo(() => savedTemplates.filter(template => Array.isArray(template.items) && template.items.length && template.size), [savedTemplates])
  const [templateId, setTemplateId] = useState('')
  const template = designs.find(item => item.id === templateId) || designs[0]
  const fields = useMemo(() => template ? extractDynamicFields(template.items || []) : [], [template])
  const [manualRows, setManualRows] = useState<LabelRecord[]>([])
  const [sourceRows, setSourceRows] = useState<LabelRecord[] | null>(null)
  const [mapping, setMapping] = useState<Record<string,string>>({})
  const [sourceName, setSourceName] = useState('')
  const [rule, setRule] = useState<ProductionRule>('per-row')
  const [groupSize, setGroupSize] = useState(3)
  const [remainder, setRemainder] = useState<RemainderPolicy>('include')
  const [copies, setCopies] = useState(1)
  const [tab, setTab] = useState<'manual'|'import'|'preview'>('manual')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [aggregation, setAggregation] = useState<Record<string,DynamicField['aggregation']>>({})
  const [printPage, setPrintPage] = useState<'a4'|'roll'|'custom'|'single'>('a4')
  const [pageW, setPageW] = useState(210)
  const [pageH, setPageH] = useState(297)
  const [margin, setMargin] = useState(8)
  const [gap, setGap] = useState(3)
  const [columns, setColumns] = useState(0)

  useEffect(() => {
    let active=true
    if (!userId) { try { setHistory(JSON.parse(localStorage.getItem('etiquetaja:history:guest')||'[]')) } catch { setHistory([]) }; return () => { active=false } }
    async function loadHistory(){
      try {
        const {data,error}=await supabase.from('label_productions').select('id,template_name,template_version,row_count,label_count,rule,source_file,created_at,data_snapshot,design_snapshot,settings').eq('user_id',userId).order('created_at',{ascending:false}).limit(100)
        if(error)throw error
        const cloud=(data||[]).map((row:any)=>({id:row.id,name:row.template_name,date:row.created_at,labels:row.label_count,rows:row.row_count,rule:row.rule,version:row.template_version,sourceFile:row.source_file||undefined,dataSnapshot:row.data_snapshot||[],settings:row.settings||{},designSnapshot:row.design_snapshot||undefined}))
        if(active){setHistory(cloud);localStorage.setItem('etiquetaja:history:'+userId,JSON.stringify(cloud))}
      } catch { try { const local=JSON.parse(localStorage.getItem('etiquetaja:history:'+userId)||'[]'); if(active)setHistory(local) } catch { if(active)setHistory([]) } }
    }
    void loadHistory()
    return ()=>{active=false}
  }, [userId])
  useEffect(() => { if (initialTemplateId && designs.some(item => item.id === initialTemplateId)) setTemplateId(initialTemplateId) }, [initialTemplateId, designs])
  useEffect(() => { setTab(initialTab) }, [initialTab])

  useEffect(() => {
    if (!template) return
    const next = [blankRow(fields)]
    setManualRows(next)
    setSourceRows(null); setSourceName(''); setMapping({}); setMessage(''); setTab('manual'); setAggregation({})
    const presets = template.printSetup
    if (presets) {
      setPrintPage(presets.mode === 'roll' ? 'roll' : presets.mode === 'single' ? 'single' : presets.mode === 'custom' ? 'custom' : 'a4')
      setPageW(Number(presets.pageW) || 210); setPageH(Number(presets.pageH) || 297)
      setMargin(Number(presets.margin) || 8); setGap(Number(presets.gap) || 3); setColumns(Math.max(0,Number(presets.columns)||0))
    } else {
      setPrintPage('a4');setPageW(210);setPageH(297);setMargin(8);setGap(3);setColumns(0)
    }
  }, [template?.id])

  const importedRows = useMemo(() => sourceRows ? mapImportedRows(sourceRows, fields, mapping).map(row=>Object.fromEntries(fields.map(field=>[field.key,applyMask(String(row[field.key]||''),field.mask)]))) : null, [sourceRows, fields, mapping])
  const rows = importedRows || manualRows
  const issues = useMemo(() => validateRecords(rows, fields), [rows, fields])
  const configuredFields = useMemo(() => fields.map(field => ({ ...field, aggregation: aggregation[field.key] || (rule==='per-operation'?(field.type==='number'?'sum':'join'):(field.aggregation||'first')) })), [fields, aggregation, rule])
  const batches = useMemo(() => {
    try { return { values: generateProductionBatches(rows, configuredFields, rule, groupSize, remainder), error: '' } }
    catch (error) { return { values: [], error: error instanceof Error ? error.message : 'Não foi possível gerar o lote.' } }
  }, [rows, configuredFields, rule, groupSize, remainder])
  const labelCount = batches.values.length * copies
  const headers = sourceRows?.length ? Object.keys(sourceRows[0]) : []

  function updateRow(index: number, key: string, value: string) {
    const field=fields.find(item=>item.key===key)
    setManualRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: applyMask(value,field?.mask) } : row))
  }
  function addRow() {
    setSourceRows(null); setSourceName('')
    setManualRows(current => [...current, blankRow(fields)])
  }
  function removeRow(index: number) { setManualRows(current => current.filter((_, rowIndex) => rowIndex !== index)) }
  async function importFile(file?: File) {
    if (!file) return
    if(file.size>20*1024*1024){setMessage('O arquivo excede o limite de 20 MB. Divida a planilha em lotes menores.');return}
    setBusy(true); setMessage('')
    try {
      const parsed = await parseDataFile(file)
      if (!parsed.length) throw new Error('Não encontrei linhas de dados na primeira aba do arquivo.')
      const nextMapping: Record<string,string> = {}
      const columns = Object.keys(parsed[0])
      for (const field of fields) {
        const found = columns.find(column => normalize(column) === field.key) || columns.find(column => normalize(column) === normalize(field.label))
        if (found) nextMapping[field.key] = found
      }
      setSourceRows(parsed); setMapping(nextMapping); setSourceName(file.name); setTab('import')
      const mappedCount = fields.filter(field => nextMapping[field.key]).length
      setMessage('Arquivo lido: ' + parsed.length + ' linhas. ' + mappedCount + ' de ' + fields.length + ' campos reconhecidos automaticamente.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao importar o arquivo.') }
    finally { setBusy(false) }
  }

  async function printBatch() {
    if (!template || !batches.values.length || issues.length) { setMessage('Corrija os dados obrigatórios antes de imprimir.'); return }
    setBusy(true); setMessage('')
    try {
      const labelHtml: string[] = []
      for (const batch of batches.values) {
        for (let copy = 0; copy < copies; copy += 1) {
          const elements = await Promise.all((template.items || []).filter(item=>conditionMatches(item.condition,batch.values)).map(async item => {
            const field = item.dynamicField
            let value = field ? String(batch.values[field.key] ?? field.defaultValue ?? '') : item.kind === 'text' ? item.text : item.value
            if (item.kind === 'text') value = replaceTokens(value,batch.values)
            let body = ''
            if (item.kind === 'text') body = escapeHtml(value)
            else if (item.kind === 'rect' || item.kind === 'circle') body = ''
            else if (item.kind === 'image') {
              const src = field ? value : item.src || ''
              if (safeImageSource(src)) body = '<img src="' + escapeAttr(src) + '" style="width:100%;height:100%;object-fit:contain">'
            } else if (item.kind === 'qr' && value) {
              const src = await QRCode.toDataURL(value, { width: 360, margin: 1 })
              body = '<img src="' + src + '" style="width:100%;height:100%;object-fit:contain">'
            } else if (item.kind === 'barcode' && value) {
              const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
              JsBarcode(svg, value, { format: 'CODE128', width: 2, height: 90, displayValue: true, margin: 0 })
              body = svg.outerHTML
            }
            if (field?.formula && item.kind === 'text') body = escapeHtml(value)
            const color=safeCssColor(replaceTokens(item.color,batch.values))
            return '<div style="position:absolute;left:'+item.x+'mm;top:'+item.y+'mm;width:'+item.w+'mm;height:'+item.h+'mm;transform:rotate('+item.rotation+'deg);opacity:'+(item.opacity/100)+';color:'+escapeAttr(color)+';font-family:'+escapeAttr(safeFontFamily(item.fontFamily))+';font-size:'+(item.fontSize/3.78)+'mm;font-weight:'+(item.bold?700:400)+';background:'+(item.kind==='rect'||item.kind==='circle'?escapeAttr(color):'transparent')+';border-radius:'+(item.kind==='circle'?'50%':'0')+';display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:pre-wrap;word-break:break-word">'+body+'</div>'
          }))
          labelHtml.push('<article class="label">' + elements.join('') + '</article>')
        }
      }
      const size = template.size!
      const individualPage=printPage==='single'||printPage==='roll'
      const effectivePageW=individualPage?size.w:pageW, effectivePageH=individualPage?size.h:pageH
      const effectiveMargin=individualPage?0:margin, effectiveGap=individualPage?0:gap
      const fitColumns=individualPage?1:Math.max(1,Math.floor((effectivePageW-effectiveMargin*2+effectiveGap)/(size.w+effectiveGap)))
      const cols=individualPage?1:columns>0?Math.min(columns,fitColumns):fitColumns
      const popup = window.open('', '_blank', 'width=1100,height=800')
      if (!popup) throw new Error('Permita pop-ups para abrir a prévia de impressão.')
      popup.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+escapeHtml(template.name)+'</title><style>*{box-sizing:border-box}body{margin:0;font:12px Arial;color:#111}.sheet{display:grid;grid-template-columns:repeat('+cols+','+size.w+'mm);gap:'+effectiveGap+'mm;padding:'+effectiveMargin+'mm;align-content:start}'+((printPage==='single'||printPage==='roll')?'.label:not(:last-child){break-after:page;page-break-after:always}':'')+'.label{position:relative;width:'+size.w+'mm;height:'+size.h+'mm;overflow:hidden;break-inside:avoid;border:0 solid transparent}@page{size:'+effectivePageW+'mm '+effectivePageH+'mm;margin:0}@media screen{body{background:#e8eae6}.sheet{background:white;min-height:100vh;width:max-content;margin:20px auto;box-shadow:0 3px 24px #0002}.label{outline:1px dashed #ccc}}</style></head><body><main class="sheet">'+labelHtml.join('')+'</main></body></html>')
      popup.onload=()=>popup.print()
      popup.document.close()
      const productionId=crypto.randomUUID()
      const snapshotLimit=10000
      const snapshotByteLimit=500000
      const snapshotRows:LabelRecord[]=[]
      let snapshotBytes=0
      for(const record of rows){
        if(snapshotRows.length>=snapshotLimit)break
        const recordBytes=new TextEncoder().encode(JSON.stringify(record)).length
        if(snapshotBytes+recordBytes>snapshotByteLimit)break
        snapshotRows.push(record);snapshotBytes+=recordBytes
      }
      const snapshotTruncated=snapshotRows.length<rows.length
      const productionRow={
        id:productionId,user_id:userId,
        template_id:/^[0-9a-f-]{36}$/i.test(template.id)?template.id:null,
        template_name:template.name,template_version:template.templateVersion||1,
        row_count:rows.length,label_count:labelCount,rule,source_file:sourceName||null,
        data_snapshot:snapshotRows,
        design_snapshot:null as {schemaVersion:number;template:SavedTemplate}|null,
        settings:{copies,groupSize,remainder,printPage,pageW,pageH,margin,gap,columns,aggregation:configuredFields.map(field=>({key:field.key,mode:field.aggregation||'first'})),snapshotTruncated,snapshotRows:snapshotRows.length,snapshotBytes,designSnapshotTruncated:false,designSnapshotBytes:0},
      }
      const designSnapshot={schemaVersion:1,template:JSON.parse(JSON.stringify(template)) as SavedTemplate}
      const designSnapshotBytes=new TextEncoder().encode(JSON.stringify(designSnapshot)).length
      const designSnapshotTooLarge=designSnapshotBytes>500000
      if(!designSnapshotTooLarge)productionRow.design_snapshot=designSnapshot
      productionRow.settings={...productionRow.settings,designSnapshotTruncated:designSnapshotTooLarge,designSnapshotBytes}
      const historyError = userId ? (await supabase.from('label_productions').insert(productionRow)).error : null
      const entry: HistoryEntry = { id: productionId, name: template.name, date: new Date().toISOString(), labels: labelCount, rows: rows.length, rule, version:template.templateVersion||1, sourceFile:sourceName||undefined, dataSnapshot:productionRow.data_snapshot, designSnapshot:productionRow.design_snapshot||undefined, settings:productionRow.settings }
      const next = [entry, ...history].slice(0, 100)
      setHistory(next); try{localStorage.setItem('etiquetaja:history:' + (userId || 'guest'), JSON.stringify(next))}catch{/* Histórico em nuvem permanece como fonte principal. */}
      setMessage(historyError ? 'Lote preparado, mas não consegui sincronizar o histórico: '+historyError.message : snapshotTruncated||designSnapshotTooLarge ? 'Lote preparado, mas o histórico atingiu o limite de armazenamento; a reimpressão idêntica não estará disponível.' : userId ? 'Lote preparado e histórico sincronizado com sua conta.' : 'Lote preparado. Histórico salvo neste dispositivo.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível preparar a impressão.') }
    finally { setBusy(false) }
  }

  async function reprintEntry(entry:HistoryEntry) {
    const saved=entry.designSnapshot?.template
    if(!saved?.size||!saved.items?.length||!entry.dataSnapshot?.length||entry.settings?.snapshotTruncated||entry.settings?.designSnapshotTruncated){
      setMessage('Este lote não possui todos os dados necessários para uma reimpressão idêntica.')
      return
    }
    setBusy(true);setMessage('')
    try{
      const savedFields=extractDynamicFields(saved.items)
      const aggregationMap=Object.fromEntries((entry.settings?.aggregation||[]).map((item:any)=>[item.key,item.mode]))
      const configured=savedFields.map(field=>({...field,aggregation:aggregationMap[field.key]||field.aggregation||'first'}))
      const generated=generateProductionBatches(entry.dataSnapshot,configured,entry.rule as ProductionRule,Number(entry.settings?.groupSize)||3,(entry.settings?.remainder||'include') as RemainderPolicy)
      const copies=Math.max(1,Number(entry.settings?.copies)||1)
      const labelHtml:string[]=[]
      for(const batch of generated){
        for(let copy=0;copy<copies;copy++){
          const elements=await Promise.all(saved.items.filter(item=>conditionMatches(item.condition,batch.values)).map(async item=>{
            const field=item.dynamicField
            let value=field?String(batch.values[field.key]??field.defaultValue??''):item.kind==='text'?item.text:item.value
            if(item.kind==='text')value=replaceTokens(value,batch.values)
            let body=''
            if(item.kind==='text')body=escapeHtml(value)
            else if(item.kind==='rect'||item.kind==='circle')body=''
            else if(item.kind==='image'){const src=field?value:item.src||'';if(safeImageSource(src))body='<img src="'+escapeAttr(src)+'" style="width:100%;height:100%;object-fit:contain">'}
            else if(item.kind==='qr'&&value){const src=await QRCode.toDataURL(value,{width:360,margin:1});body='<img src="'+src+'" style="width:100%;height:100%;object-fit:contain">'}
            else if(item.kind==='barcode'&&value){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');JsBarcode(svg,value,{format:'CODE128',width:2,height:90,displayValue:true,margin:0});body=svg.outerHTML}
            const color=safeCssColor(replaceTokens(item.color,batch.values))
            return '<div style="position:absolute;left:'+item.x+'mm;top:'+item.y+'mm;width:'+item.w+'mm;height:'+item.h+'mm;transform:rotate('+item.rotation+'deg);opacity:'+(item.opacity/100)+';color:'+escapeAttr(color)+';font-family:'+escapeAttr(safeFontFamily(item.fontFamily))+';font-size:'+(item.fontSize/3.78)+'mm;font-weight:'+(item.bold?700:400)+';background:'+(item.kind==='rect'||item.kind==='circle'?escapeAttr(color):'transparent')+';border-radius:'+(item.kind==='circle'?'50%':'0')+';display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:pre-wrap;word-break:break-word">'+body+'</div>'
          }))
          labelHtml.push('<article class="label">'+elements.join('')+'</article>')
        }
      }
      const size=saved.size
      const printPage=(entry.settings?.printPage||'a4') as 'a4'|'roll'|'custom'|'single'
      const individualPage=printPage==='single'||printPage==='roll'
      const pageW=Number(entry.settings?.pageW)||210,pageH=Number(entry.settings?.pageH)||297
      const margin=Number(entry.settings?.margin)||0,gap=Number(entry.settings?.gap)||0
      const effectivePageW=individualPage?size.w:pageW,effectivePageH=individualPage?size.h:pageH
      const effectiveMargin=individualPage?0:margin,effectiveGap=individualPage?0:gap
      const fitColumns=individualPage?1:Math.max(1,Math.floor((effectivePageW-effectiveMargin*2+effectiveGap)/(size.w+effectiveGap)))
      const requestedColumns=Number(entry.settings?.columns)||0
      const cols=individualPage?1:requestedColumns>0?Math.min(requestedColumns,fitColumns):fitColumns
      const popup=window.open('','_blank','width=1100,height=800')
      if(!popup)throw new Error('Permita pop-ups para abrir a prévia de impressão.')
      popup.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+escapeHtml(saved.name)+'</title><style>*{box-sizing:border-box}body{margin:0;font:12px Arial;color:#111}.sheet{display:grid;grid-template-columns:repeat('+cols+','+size.w+'mm);gap:'+effectiveGap+'mm;padding:'+effectiveMargin+'mm;align-content:start}'+((printPage==='single'||printPage==='roll')?'.label:not(:last-child){break-after:page;page-break-after:always}':'')+'.label{position:relative;width:'+size.w+'mm;height:'+size.h+'mm;overflow:hidden;break-inside:avoid;border:0 solid transparent}@page{size:'+effectivePageW+'mm '+effectivePageH+'mm;margin:0}@media screen{body{background:#e8eae6}.sheet{background:white;min-height:100vh;width:max-content;margin:20px auto;box-shadow:0 3px 24px #0002}.label{outline:1px dashed #ccc}}</style></head><body><main class="sheet">'+labelHtml.join('')+'</main></body></html>')
      popup.onload=()=>popup.print();popup.document.close()
      setMessage('Lote original enviado para impressão com o design e os dados salvos.')
    }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível reimprimir este lote.')}
    finally{setBusy(false)}
  }

  if (!designs.length) return <section className="production-page">
    <header className="production-heading"><div><span className="production-kicker">ETIQUETAJÁ / PRODUÇÃO</span><h1>Transforme seus designs em produção.</h1><p>Primeiro crie e salve um modelo no editor. Depois ele aparecerá aqui para receber dados e gerar lotes.</p></div><span className="production-free">100% gratuito</span></header>
    <div className="production-empty"><div className="production-empty-icon"><Layers3 size={28}/></div><h2>Sua biblioteca está pronta para receber o primeiro modelo.</h2><p>No Editor, desenhe sua etiqueta, transforme textos em campos dinâmicos e salve como modelo reutilizável.</p><button onClick={() => onEditTemplate({id:'',name:'Novo modelo',size:{w:80,h:50},items:[]})}>Abrir editor <ArrowRight size={16}/></button></div>
    {history.length > 0 && <HistoryPanel history={history} onReprint={entry=>void reprintEntry(entry)}/>}
  </section>

  if (historyOnly) return <main className="ej-history-page"><div className="ej-page-heading"><div><span className="ej-eyebrow">ETIQUETAJÁ / REGISTROS</span><h1>Histórico de produções</h1><p>Consulte os lotes já preparados e os dados preservados em cada produção.</p></div></div><HistoryPanel history={history} onReprint={entry=>void reprintEntry(entry)}/></main>

  return <section className="production-page">
    <header className="production-heading"><div><span className="production-kicker">ETIQUETAJÁ / CENTRAL DE PRODUÇÃO</span><h1>Produza suas etiquetas.</h1><p>Escolha um modelo, preencha os dados e confira a folha antes de imprimir.</p></div><span className="production-free">100% gratuito</span></header>
    <div className="production-progress" aria-label="Etapas da produção">
      <span className="done"><i>✓</i> Modelo</span><span className={rows.length&&fields.length?'done':''}><i>{rows.length&&fields.length?'✓':'2'}</i> Dados</span><span className={batches.values.length&&!issues.length?'done':''}><i>{batches.values.length&&!issues.length?'✓':'3'}</i> Conferir</span><span><i>4</i> Gerar</span>
    </div>
    <div className="production-workspace">
      <section className="production-card production-source">
        <div className="production-card-head"><div><span className="production-step">01 / MODELO</span><h2>Escolha o design</h2></div><Layers3 size={20}/></div>
        <select className="production-select" value={template?.id || ''} onChange={event => setTemplateId(event.target.value)}>{designs.map(item => <option value={item.id} key={item.id}>{item.name} · {item.size?.w} × {item.size?.h} mm</option>)}</select>
        {template && <div className="production-template-summary"><div className="production-mini-label" style={{aspectRatio:(template.size!.w/template.size!.h)}}><span>{template.name}</span><b>{fields.length} campos dinâmicos</b></div><div><b>{template.name}</b><small>{template.size!.w} × {template.size!.h} mm · {template.items!.length} elementos</small><button onClick={() => onEditTemplate(template)}><Pencil size={13}/> Editar design</button></div></div>}
        <div className="production-card-head production-data-head"><div><span className="production-step">02 / DADOS</span><h2>Alimente seu modelo</h2></div><FileSpreadsheet size={20}/></div>
        <div className="production-tabs"><button className={tab==='manual'?'active':''} onClick={()=>{setTab('manual');setSourceRows(null);setSourceName('')}}>Preencher manualmente</button><button className={tab==='import'?'active':''} onClick={()=>setTab('import')}>Importar Excel / CSV</button>{sourceRows&&<button className={tab==='preview'?'active':''} onClick={()=>setTab('preview')}>Pré-visualizar dados</button>}</div>
        {tab==='manual' && <div className="production-manual">
          {!fields.length ? <div className="production-inline-note">Este design ainda não tem campos dinâmicos. Volte ao editor e transforme textos ou códigos em campos.</div> : <div className="production-table-wrap"><table className="production-table"><thead><tr>{fields.map(field=><th key={field.key}>{field.label}{field.required?' *':''}</th>)}<th/></tr></thead><tbody>{manualRows.map((row,index)=><tr key={index}>{fields.map(field=><td key={field.key}>{field.type==='select'?<select aria-label={field.label+' linha '+(index+1)} disabled={Boolean(field.formula)} value={row[field.key]||''} onChange={event=>updateRow(index,field.key,event.target.value)}><option value="">Selecionar</option>{(field.options||[]).map(option=><option key={option} value={option}>{option}</option>)}</select>:<input aria-label={field.label+' linha '+(index+1)} type={field.type==='number'?'number':field.type==='date'?'text':'text'} disabled={Boolean(field.formula)} value={row[field.key] || ''} placeholder={field.formula?'Calculado':field.type==='date'?'DD/MM/AAAA':field.defaultValue || 'Preencher'} onChange={event=>updateRow(index,field.key,event.target.value)}/>}</td>)}<td><button className="production-icon-btn" onClick={()=>removeRow(index)} title="Remover linha"><Trash2 size={14}/></button></td></tr>)}</tbody></table></div>}
          <button className="production-add-row" onClick={addRow} disabled={!fields.length}><Plus size={15}/> Adicionar linha</button>
        </div>}
        {tab==='import' && <div className="production-import">
          <label className="production-drop"><input type="file" accept=".csv,.txt,.xlsx" onChange={event=>void importFile(event.target.files?.[0])}/><Upload size={23}/><b>{busy?'Lendo arquivo…':sourceName || 'Selecionar planilha ou CSV'}</b><small>Excel (.xlsx) ou CSV · Primeira aba do arquivo</small></label>
          {sourceRows && <div className="production-mapping"><b>Relacionar colunas da planilha</b>{fields.map(field=><label key={field.key}><span>{field.label}</span><select value={mapping[field.key] || ''} onChange={event=>setMapping(current=>({...current,[field.key]:event.target.value}))}><option value="">Não vinculado</option>{headers.map(header=><option key={header} value={header}>{header}</option>)}</select></label>)}<small>{sourceRows.length} linhas importadas. Campos não vinculados usarão o valor padrão ou ficarão vazios.</small><button onClick={()=>setTab('preview')}>Conferir dados <ArrowRight size={14}/></button></div>}
        </div>}
        {tab==='preview' && importedRows && <div className="production-import-preview">
          <div className="production-preview-title"><b>Conferência dos dados importados</b><button onClick={()=>setTab('import')}>Voltar ao mapeamento</button></div>
          <p>{sourceName} · {rows.length} linhas reconhecidas · mostrando até 20</p>
          <div className="production-table-wrap"><table className="production-table"><thead><tr>{fields.map(field=><th key={field.key}>{field.label}</th>)}</tr></thead><tbody>{rows.slice(0,20).map((row,index)=><tr key={index}>{fields.map(field=><td key={field.key}><span className={row[field.key]?'':'production-missing-value'}>{row[field.key]||'—'}</span></td>)}</tr>)}</tbody></table></div>
          {issues.length>0?<div className="production-warning"><CircleAlert size={16}/>{issues.length} problemas foram encontrados. Corrija o mapeamento ou os dados de origem.</div>:<div className="production-import-ok"><CheckCircle2 size={16}/> Dados importados e validados.</div>}
          <button className="production-add-row" onClick={()=>setTab('import')}>Ajustar colunas</button>
        </div>}
        {message && <p className="production-message" role="status">{message}</p>}
      </section>
      <section className="production-card production-output">
        <div className="production-card-head"><div><span className="production-step">03 / GERAÇÃO</span><h2>Configurar o lote</h2></div><WandSparkles size={20}/></div>
        <label className="production-label">Regra de geração<select className="production-select" value={rule} onChange={event=>setRule(event.target.value as ProductionRule)}><option value="per-row">Simples · uma etiqueta por linha</option><option value="per-group">Avançado · uma etiqueta por grupo</option><option value="per-operation">Avançado · uma etiqueta por operação</option></select></label>
        {rule==='per-group' && <><label className="production-label">Itens por grupo<input type="number" min="2" max="10000" value={groupSize} onChange={event=>setGroupSize(Math.max(2,Number(event.target.value)))}/></label><label className="production-label">Grupo incompleto<select className="production-select" value={remainder} onChange={event=>setRemainder(event.target.value as RemainderPolicy)}><option value="include">Incluir um último grupo</option><option value="ignore">Ignorar restante</option><option value="block">Bloquear até completar</option></select></label></>}
        {rule!=='per-row' && fields.length>0 && <div className="production-aggregation"><b>Como consolidar cada campo</b>{fields.map(field=><label key={field.key}><span>{field.label}</span><select value={aggregation[field.key] || (rule==='per-operation'?(field.type==='number'?'sum':'join'):(field.aggregation||'first'))} onChange={event=>setAggregation(current=>({...current,[field.key]:event.target.value as DynamicField['aggregation']}))}><option value="first">Primeiro valor</option><option value="last">Último valor</option><option value="join">Lista de valores</option><option value="sum">Somar números</option></select></label>)}</div>}
        <div className="production-settings-grid"><label className="production-label">Cópias por etiqueta<input type="number" min="1" max="5000" value={copies} onChange={event=>setCopies(Math.min(5000,Math.max(1,Number(event.target.value))))}/></label><label className="production-label">Impressão<select className="production-select" value={printPage} onChange={event=>setPrintPage(event.target.value as any)}><option value="a4">Folha / A4</option><option value="single">Uma etiqueta por página</option><option value="roll">Bobina térmica</option><option value="custom">Papel personalizado</option></select></label></div>
        {printPage!=='single'&&printPage!=='roll'&&<label className="production-label">Colunas por linha<select className="production-select" value={columns} onChange={event=>setColumns(Number(event.target.value))}><option value="0">Automático · aproveitar a folha</option>{[1,2,3,4,5,6].map(value=><option key={value} value={value}>{value} {value===1?'coluna':'colunas'}</option>)}</select></label>}
        <details className="production-print-settings"><summary>Dimensões da folha e margens</summary><div className="production-settings-grid"><label className="production-label">Largura (mm)<input type="number" value={pageW} onChange={event=>setPageW(Math.max(20,Number(event.target.value)))}/></label><label className="production-label">Altura (mm)<input type="number" value={pageH} onChange={event=>setPageH(Math.max(20,Number(event.target.value)))}/></label><label className="production-label">Margem (mm)<input type="number" value={margin} onChange={event=>setMargin(Math.max(0,Number(event.target.value)))}/></label><label className="production-label">Espaçamento (mm)<input type="number" value={gap} onChange={event=>setGap(Math.max(0,Number(event.target.value)))}/></label></div></details>
        <div className="production-total"><div><span>ETIQUETAS PREVISTAS</span><strong>{labelCount.toLocaleString('pt-BR')}</strong><small>{rows.length} linhas de dados · {batches.values.length} designs gerados</small></div><div className="production-total-icon"><CheckCircle2 size={23}/></div></div>
        {issues.length>0 && <div className="production-warning"><CircleAlert size={16}/><span>{issues.length} inconsistências. Primeira: linha {issues[0].row}, {issues[0].field}: {issues[0].message}</span></div>}
        {batches.error && <div className="production-warning"><CircleAlert size={16}/>{batches.error}</div>}
        <button className="production-print-btn" onClick={()=>void printBatch()} disabled={busy || !batches.values.length || Boolean(issues.length) || Boolean(batches.error)}><Printer size={17}/>{busy?'Preparando lote…':'Pré-visualizar e imprimir'} <ArrowRight size={16}/></button>
        <div className="production-preview-area"><div className="production-preview-title"><b>Prévia do design preenchido</b><span>Primeiro resultado do lote</span></div>{batches.values.length && template ? <DesignPreview template={template} values={batches.values[0].values}/> : null}<div className="production-preview-title production-preview-secondary"><b>Dados gerados</b><span>Até 6 etiquetas</span></div>{batches.values.length ? <div className="production-preview-grid">{batches.values.slice(0,6).map(batch=><article key={batch.index}><small>ETIQUETA {String(batch.index).padStart(3,'0')}</small>{fields.slice(0,3).map(field=><span key={field.key}><b>{field.label}:</b> {batch.values[field.key] || '—'}</span>)}<footer>{batch.count} {batch.count===1?'linha':'linhas'} agrupadas</footer></article>)}</div> : <div className="production-inline-note">Preencha os campos para visualizar os lotes.</div>}</div>
      </section>
    </div>
    <div className="production-history-wrap"><HistoryPanel history={history} onReprint={entry=>void reprintEntry(entry)}/></div>
  </section>
}

function replaceTokens(value:string,record:LabelRecord){return value.replace(/\{\{\s*([\w-]+)\s*\}\}/g,(_match,key)=>String(record[key]??''))}
function conditionMatches(condition:DesignItem['condition'],record:LabelRecord){
  if(!condition)return true
  const value=String(record[condition.field]??'')
  if(condition.operator==='equals')return value===condition.value
  if(condition.operator==='not-equals')return value!==condition.value
  if(condition.operator==='not-empty')return Boolean(value.trim())
  if(condition.operator==='empty')return !value.trim()
  return true
}
function DesignPreview({template,values}:{template:SavedTemplate;values:LabelRecord}){
  const size=template.size!
  return <div className="production-design-preview" style={{aspectRatio:size.w+'/'+size.h,containerType:'inline-size'}}>
    {(template.items||[]).filter(item=>conditionMatches(item.condition,values)).map(item=>{
      const value=item.dynamicField?String(values[item.dynamicField.key]??item.dynamicField.defaultValue??''):item.kind==='text'?replaceTokens(item.text,values):item.value
      const color=replaceTokens(item.color,values)
      const style:React.CSSProperties={position:'absolute',left:(item.x/size.w*100)+'%',top:(item.y/size.h*100)+'%',width:(item.w/size.w*100)+'%',height:(item.h/size.h*100)+'%',transform:'rotate('+item.rotation+'deg)',opacity:item.opacity/100,color,background:item.kind==='rect'||item.kind==='circle'?color:'transparent',borderRadius:item.kind==='circle'?'50%':0,fontSize:(item.fontSize/3.78/size.w*100)+'cqw',fontFamily:safeFontFamily(item.fontFamily),fontWeight:item.bold?700:400,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',whiteSpace:'pre-wrap',wordBreak:'break-word'}
      if(item.kind==='text')return <div key={item.id} style={style}>{value}</div>
      if(item.kind==='rect'||item.kind==='circle')return <div key={item.id} style={style}/>
      if(item.kind==='image')return <div key={item.id} style={style}>{safeImageSource(item.dynamicField?value:item.src||'')?<img src={item.dynamicField?value:item.src} alt="" style={{width:'100%',height:'100%',objectFit:'contain'}}/>:null}</div>
      return <div key={item.id} style={style}><CodePreview kind={item.kind} value={value} fallback={item.src}/></div>
    })}
  </div>
}
function CodePreview({kind,value,fallback}:{kind:'qr'|'barcode'|'text';value:string;fallback?:string}){
  const [src,setSrc]=useState(fallback||'')
  useEffect(()=>{
    let active=true
    async function build(){try{
      if(!value){setSrc(fallback||'');return}
      if(kind==='qr'){const next=await QRCode.toDataURL(value,{width:260,margin:1});if(active)setSrc(next)}
      else if(kind==='barcode'){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');JsBarcode(svg,value,{format:'CODE128',width:1.5,height:54,displayValue:false,margin:0});if(active)setSrc('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML))}
    }catch{if(active)setSrc(fallback||'')}}
    void build();return()=>{active=false}
  },[kind,value,fallback])
  return src?<img src={src} alt="" style={{width:'100%',height:'100%',objectFit:'contain'}}/>:<span style={{fontSize:7,color:'#a1a69d'}}>Código</span>
}

function HistoryPanel({history,onReprint}:{history:HistoryEntry[];onReprint?:(entry:HistoryEntry)=>void}) {
  const [openId,setOpenId]=useState<string|null>(null)
  const [query,setQuery]=useState('')
  const [period,setPeriod]=useState('30')
  const selected=history.find(item=>item.id===openId)
  const columns=selected?.dataSnapshot?.length?Object.keys(selected.dataSnapshot[0]):[]
  const filtered=useMemo(()=>{
    const cutoff=period==='all'?0:Date.now()-Number(period)*86400000
    const term=query.trim().toLocaleLowerCase('pt-BR')
    return history.filter(item=>{
      const date=new Date(item.date).getTime()
      const within=period==='all'||(Number.isFinite(date)&&date>=cutoff)
      const haystack=[item.name,item.sourceFile||'',item.rule,...(item.dataSnapshot||[]).slice(0,30).flatMap(row=>Object.values(row).map(String))].join(' ').toLocaleLowerCase('pt-BR')
      return within&&(!term||haystack.includes(term))
    })
  },[history,period,query])
  function exportCsv(){
    const quote=(value:unknown)=>'"'+String(value??'').replace(/"/g,'""')+'"'
    const rows=[['Quando','Produção','Versão','Origem dos dados','Linhas','Etiquetas','Regra'],...filtered.map(item=>[
      new Date(item.date).toLocaleString('pt-BR'),item.name,item.version||1,
      item.sourceFile||'Preenchido à mão',item.rows,item.labels,
      item.rule==='per-row'?'Por linha':item.rule==='per-group'?'Por grupo':'Por operação'
    ])]
    const csv='\uFEFF'+rows.map(row=>row.map(quote).join(';')).join('\r\n')
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    const anchor=document.createElement('a');anchor.href=url;anchor.download='etiquetaja-historico.csv';anchor.click();URL.revokeObjectURL(url)
  }
  return <section className="production-history">
    <div className="production-history-heading"><div><span className="production-step">REGISTROS DE PRODUÇÃO</span><h2>Histórico de produção</h2><p>Consulte os lotes e os dados preservados em cada registro.</p></div>
      <div className="history-tools"><label className="history-search"><Search size={15}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscar por lote, produto ou modelo"/></label><select aria-label="Período do histórico" value={period} onChange={event=>setPeriod(event.target.value)}><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="all">Todo o período</option></select><button className="history-export" onClick={exportCsv} disabled={!filtered.length}><Download size={14}/> Exportar CSV</button></div>
    </div>
    {filtered.length ? <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Quando</th><th>Produção</th><th>Modelo usado</th><th>Dados</th><th>Etiquetas</th><th>Ações</th></tr></thead><tbody>{filtered.map(item=><tr key={item.id} className={openId===item.id?'history-row-selected':''}><td className="history-date">{new Date(item.date).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</td><td className="history-production-name">{item.name}</td><td>{item.name}{item.version?', v'+item.version:''}</td><td>{item.sourceFile?(item.sourceFile.toLowerCase().endsWith('.csv')?'Arquivo CSV':'Planilha Excel'):'Preenchido à mão'}</td><td className="history-count">{item.labels.toLocaleString('pt-BR')}</td><td><button className="history-detail-button" onClick={()=>setOpenId(openId===item.id?null:item.id)}>{openId===item.id?'Fechar':'Ver detalhes'}</button></td></tr>)}</tbody></table></div> : <div className="history-empty">{history.length?'Nenhum lote encontrado para essa busca ou período.':'Nenhuma produção registrada ainda.'}</div>}
    {selected&&<div className="production-history-detail">
      <div className="production-preview-title"><b>Detalhes do lote · {selected.name}</b><button onClick={()=>setOpenId(null)}>Fechar</button></div>
      <div className="production-history-meta"><span><b>{selected.labels}</b> etiquetas</span><span><b>{selected.rows}</b> linhas de entrada</span><span><b>{selected.settings?.copies||1}</b> cópias por etiqueta</span><span><b>{selected.settings?.printPage||'—'}</b> formato</span></div>
      {selected.sourceFile&&<p className="production-history-file">Arquivo de origem: {selected.sourceFile}</p>}
      {columns.length>0?<div className="production-table-wrap"><table className="production-table"><thead><tr>{columns.map(key=><th key={key}>{key}</th>)}</tr></thead><tbody>{selected.dataSnapshot!.slice(0,50).map((record,index)=><tr key={index}>{columns.map(key=><td key={key}>{record[key]||'—'}</td>)}</tr>)}</tbody></table></div>:<p className="production-inline-note">Não há instantâneo de dados disponível para este lote antigo.</p>}
      {selected.settings?.snapshotTruncated&&<small className="production-snapshot-note">O histórico preservou {selected.settings?.snapshotRows??selected.dataSnapshot?.length??0} linhas (limite de 10.000 linhas ou aproximadamente 500 KB).</small>}
      {selected.designSnapshot&&!selected.settings?.snapshotTruncated&&!selected.settings?.designSnapshotTruncated?<div className="history-reprint-actions"><p className="history-reprint-note">Design original, dados e configuração de impressão preservados neste lote.</p><button className="history-reprint-button" onClick={()=>onReprint?.(selected)} disabled={!onReprint}><Printer size={14}/> Reimprimir lote original</button></div>:<p className="history-reprint-note">{selected.settings?.snapshotTruncated?'Os dados deste lote foram limitados ao salvar; não é possível garantir uma reimpressão idêntica.':selected.settings?.designSnapshotTruncated?'O design ultrapassou o limite de armazenamento do histórico.':'Este lote é anterior ao recurso de cópia do design e não permite reimpressão idêntica.'}</p>}
    </div>}
  </section>
}
function safeFontFamily(value:string){return ['Arial','Georgia','Playfair Display','DM Sans'].includes(value)?value:'Arial'}
function safeCssColor(value:string){
  const color=value.trim()
  if(/^#[0-9a-f]{3,4}(?:[0-9a-f]{3,4})?$/i.test(color))return color
  if(/^(?:rgb|rgba|hsl|hsla)\([0-9.%\s,\/+-deg]+\)$/i.test(color))return color
  if(/^(black|white|red|green|blue|yellow|orange|purple|gray|grey|transparent|navy|teal|maroon|lime|silver|aqua|fuchsia|olive)$/i.test(color))return color
  return '#263b31'
}
function safeImageSource(value:string){const source=value.trim().toLowerCase();return source.startsWith('https://')||source.startsWith('http://')||['data:image/png;base64,','data:image/jpeg;base64,','data:image/jpg;base64,','data:image/gif;base64,','data:image/webp;base64,','data:image/svg+xml;base64,','data:image/svg+xml;charset=utf-8,'].some(prefix=>source.startsWith(prefix))}
function escapeHtml(value: string) { return value.replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[char] || char) }
function escapeAttr(value: string) { return escapeHtml(value).replace(/\`/g, '&#96;') }
