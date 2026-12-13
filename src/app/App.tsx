import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Move, AlignCenter, AlignLeft, AlignRight, Barcode, Copy, FileImage, Image, Layers, Minus, Plus, QrCode, Redo2, RotateCw, Save, Shapes, Trash2, Type, Undo2, Upload, Printer, LogOut, WandSparkles } from 'lucide-react'
import { useAuth } from '../auth/AuthGate'
import { supabase } from '../lib/supabase'
import QRCode from 'qrcode'
import JsBarcode from 'jsbarcode'
import { userStorage } from '../lib/userStorage'
import { validateImportedProject } from '../lib/projectImport'
import OperationsWorkspace from './OperationsWorkspace'
import HomeWorkspace from './HomeWorkspace'
import LibraryWorkspace from './LibraryWorkspace'
import { keyFromLabel, type DynamicField } from '../engines/labelData'

type Kind = 'text' | 'rect' | 'circle' | 'qr' | 'barcode' | 'image'
type Item = { id:string; kind:Kind; x:number; y:number; w:number; h:number; text:string; color:string; fontSize:number; fontFamily:string; bold:boolean; value:string; src?:string; rotation:number; opacity:number; dynamicField?:DynamicField; condition?:{field:string;operator:'equals'|'not-equals'|'not-empty'|'empty';value:string} }
type Tab = 'properties' | 'layers' | 'align'
type PrintSetup = {mode:string;pageW:number;pageH:number;margin:number;gap:number;columns:number;dpi:number;orientation:string}
const makeId = () => Math.random().toString(36).slice(2,9)
const initial: Item[] = []
const templates: {name:string;w:number;h:number;title:string;sub:string;color:string}[] = []
function textItem(text='Seu texto aqui',x=12,y=14):Item{return {id:makeId(),kind:'text',x,y,w:55,h:14,text,color:'#172d27',fontSize:18,fontFamily:'Arial',bold:true,value:'',rotation:0,opacity:100}}
function CodeImage({item}:{item:Item}){return item.src?<img draggable={false} src={item.src} style={{width:'100%',height:'100%',objectFit:'contain',pointerEvents:'none'}}/>:<div className="code-empty">Gerando código…</div>}
function FieldAutomationPanel({item,fields,onTransform,onChange,onLink,onColorChange,onConditionChange}:{item:Item;fields:DynamicField[];onTransform:()=>void;onChange:(field:DynamicField)=>void;onLink:(field:DynamicField)=>void;onColorChange:(color:string)=>void;onConditionChange:(condition:Item['condition'])=>void}){
  const field=item.dynamicField
  if(!field)return <section className="dynamic-field-panel">
    <button className="dynamic-transform-btn" onClick={onTransform}><WandSparkles size={15}/> Transformar em campo dinâmico</button>
    {fields.length>0&&<label>Ou vincular a um campo existente<select defaultValue="" onChange={event=>{const selected=fields.find(candidate=>candidate.key===event.target.value);if(selected)onLink(selected)}}><option value="">Escolher campo...</option>{fields.map(candidate=><option key={candidate.key} value={candidate.key}>{candidate.label} · {'{{'+candidate.key+'}}'}</option>)}</select></label>}
  </section>
  const update=(key:keyof DynamicField,value:any)=>onChange({...field,[key]:value})
  return <section className="dynamic-field-panel">
    <div className="dynamic-field-title"><span><WandSparkles size={15}/></span><div><b>Campo dinâmico</b><small>Este elemento recebe dados na produção.</small></div><button onClick={()=>onChange(undefined as any)} title="Remover vínculo">Remover</button></div>
    {fields.length>1&&<label>Vincular a outro campo<select value={field.key} onChange={e=>{const selected=fields.find(candidate=>candidate.key===e.target.value);if(selected)onLink(selected)}}>{fields.map(candidate=><option key={candidate.key} value={candidate.key}>{candidate.label}</option>)}</select></label>}
    <label>Nome do campo<input value={field.label} onChange={e=>update('label',e.target.value)}/></label>
    <label>Identificador<input value={field.key} onChange={e=>update('key',keyFromLabel(e.target.value))}/></label>
    <label>Tipo de dado<select value={field.type} onChange={e=>update('type',e.target.value)}><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option><option value="select">Lista de opções</option><option value="image">Imagem / URL</option><option value="url">Link / URL</option></select></label>
    <label className="check-row"><input type="checkbox" checked={field.required} onChange={e=>update('required',e.target.checked)}/> Campo obrigatório</label>
    <div className="two-fields"><label>Valor padrão<input value={field.defaultValue||''} onChange={e=>update('defaultValue',e.target.value)} placeholder="Opcional"/></label><label>Máx. caracteres<input type="number" min="1" max="5000" value={field.maxLength||''} onChange={e=>update('maxLength',e.target.value?Number(e.target.value):undefined)}/></label></div>
    <label>Máscara opcional<input value={field.mask||''} onChange={e=>update('mask',e.target.value)} placeholder="Ex.: 99999-999"/></label>
    {field.type==='select'&&<label>Opções (uma por linha)<textarea rows={3} value={(field.options||[]).join('\n')} onChange={e=>update('options',e.target.value.split('\n').map(v=>v.trim()).filter(Boolean))}/></label>}
    <label>Fórmula (opcional)<input value={field.formula||''} onChange={e=>update('formula',e.target.value)} placeholder="Ex.: {quantidade} * {preco}"/></label>
    <label>Consolidação em grupos<select value={field.aggregation||'first'} onChange={e=>update('aggregation',e.target.value)}><option value="first">Primeiro valor</option><option value="last">Último valor</option><option value="join">Lista de valores</option><option value="sum">Somar valores</option></select></label>
    <label>Cor dinâmica (opcional)<input value={item.color} onChange={e=>onColorChange(e.target.value)} placeholder="#263b31 ou {{cor}}"/></label>
    <div className="dynamic-condition">
      <b>Visibilidade condicional</b>
      <label>Mostrar este elemento quando<select value={item.condition?.operator||'always'} onChange={e=>onConditionChange(e.target.value==='always'?undefined:{field:item.condition?.field||fields.find(f=>f.key!==field.key)?.key||field.key,operator:e.target.value as any,value:item.condition?.value||''})}><option value="always">Sempre</option><option value="equals">Campo for igual a</option><option value="not-equals">Campo for diferente de</option><option value="not-empty">Campo estiver preenchido</option><option value="empty">Campo estiver vazio</option></select></label>
      {item.condition&&<><label>Campo<select value={item.condition.field} onChange={e=>onConditionChange({...item.condition!,field:e.target.value})}>{fields.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}</select></label>{!['empty','not-empty'].includes(item.condition.operator)&&<label>Valor comparado<input value={item.condition.value} onChange={e=>onConditionChange({...item.condition!,value:e.target.value})}/></label>}</>}
    </div>
  </section>
}
export default function App(){
  const { user, signOut, openLogin } = useAuth()
  const storage = userStorage(user?.id ?? 'guest')
  const initialStorage = { get: (key: string) => storage.get(key) ?? (user ? userStorage('guest').get(key) : null) }
  const [size,setSize]=useState(()=>{try{return JSON.parse(initialStorage.get('draft')||'{}').size||{w:80,h:50}}catch{return {w:80,h:50}}})
  const [items,setItems]=useState<Item[]>(()=>{try{return JSON.parse(initialStorage.get('draft')||'{}').items||initial}catch{return initial}})
  const itemsHistoryRef=useRef<{past:Item[][];future:Item[][]}>({past:[],future:[]})
  const previousItemsRef=useRef<Item[]>(items)
  const [,setHistoryRevision]=useState(0)
  const [selected,setSelected]=useState<string|null>(null)
  const [tab,setTab]=useState<Tab>('properties')
  const [tool,setTool]=useState('operations')
  const [activePage,setActivePage]=useState<'home'|'library'|'editor'|'produce'|'history'>('home')
  const [initialTemplateId,setInitialTemplateId]=useState('')
  const [initialProductionTab,setInitialProductionTab]=useState<'manual'|'import'>('manual')
  const [zoom,setZoom]=useState(100)
  const [modelQuery,setModelQuery]=useState('')
  const [copies,setCopies]=useState(()=>{try{return JSON.parse(initialStorage.get('draft')||'{}').copies||12}catch{return 12}})
  const [editingTextId,setEditingTextId]=useState<string|null>(null)
  const [printSetup,setPrintSetup]=useState<PrintSetup>(()=>{try{return JSON.parse(initialStorage.get('draft')||'{}').printSetup||{mode:'a4',pageW:210,pageH:297,margin:8,gap:3,columns:3,dpi:203,orientation:'portrait'}}catch{return {mode:'a4',pageW:210,pageH:297,margin:8,gap:3,columns:3,dpi:203,orientation:'portrait'}}})
  const [showPrintSetup,setShowPrintSetup]=useState(false)
  const [projectName,setProjectName]=useState(()=>{try{return JSON.parse(initialStorage.get('draft')||'{}').projectName||'Projeto sem título'}catch{return 'Projeto sem título'}})
  const [printerBrand,setPrinterBrand]=useState(()=>initialStorage.get('printer-brand')||'generic')
  const [printerModel,setPrinterModel]=useState(()=>initialStorage.get('printer-model')||'')
  const [savedTemplates,setSavedTemplates]=useState<any[]>(()=>{try{return JSON.parse(initialStorage.get('templates')||'[]')}catch{return []}})
  const [templateFamilyId,setTemplateFamilyId]=useState<string|null>(null)
  const [templateVersion,setTemplateVersion]=useState(0)
  const [savedProjects,setSavedProjects]=useState<any[]>(()=>{try{return JSON.parse(initialStorage.get('projects')||'[]')}catch{return []}})
  const [saveState,setSaveState]=useState('Salvo neste dispositivo')
  const [cloudReady,setCloudReady]=useState(false)
  const [showPrinterSettings,setShowPrinterSettings]=useState(false)
  const [drag,setDrag]=useState<{id:string;mode:'move'|'resize';x:number;y:number;ox:number;oy:number;ow:number;oh:number}|null>(null)
  const canvasRef=useRef<HTMLDivElement>(null)
  const fileRef=useRef<HTMLInputElement>(null)
  const active=items.find(i=>i.id===selected) || null
  const availableFields=items.flatMap(item=>item.dynamicField?[item.dynamicField]:[]).filter((field,index,array)=>array.findIndex(candidate=>candidate.key===field.key)===index)
  useEffect(()=>{
    if(previousItemsRef.current!==items){
      itemsHistoryRef.current.past.push(previousItemsRef.current)
      if(itemsHistoryRef.current.past.length>100)itemsHistoryRef.current.past.shift()
      itemsHistoryRef.current.future=[]
      previousItemsRef.current=items
      setHistoryRevision(value=>value+1)
    }
  },[items])
  function undo(){
    const previous=itemsHistoryRef.current.past.pop()
    if(!previous)return
    itemsHistoryRef.current.future.push(items)
    previousItemsRef.current=previous
    setItems(previous)
    setHistoryRevision(value=>value+1)
  }
  function redo(){
    const next=itemsHistoryRef.current.future.pop()
    if(!next)return
    itemsHistoryRef.current.past.push(items)
    previousItemsRef.current=next
    setItems(next)
    setHistoryRevision(value=>value+1)
  }
  const canUndo=itemsHistoryRef.current.past.length>0
  const canRedo=itemsHistoryRef.current.future.length>0
  useEffect(()=>{
    const handleHistoryShortcut=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null
      if(target&&(['INPUT','TEXTAREA','SELECT'].includes(target.tagName)||target.isContentEditable))return
      if(!(event.ctrlKey||event.metaKey))return
      if(event.key.toLowerCase()==='z'){
        event.preventDefault()
        if(event.shiftKey)redo();else undo()
      }else if(event.key.toLowerCase()==='y'){
        event.preventDefault();redo()
      }
    }
    window.addEventListener('keydown',handleHistoryShortcut)
    return()=>window.removeEventListener('keydown',handleHistoryShortcut)
  },[items])
  useEffect(()=>{const ok=storage.set('draft',JSON.stringify({projectName,size,items,printSetup,copies}));setSaveState(ok?'Salvo automaticamente':'Armazenamento cheio - exporte um backup')},[projectName,size,items,printSetup,copies])
  useEffect(()=>{storage.set('templates',JSON.stringify(savedTemplates))},[savedTemplates])
  useEffect(()=>{storage.set('projects',JSON.stringify(savedProjects))},[savedProjects])
  useEffect(()=>{
    let cancelled=false
    if (!user) { setCloudReady(true); setSaveState('Salvo neste dispositivo'); return () => { cancelled=true } }
    const currentUser = user
    async function loadCloudLibrary(){
      setCloudReady(false)
      const [projectsResult,templatesResult]=await Promise.all([
        supabase.from('label_projects').select('*').eq('user_id',currentUser.id).order('updated_at',{ascending:false}),
        supabase.from('label_templates').select('*').eq('user_id',currentUser.id).order('updated_at',{ascending:false}),
      ])
      if(cancelled)return
      if(projectsResult.error||templatesResult.error){setSaveState('Nuvem indisponível — usando dados locais');setCloudReady(true);return}
      const cloudProjects=(projectsResult.data||[]).map((row:any)=>({id:row.id,name:row.name,...row.document,updatedAt:row.updated_at}))
      const cloudTemplates=(templatesResult.data||[]).map((row:any)=>({id:row.id,name:row.name,...row.document,createdAt:row.created_at}))
      const projectIds=new Set(cloudProjects.map((item:any)=>item.id))
      const localOnlyProjects=savedProjects.filter((item:any)=>!projectIds.has(item.id))
      const projectRows=localOnlyProjects.map((item:any)=>({
        id:/^[0-9a-f-]{36}$/i.test(item.id||'')?item.id:crypto.randomUUID(),
        user_id:currentUser.id,name:item.name,
        document:{size:item.size,items:item.items||[],printSetup:item.printSetup}
      }))
      let migratedProjects:any[]=[]
      if(projectRows.length){
        const {error}=await supabase.from('label_projects').upsert(projectRows)
        if(!error)migratedProjects=projectRows.map((row:any)=>({...row,...row.document,updatedAt:new Date().toISOString()}))
      }
      const templateIds=new Set(cloudTemplates.map((item:any)=>item.id))
      const localOnlyTemplates=savedTemplates.filter((item:any)=>!templateIds.has(item.id)&&Array.isArray(item.items)&&item.size?.w&&item.size?.h)
      const templateRows=localOnlyTemplates.map((item:any)=>({
        id:/^[0-9a-f-]{36}$/i.test(item.id||'')?item.id:crypto.randomUUID(),
        user_id:currentUser.id,name:item.name,width_mm:item.size.w,height_mm:item.size.h,
        document:{size:item.size,items:item.items,printSetup:item.printSetup,templateFamilyId:item.templateFamilyId||item.id,templateVersion:item.templateVersion||1}
      }))
      let migratedTemplates:any[]=[]
      if(templateRows.length){
        const {error}=await supabase.from('label_templates').upsert(templateRows)
        if(!error)migratedTemplates=templateRows.map((row:any)=>({...row,...row.document,createdAt:new Date().toISOString()}))
      }
      if(!cancelled){
        setSavedProjects([...cloudProjects,...migratedProjects,...localOnlyProjects.filter((item:any)=>!migratedProjects.some((saved:any)=>saved.name===item.name))])
        setSavedTemplates([...cloudTemplates,...migratedTemplates,...localOnlyTemplates.filter((item:any)=>!migratedTemplates.some((saved:any)=>saved.name===item.name))])
      }
      if(!cancelled){setCloudReady(true);setSaveState('Biblioteca sincronizada na nuvem')}
    }
    void loadCloudLibrary()
    return ()=>{cancelled=true}
  },[user?.id])
  useEffect(()=>{ if(user){ const guest=userStorage('guest'); const account=userStorage(user.id); for(const key of ['draft','templates','projects','printer-brand','printer-model']){ if(!account.get(key)){ const value=guest.get(key); if(value)account.set(key,value) } } } },[user?.id])
  useEffect(()=>{storage.set('printer-brand',printerBrand);storage.set('printer-model',printerModel)},[printerBrand,printerModel])
  const scale=Math.min(7,Math.max(2.2,600/size.w))*zoom/100
  const filtered=useMemo(()=>savedTemplates.filter(t=>t.items&&t.size&&t.name.toLowerCase().includes(modelQuery.toLowerCase())),[savedTemplates,modelQuery])
  function patch(id:string,changes:Partial<Item>){setItems(v=>v.map(i=>i.id===id?{...i,...changes}:i))}
  function add(item:Item){setItems(v=>[...v,item]);setSelected(item.id);setTab('properties')}
  function addText(){add(textItem())}
  function addShape(kind:'rect'|'circle'){add({...textItem('',18,18),kind,w:24,h:18,text:'',color:'#dce8df'})}
  async function addCode(kind:'qr'|'barcode'){
    const value=kind==='qr'?'https://axiomatex.com':'789123456789'
    let src=''
    try{
      if(kind==='qr') src=await QRCode.toDataURL(value,{width:320,margin:1})
      else {const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');JsBarcode(svg,value,{format:'CODE128',width:2,height:90,displayValue:true});src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)}
    }catch{}
    add({...textItem('',12,22),kind,w:kind==='qr'?24:42,h:kind==='qr'?24:18,value,src,color:'#111111'})
  }
  function useTemplate(t:typeof templates[number]){
    setSize({w:t.w,h:t.h});setItems([])
    const title=textItem(t.title,8,8);title.w=t.w-16;title.h=16;title.fontSize=Math.max(13,Math.min(25,t.w*.34));title.color=t.color
    const sub=textItem(t.sub,8,t.h-17);sub.w=t.w-16;sub.h=8;sub.fontSize=7;sub.color=t.color
    setItems([title,sub]);setSelected(title.id);setTool('elements');setActivePage('editor')
  }
  function startDrag(e:React.PointerEvent,id:string,mode:'move'|'resize'='move'){
    e.stopPropagation();e.preventDefault();const item=items.find(i=>i.id===id);if(!item)return
    setSelected(id);setDrag({id,mode,x:e.clientX,y:e.clientY,ox:item.x,oy:item.y,ow:item.w,oh:item.h})
  }
  function moveDrag(e:React.PointerEvent){
    if(!drag)return
    const factor=scale
    const dx=(e.clientX-drag.x)/factor,dy=(e.clientY-drag.y)/factor
    if(drag.mode==='move')patch(drag.id,{x:Math.max(0,drag.ox+dx),y:Math.max(0,drag.oy+dy)})
    else patch(drag.id,{w:Math.max(4,drag.ow+dx),h:Math.max(4,drag.oh+dy)})
  }
  function endDrag(){setDrag(null)}
  function transformActiveToField(){
    if(!active)return
    const suggested=active.kind==='text'?active.text:active.kind==='qr'?'Conteúdo do QR Code':active.kind==='barcode'?'Código de barras':active.kind==='image'?'Imagem dinâmica':'Cor dinâmica'
    const label=prompt('Nome do campo dinâmico:',suggested)
    if(!label?.trim())return
    const key=keyFromLabel(prompt('Identificador do campo:',keyFromLabel(label))||label)
    const field:DynamicField={key,label:label.trim(),type:active.kind==='image'?'image':'text',required:false,aggregation:'first'}
    const token='{{'+key+'}}'
    patch(active.id,{dynamicField:field,text:active.kind==='text'?token:active.text,value:['qr','barcode','image'].includes(active.kind)?token:active.value,color:['rect','circle'].includes(active.kind)?token:active.color})
    setSaveState('Campo dinâmico criado: '+key)
  }
  function linkDynamicField(itemId:string,field:DynamicField){
    setItems(current=>current.map(item=>{
      if(item.id!==itemId)return item
      const previousKey=item.dynamicField?.key
      const token='{{'+field.key+'}}'
      const replace=(value:string)=>previousKey?value.split('{{'+previousKey+'}}').join(token):value
      return {...item,dynamicField:{...field},text:item.kind==='text'?token:replace(item.text),value:['qr','barcode','image'].includes(item.kind)?token:replace(item.value),color:['rect','circle'].includes(item.kind)?token:replace(item.color)}
    }))
  }
  function updateDynamicField(itemId:string,field?:DynamicField){
    setItems(current=>{
      const previousKey=current.find(item=>item.id===itemId)?.dynamicField?.key
      return current.map(item=>{
        if(item.id===itemId){
          if(!field){
            const previous=item.dynamicField
            if(!previous)return item
            const restore=(value:string)=>value.split('{{'+previous.key+'}}').join(previous.label)
            return {...item,dynamicField:undefined,text:restore(item.text),value:restore(item.value),color:item.color.includes('{{'+previous.key+'}}')?'#dce8df':item.color}
          }
          const replaceToken=(value:string)=>previousKey&&previousKey!==field.key?value.split('{{'+previousKey+'}}').join('{{'+field.key+'}}'):value
          return {...item,dynamicField:field,text:replaceToken(item.text),value:replaceToken(item.value),color:replaceToken(item.color)}
        }
        if(previousKey&&field){
          const condition=item.condition?.field===previousKey?{...item.condition,field:field.key}:item.condition
          const replaceToken=(value:string)=>value.split('{{'+previousKey+'}}').join('{{'+field.key+'}}')
          const replaceFormula=(value?:string)=>value?.split('{'+previousKey+'}').join('{'+field.key+'}')
          const dynamicField=item.dynamicField?.key===previousKey
            ? {...field}
            : item.dynamicField?{...item.dynamicField,formula:replaceFormula(item.dynamicField.formula)}:undefined
          return {...item,condition,text:replaceToken(item.text),value:replaceToken(item.value),color:replaceToken(item.color),dynamicField}
        }
        return item
      })
    })
  }
  function deleteSelected(){if(selected){setItems(v=>v.filter(i=>i.id!==selected));setSelected(null)}}
  function duplicate(){if(active)add({...active,id:makeId(),x:active.x+4,y:active.y+4})}
  function importImage(e:React.ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>add({...textItem('',10,10),kind:'image',w:28,h:28,src:String(reader.result)});reader.readAsDataURL(f);e.target.value=''}
  function exportProject(){const data={format:'etiquetaja',version:1,name:projectName,size,items,printSetup};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(projectName.trim().replace(/[^a-z0-9-_]+/gi,'-')||'etiqueta')+'.etiquetaja.json';a.click();URL.revokeObjectURL(url);setSaveState('Backup exportado')}
  async function saveProject(){
    if (!user) { openLogin(); return }
    const existing=savedProjects.find(p=>p.name===projectName)
    const id=existing?.id&&/^[0-9a-f-]{36}$/i.test(existing.id)?existing.id:crypto.randomUUID()
    const row={id,user_id:user.id,name:projectName,document:{size,items,printSetup}}
    const {error}=await supabase.from('label_projects').upsert(row,{onConflict:'id'})
    if(error){setSaveState('Falha ao salvar na nuvem: '+error.message);return}
    const entry={id,name:projectName,size,items,printSetup,updatedAt:new Date().toISOString()}
    setSavedProjects(v=>[entry,...v.filter(p=>p.name!==projectName)].slice(0,100))
    setSaveState('Projeto salvo e sincronizado na nuvem')
  }
  function loadSavedProject(project:any){setProjectName(project.name||'Projeto sem título');setSize(project.size||{w:80,h:50});setItems(JSON.parse(JSON.stringify(project.items||[])));if(project.printSetup)setPrintSetup(project.printSetup);setSelected(null);setTool('elements');setActivePage('editor')}
  async function saveAsTemplate(){
    if(!items.length){alert('Adicione elementos antes de salvar um modelo.');return}
    const name=prompt('Nome do modelo:',projectName)
    if(!name||!name.trim())return
    const id=crypto.randomUUID()
    const familyId=templateFamilyId || crypto.randomUUID()
    const latestVersion=Math.max(0,...savedTemplates.filter(t=>t.templateFamilyId===familyId).map(t=>Number(t.templateVersion)||1))
    const version=Math.max(templateVersion,latestVersion)+1
    const t={id,name:name.trim(),size,items:JSON.parse(JSON.stringify(items)),printSetup,templateFamilyId:familyId,templateVersion:version,createdAt:new Date().toISOString()}
    if(user){ const row={id,user_id:user.id,name:t.name,width_mm:size.w,height_mm:size.h,document:{size,items:t.items,printSetup,templateFamilyId:familyId,templateVersion:version}}; const {error}=await supabase.from('label_templates').insert(row); if(error){alert('Não foi possível salvar na nuvem: '+error.message);return} }
    setSavedTemplates(v=>[t,...v]);setTemplateFamilyId(familyId);setTemplateVersion(version)
    setSaveState(user ? 'Modelo salvo na nuvem · versão '+version : 'Modelo salvo neste dispositivo · versão '+version)
  }
  async function duplicateSavedTemplate(template:any){
    const id=crypto.randomUUID(),familyId=crypto.randomUUID(),name=template.name+' (cópia)'
    const document={size:template.size,items:JSON.parse(JSON.stringify(template.items||[])),printSetup:template.printSetup,templateFamilyId:familyId,templateVersion:1}
    if(user){const row={id,user_id:user.id,name,width_mm:template.size.w,height_mm:template.size.h,document};const {error}=await supabase.from('label_templates').insert(row);if(error){setSaveState('Não foi possível duplicar o modelo: '+error.message);return}}
    setSavedTemplates(current=>[{id,name,...document,createdAt:new Date().toISOString()},...current])
    setSaveState(user?'Modelo duplicado na biblioteca da conta':'Cópia salva neste dispositivo')
  }
  async function removeSavedTemplate(id:string){
    if(user){const {error}=await supabase.from('label_templates').delete().eq('id',id).eq('user_id',user.id);if(error){alert('Não foi possível excluir o modelo: '+error.message);return}}
    setSavedTemplates(v=>v.filter(x=>x.id!==id))
  }  function useSavedTemplate(t:any){setProjectName(t.name);setSize(t.size);setItems(JSON.parse(JSON.stringify(t.items||[])));if(t.printSetup)setPrintSetup(t.printSetup);setTemplateFamilyId(t.templateFamilyId||t.id);setTemplateVersion(t.templateVersion||1);setSelected(null);setTool('elements');setActivePage('editor')}
  function importProject(e:React.ChangeEvent<HTMLInputElement>){const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){alert('O arquivo excede o limite de 5 MB.');e.target.value='';return}const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result));if(!validateImportedProject(data))throw new Error('invalid');setProjectName(data.name||file.name);setSize(data.size);setItems(data.items);if(data.printSetup)setPrintSetup(data.printSetup);setSelected(null);alert('Projeto importado com sucesso.')}catch{alert('Arquivo inválido ou incompatível. Importe um backup JSON válido do EtiquetaJá.')}};reader.readAsText(file);e.target.value=''}
  function applyPrinter(brand:string){setPrinterBrand(brand);const presets:any={generic:{dpi:203,mode:'a4',pageW:210,pageH:297,margin:8,gap:3},zebra:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2},elgin:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2},argox:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2},tsc:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2},brother:{dpi:300,mode:'roll',pageW:62,pageH:100,margin:2,gap:2},epson:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2},honeywell:{dpi:203,mode:'roll',pageW:100,pageH:150,margin:0,gap:2}};setPrintSetup((s:any)=>({...s,...(presets[brand]||presets.generic)}));setPrinterModel('')}
  function savePrintAsPdf(){window.print()}
  return <div className="studio">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">EJ</span><span><b>EtiquetaJá</b><small>by Axiomatex</small></span></div>
      <nav className="ej-main-nav"><button className={activePage==='home'?'nav-active':''} onClick={()=>setActivePage('home')}>Início</button><button className={activePage==='library'?'nav-active':''} onClick={()=>setActivePage('library')}>Modelos e projetos</button><button className={activePage==='editor'?'nav-active':''} onClick={()=>{setActivePage('editor');setTool('elements')}}>Editor</button><button className={activePage==='produce'?'nav-active':''} onClick={()=>setActivePage('produce')}>Produzir</button><button className={activePage==='history'?'nav-active':''} onClick={()=>setActivePage('history')}>Histórico</button></nav>
      <span className="topbar-free-pill"><i/> 100% gratuito</span>
      <div className="top-actions"><button className="save-btn" onClick={()=>user ? void saveProject() : openLogin()} disabled={user ? !cloudReady : false}><Save size={16}/> Salvar projeto</button><button className="save-btn" onClick={exportProject}><Save size={15}/> Backup JSON</button><button className="save-btn" onClick={()=>document.getElementById('project-import')?.click()}><Upload size={15}/> Importar</button><button className="export-btn" onClick={savePrintAsPdf}>Imprimir / PDF</button>{user ? <div className="account-chip" title={user.email||'Conta conectada'}><span>{(user.email||'U').slice(0,1).toUpperCase()}</span><small>{user.email}</small><button onClick={()=>void signOut()} title="Sair da conta" aria-label="Sair da conta"><LogOut size={15}/></button></div> : <button className="save-btn guest-save-cta" onClick={openLogin}>Entrar para salvar</button>}</div>
    </header>
    {activePage==='home' ? <HomeWorkspace templates={savedTemplates} projects={savedProjects} onCreate={(w,h)=>{setSize({w,h});setItems([]);setSelected(null);setProjectName('Nova etiqueta');setTemplateFamilyId(null);setTemplateVersion(0);setTool('elements');setActivePage('editor')}} onEditor={()=>{setTool('elements');setActivePage('editor')}} onLibrary={()=>setActivePage('library')} onProduce={()=>setActivePage('produce')} onTemplate={(t:any)=>{useSavedTemplate(t);setActivePage('produce')}} onProject={(project:any)=>loadSavedProject(project)} onImport={()=>{setInitialProductionTab('import');setActivePage('produce')}}/> : activePage==='library' ? <LibraryWorkspace templates={savedTemplates} projects={savedProjects} onEdit={(t:any)=>useSavedTemplate(t)} onUse={(t:any)=>{setInitialTemplateId(t.id);setActivePage('produce')}} onDuplicate={(t:any)=>void duplicateSavedTemplate(t)} onDelete={(id:string)=>void removeSavedTemplate(id)} onCreate={()=>{setSize({w:80,h:50});setItems([]);setSelected(null);setProjectName('Novo modelo');setTemplateFamilyId(null);setTemplateVersion(0);setTool('elements');setActivePage('editor')}} onOpenProject={(project:any)=>loadSavedProject(project)}/> : activePage==='produce' || activePage==='history' ? <main className="ops-main"><OperationsWorkspace savedTemplates={savedTemplates} userId={user?.id ?? null} initialTemplateId={initialTemplateId} initialTab={initialProductionTab} historyOnly={activePage==='history'} onEditTemplate={(t:any)=>{if(t.id)useSavedTemplate(t);else{setProjectName(t.name);setSize(t.size);setItems([]);setTemplateFamilyId(null);setTemplateVersion(0);setTool('elements');setActivePage('editor')}}}/></main> : <main className="studio-main">
      <aside className="tool-rail">
        {[['elements',Move,'Mover'],['text',Type,'Texto'],['images',Image,'Imagem'],['shapes',Shapes,'Forma'],['qr',QrCode,'QR'],['barcode',Barcode,'Barras'],['field',WandSparkles,'Campo'],['models',Layers,'Modelos']].map(([id,Icon,label]:any)=><button key={id} className={tool===id?'rail-active':''} onClick={()=>{setTool(id);if(id==='text')addText();if(id==='qr')void addCode('qr');if(id==='barcode')void addCode('barcode');if(id==='shapes')addShape('rect');if(id==='images')fileRef.current?.click();if(id==='field'&&active)transformActiveToField()}}><Icon size={20}/><span>{label}</span></button>)}
        <small>ETIQUETAJÁ · STUDIO</small>
      </aside>
      <aside className="asset-panel">
        <div className="asset-heading"><div><span>ESTÚDIO</span><h2>{tool==='models'?'Modelos':tool==='codes'?'Códigos':tool==='shapes'?'Formas':'Elementos'}</h2></div><ChevronDown size={17}/></div>
        {tool==='models'?<><button className="outline-action" onClick={saveAsTemplate}><Save size={14}/> {templateFamilyId?'Salvar nova versão do modelo':'Salvar etiqueta atual como modelo'}</button>{filtered.length>0&&<><h3 className="saved-heading">Meus modelos salvos</h3><div className="template-list">{filtered.map(t=><div className="saved-template" key={t.id}><button onClick={()=>useSavedTemplate(t)}><div className="template-thumb"><b>{t.name}</b><small>{t.size.w} × {t.size.h} mm</small></div><span>{t.name} {t.templateVersion?`· v${t.templateVersion}`:''}</span></button><button className="duplicate-saved" title="Duplicar modelo" onClick={e=>{e.stopPropagation();void duplicateSavedTemplate(t)}}><Copy size={13}/></button><button className="remove-saved" onClick={e=>{e.stopPropagation();void removeSavedTemplate(t.id)}} aria-label="Excluir modelo">×</button></div>)}</div></>}<input className="search" placeholder="Buscar meus modelos..." value={modelQuery} onChange={e=>setModelQuery(e.target.value)}/>{filtered.length===0&&<div className="library-empty-note"><b>{modelQuery?'Nenhum modelo encontrado':'Sua biblioteca está vazia'}</b><span>{modelQuery?'Tente outro termo de busca.':'Crie uma etiqueta no Editor e salve como modelo para reutilizá-la nas produções.'}</span><button onClick={()=>{setItems([]);setSelected(null);setTemplateFamilyId(null);setTemplateVersion(0);setProjectName('Novo modelo');setTool('elements');setActivePage('editor')}}>Criar modelo do zero <Plus size={14}/></button></div>}</>:<>
          <p className="asset-help">{tool==='elements'?'Adicione elementos à sua etiqueta em branco.':tool==='codes'?'Gere códigos que podem ser lidos por qualquer leitor.':'Escolha uma ferramenta para começar a criar.'}</p>
          <div className="asset-grid">
            <button onClick={addText}><Type/><b>Texto</b><small>Inserir texto</small></button>
            <button onClick={()=>addShape('rect')}><Shapes/><b>Retângulo</b><small>Forma básica</small></button>
            <button onClick={()=>addShape('circle')}><span className="circle-icon"/><b>Círculo</b><small>Forma básica</small></button>
            <button onClick={()=>addCode('qr')}><QrCode/><b>QR Code</b><small>Link ou conteúdo</small></button>
            <button onClick={()=>addCode('barcode')}><Barcode/><b>Código de barras</b><small>CODE 128</small></button>
            <button onClick={()=>fileRef.current?.click()}><FileImage/><b>Imagem</b><small>PNG, JPG, SVG</small></button>
          </div>
          <button className="outline-action" onClick={()=>{setItems([]);setSelected(null);setTemplateFamilyId(null);setTemplateVersion(0);setProjectName('Novo modelo')}}><Plus size={15}/> Começar com etiqueta vazia</button>
          <div className="panel-separator"/>
          <div className="asset-heading compact"><h3>Modelos rápidos</h3><button onClick={()=>setTool('models')}>Ver todos</button></div>
          <div className="mini-templates">{templates.slice(0,3).map(t=><button key={t.name} onClick={()=>useTemplate(t)}><span style={{background:t.color}}/>{t.name}</button>)}</div>
        </>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={importImage}/><input id="project-import" type="file" accept=".json,.etiquetaja.json,application/json" hidden onChange={importProject}/>
      </aside>
      <section className="workspace">
        <div className="toolbar">
          <div className="tool-group"><button title="Desfazer (Ctrl+Z)" onClick={undo} disabled={!canUndo}><Undo2/></button><button title="Refazer (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}><Redo2/></button></div><i/>
          <div className="tool-group"><button onClick={()=>setZoom(z=>Math.max(40,z-10))}><Minus/></button><span>{zoom}%</span><button onClick={()=>setZoom(z=>Math.min(180,z+10))}><Plus/></button></div><i/>
          <div className="tool-group"><button onClick={duplicate} title="Duplicar"><Copy/></button><button onClick={deleteSelected} title="Excluir"><Trash2/></button><button onClick={()=>active&&patch(active.id,{rotation:(active.rotation+90)%360})} title="Girar"><RotateCw/></button></div>
          <div className="toolbar-spacer"/><span className="doc-name">{projectName}</span>
        </div>
        <div className="ruler-top"><span>0</span><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span><span>60</span><span>70</span><span>80 mm</span></div>
        <div className="canvas-scroll"><div className="canvas-wrap" ref={canvasRef} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerLeave={endDrag}>
          <div className="ruler-left">0<br/><br/>10<br/><br/>20<br/><br/>30<br/><br/>40<br/><br/>50</div>
          <div className="label-canvas" style={{width:size.w*scale,height:size.h*scale}} onPointerDown={()=>setSelected(null)}>
            {items.length===0&&<div className="empty-canvas-hint"><Plus size={22}/><b>Sua etiqueta começa aqui</b><span>Adicione texto, imagens, formas ou códigos pelo painel à esquerda.</span></div>}
            {items.map(item=><div key={item.id} onPointerDown={e=>startDrag(e,item.id)} onClick={e=>{e.stopPropagation();setSelected(item.id);if(item.kind==='text')setEditingTextId(item.id)}} className={'canvas-item '+(selected===item.id?'item-selected':'')} style={{left:item.x*scale,top:item.y*scale,width:item.w*scale,height:item.h*scale,transform:'rotate('+item.rotation+'deg)',opacity:item.opacity/100,color:item.color,fontSize:item.fontSize*scale/3.78,fontFamily:item.fontFamily,fontWeight:item.bold?700:400,background:item.kind==='rect'||item.kind==='circle'?item.color:'transparent',borderRadius:item.kind==='circle'?'50%':0}}>{item.kind==='text'?(editingTextId===item.id?<textarea autoFocus className="canvas-inline-editor" value={item.text} onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onChange={e=>patch(item.id,{text:e.target.value})} onBlur={()=>setEditingTextId(null)}/>:item.text):item.kind==='qr'||item.kind==='barcode'||item.kind==='image'?<CodeImage item={item}/>:null}{selected===item.id&&<button className="resize-handle" onPointerDown={e=>startDrag(e,item.id,'resize')}/>}</div>)}
          </div>
        </div></div>
        <style>{`@media print{@page{size:${printSetup.pageW}mm ${printSetup.pageH}mm; margin:${printSetup.margin}mm}}`}</style><div className="print-sheet" style={{gridTemplateColumns:`repeat(${printSetup.mode==='roll'?1:Math.max(1,Math.floor((printSetup.pageW-2*printSetup.margin+printSetup.gap)/(size.w+printSetup.gap)))}, ${size.w}mm)`,gap:`${printSetup.gap}mm`,padding:`${printSetup.margin}mm`}}>{Array.from({length:Math.min(copies,5000)},(_,n)=><div className="print-label" key={n} style={{width:`${size.w}mm`,height:`${size.h}mm`}}>{items.map(item=><div key={item.id} style={{position:'absolute',left:`${item.x}mm`,top:`${item.y}mm`,width:`${item.w}mm`,height:`${item.h}mm`,transform:`rotate(${item.rotation}deg)`,color:item.color,fontSize:`${item.fontSize/3.78}mm`,fontFamily:item.fontFamily,fontWeight:item.bold?700:400,background:item.kind==='rect'||item.kind==='circle'?item.color:'transparent',borderRadius:item.kind==='circle'?'50%':0,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{item.kind==='text'?item.text:(item.kind==='qr'||item.kind==='barcode'||item.kind==='image')&&item.src?<img src={item.src} style={{width:'100%',height:'100%',objectFit:'contain'}}/>:null}</div>)}</div>)}</div><div className="workspace-footer"><span><span className="status-dot"/> {saveState}</span><span>{items.length} elementos</span><span>{size.w} × {size.h} mm</span><span>Canvas de edição</span></div>
        <div className="filmstrip"><button className="film-arrow">‹</button><div className="film-card film-active"><div className="film-blank">＋</div><small>Etiqueta atual</small></div>{templates.map(t=><button className="film-card" key={t.name} onClick={()=>useTemplate(t)}><div className="film-thumb" style={{color:t.color}}>{t.title}</div><small>{t.name}</small></button>)}<button className="film-arrow">›</button></div>
      </section>
      <aside className="properties-panel">
        <div className="property-tabs"><button className={tab==='properties'?'selected-tab':''} onClick={()=>setTab('properties')}>Propriedades</button><button className={tab==='layers'?'selected-tab':''} onClick={()=>setTab('layers')}>Camadas</button><button className={tab==='align'?'selected-tab':''} onClick={()=>setTab('align')}>Alinhar</button></div>
        {tab==='properties'?<div className="property-content">{active?<><h3>{active.kind==='text'?'Texto':active.kind==='qr'?'QR Code':active.kind==='barcode'?'Código de barras':active.kind==='image'?'Imagem':'Forma'}</h3>{active.kind==='text'&&<><label>Conteúdo<textarea value={active.text} onChange={e=>patch(active.id,{text:e.target.value})}/></label><label>Fonte<select value={active.fontFamily} onChange={e=>patch(active.id,{fontFamily:e.target.value})}><option>Arial</option><option>Georgia</option><option>Playfair Display</option><option>DM Sans</option></select></label><div className="two-fields"><label>Tamanho<input type="number" value={active.fontSize} onChange={e=>patch(active.id,{fontSize:+e.target.value})}/></label><label>Cor<input type="text" value={active.color} placeholder="#263b31 ou {{cor}}" onChange={e=>patch(active.id,{color:e.target.value})}/></label></div><label className="check-row"><input type="checkbox" checked={active.bold} onChange={e=>patch(active.id,{bold:e.target.checked})}/> Negrito</label></>}{active.kind==='qr'||active.kind==='barcode'?<label>Conteúdo do código<textarea value={active.value} onChange={async e=>{const value=e.target.value;let src='';try{if(active.kind==='qr')src=await QRCode.toDataURL(value||' ',{width:320,margin:1});else{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');JsBarcode(svg,value||'12345678',{format:'CODE128',width:2,height:90,displayValue:true});src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)}}catch{}patch(active.id,{value,src})}}/></label>:null}<FieldAutomationPanel item={active} fields={availableFields} onTransform={transformActiveToField} onChange={field=>updateDynamicField(active.id,field)} onLink={field=>linkDynamicField(active.id,field)} onColorChange={color=>patch(active.id,{color})} onConditionChange={condition=>patch(active.id,{condition})}/><div className="two-fields"><label>X (mm)<input type="number" value={active.x.toFixed(1)} onChange={e=>patch(active.id,{x:+e.target.value})}/></label><label>Y (mm)<input type="number" value={active.y.toFixed(1)} onChange={e=>patch(active.id,{y:+e.target.value})}/></label><label>Largura<input type="number" value={active.w.toFixed(1)} onChange={e=>patch(active.id,{w:+e.target.value})}/></label><label>Altura<input type="number" value={active.h.toFixed(1)} onChange={e=>patch(active.id,{h:+e.target.value})}/></label><label>Rotação (°)<input type="number" value={active.rotation} onChange={e=>patch(active.id,{rotation:+e.target.value})}/></label><label>Opacidade (%)<input type="number" min="0" max="100" value={active.opacity} onChange={e=>patch(active.id,{opacity:Math.min(100,Math.max(0,+e.target.value))})}/></label>{(active.kind==='rect'||active.kind==='circle')&&<label>Cor / valor dinâmico<input type="text" value={active.color} onChange={e=>patch(active.id,{color:e.target.value})} placeholder="#263b31 ou {{cor}}"/></label>}</div><button className="delete-action" onClick={deleteSelected}><Trash2 size={15}/> Excluir elemento</button></>:<><h3>Documento</h3><label>Nome do projeto<input value={projectName} onChange={e=>setProjectName(e.target.value)}/></label><div className="two-fields"><label>Largura (mm)<input type="number" value={size.w} onChange={e=>setSize((s:{w:number;h:number})=>({...s,w:Math.max(10,+e.target.value)}))}/></label><label>Altura (mm)<input type="number" value={size.h} onChange={e=>setSize((s:{w:number;h:number})=>({...s,h:Math.max(10,+e.target.value)}))}/></label></div><p className="property-note">Etiqueta em branco. Selecione um elemento ou adicione ferramentas para começar.</p></>}</div>:tab==='layers'?<div className="property-content"><h3>Camadas ({items.length})</h3>{items.map(i=><button className={'layer-row '+(selected===i.id?'layer-current':'')} key={i.id} onClick={()=>setSelected(i.id)}><span>{i.kind==='text'?<Type/>:i.kind==='qr'?<QrCode/>:i.kind==='barcode'?<Barcode/>:i.kind==='image'?<Image/>:<Shapes/>}</span>{i.kind==='text'?i.text||'Texto':i.kind==='qr'?'QR Code':i.kind==='barcode'?'Código de barras':i.kind==='image'?'Imagem':'Forma'}<button onClick={e=>{e.stopPropagation();setItems(v=>v.filter(x=>x.id!==i.id));if(selected===i.id)setSelected(null)}}><Trash2 size={14}/></button></button>)}</div>:<div className="property-content"><h3>Alinhar elemento</h3>{active?<div className="align-actions"><button onClick={()=>patch(active.id,{x:0})}><AlignLeft/> Esquerda</button><button onClick={()=>patch(active.id,{x:(size.w-active.w)/2})}><AlignCenter/> Centro</button><button onClick={()=>patch(active.id,{x:size.w-active.w})}><AlignRight/> Direita</button></div>:<p className="property-note">Selecione um elemento para alinhar.</p>}</div>}
        <div className="print-widget"><div className="print-title"><span className="print-icon"><Printer size={17}/></span><div><b>Pronto para imprimir?</b><small>Escolha onde deseja imprimir sua etiqueta.</small></div></div><label className="printer-select-label">Minha impressora<select value={printerBrand} onChange={e=>applyPrinter(e.target.value)}><option value="generic">Impressora comum / não sei</option><option value="zebra">Zebra</option><option value="elgin">Elgin</option><option value="argox">Argox</option><option value="tsc">TSC</option><option value="brother">Brother</option><option value="epson">Epson</option><option value="honeywell">Honeywell</option><option value="other">Outra marca</option></select></label><label className="printer-select-label">Modelo (opcional)<input value={printerModel} onChange={e=>setPrinterModel(e.target.value)} placeholder="Ex.: ZD220, L42, QL-800"/></label><button className="printer-profile-link" onClick={()=>setShowPrinterSettings((v:boolean)=>!v)}>{showPrinterSettings?'Ocultar perfil':'Como isso adapta a impressão?'}</button>{showPrinterSettings&&<p className="printer-note">O fabricante aplica um perfil inicial de papel e resolução. O modelo informado fica salvo como referência; recursos específicos e linguagem de impressão dependem do driver e da compatibilidade real do equipamento.</p>}<button className="choose-printer-btn" onClick={()=>window.print()}><Printer size={17}/> Escolher impressora</button><div className="print-quantity"><label>Quantidade de etiquetas</label><div><button onClick={()=>setCopies((v:number)=>Math.max(1,v-1))} aria-label="Diminuir quantidade">−</button><input aria-label="Quantidade de etiquetas" type="number" min="1" max="5000" value={copies} onChange={e=>setCopies(Math.max(1,+e.target.value))}/><button onClick={()=>setCopies((v:number)=>Math.min(5000,v+1))} aria-label="Aumentar quantidade">＋</button></div></div><button className="print-setup-toggle" onClick={()=>setShowPrintSetup((v:boolean)=>!v)}>{showPrintSetup?'− Ocultar ajustes avançados':'+ Ajustar tamanho do papel (opcional)'}</button>{showPrintSetup&&<div className="printer-setup"><p className="setup-intro">Se você não souber essas medidas, pode deixar como está e configurar o papel nas preferências da impressora.</p><label>Tipo de papel<select value={printSetup.mode} onChange={e=>setPrintSetup((s:PrintSetup)=>({...s,mode:e.target.value}))}><option value="a4">Folha (A4 / A3 / Carta)</option><option value="roll">Bobina / etiqueta térmica</option><option value="custom">Tamanho personalizado</option></select></label><div className="two-fields"><label>Largura (mm)<input type="number" value={printSetup.pageW} onChange={e=>setPrintSetup((s:PrintSetup)=>({...s,pageW:Math.max(20,+e.target.value)}))}/></label><label>Altura (mm)<input type="number" value={printSetup.pageH} onChange={e=>setPrintSetup((s:PrintSetup)=>({...s,pageH:Math.max(20,+e.target.value)}))}/></label><label>Margem (mm)<input type="number" value={printSetup.margin} onChange={e=>setPrintSetup((s:PrintSetup)=>({...s,margin:Math.max(0,+e.target.value)}))}/></label><label>Espaço entre etiquetas (mm)<input type="number" value={printSetup.gap} onChange={e=>setPrintSetup((s:PrintSetup)=>({...s,gap:Math.max(0,+e.target.value)}))}/></label></div><p className="printer-note">A impressora e suas opções específicas (corte, sensor e qualidade) são escolhidas na próxima janela.</p></div>}</div>
      </aside>
    </main>}
  </div>
}



