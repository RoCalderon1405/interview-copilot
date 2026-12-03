import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  AudioLines, BookOpen, Check, ChevronRight, CircleHelp, File, FileSpreadsheet, FileText,
  GraduationCap, Headphones, LayoutDashboard, LockKeyhole, Plus, Search,
  Send, Settings, Shield, Sparkles, Trash2, UploadCloud, WifiOff, X, Minus, TriangleAlert, CircleX, Clock, CircleCheck, Info,
} from 'lucide-react';
import { api } from './api';
import {LiveWorkspace} from './features/live/LiveWorkspace';
import {DeepgramSettings} from './features/settings/DeepgramSettings';
import {DeepSeekSettings} from './features/settings/DeepSeekSettings';
import {useI18n} from './i18n';
import type { AnswerResponse, DocumentRecord, Feedback, LiveWindowState, PracticeQuestion, SemanticDocument, SemanticStatus, Session, SessionReport, UploadResult } from './types';

type Page = 'overview' | 'knowledge' | 'practice' | 'live' | 'settings';
const NAV: { id: Page; label: string; icon: typeof BookOpen }[] = [
  {id:'overview', label:'Overview', icon: LayoutDashboard},
  {id:'knowledge', label:'Knowledge Base', icon: BookOpen},
  {id:'practice', label:'Practice Interview', icon: GraduationCap},
  {id:'live', label:'Live Interview', icon: Headphones},
  {id:'settings', label:'Settings', icon: Settings},
];
function SourceTag({source}: {source: AnswerResponse['source']}) {
  if (!source) return null;
  return <div className="source-tag"><FileText size={14} /><span>{source.document_name}</span><span className="source-separator">/</span><span>{source.location}</span></div>;
}
function EmptyState({icon: Icon, title, body}: {icon: typeof BookOpen; title: string; body: string}) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={25}/></div><h3>{title}</h3><p>{body}</p></div>;
}
/** Minimal page delta that keeps a focused control clear of sticky topbar/command header. */
export function focusScrollDelta(rect: {top:number;bottom:number}, safeTop:number, viewportHeight:number): number {
  if (rect.top < safeTop) return rect.top - safeTop;
  if (rect.bottom > viewportHeight - 8) return Math.min(rect.bottom - (viewportHeight - 8), Math.max(0, rect.top - safeTop));
  return 0;
}

export default function App() {
  const {language, setLanguage, saved, t} = useI18n();
  const [page, setPage] = useState<Page>('overview');
  const [connected, setConnected] = useState(false);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [nativeWindow, setNativeWindow] = useState<LiveWindowState | null>(null);
  const [windowBusy, setWindowBusy] = useState(false);
  const [onTopState, setOnTopState] = useState<boolean | null>(null);
  const [onTopBusy, setOnTopBusy] = useState(false);
  const onTopRequest = useRef(false);
  const modeRequest = useRef(false);
  const windowRevision = useRef(0);
  const mainArea = useRef<HTMLElement|null>(null);
  const compact = page === 'live' && nativeWindow?.mode === 'compact';
  useEffect(()=>{
    const area=mainArea.current;
    const topbar=area?.querySelector<HTMLElement>('.topbar');
    if(!area || !topbar)return;
    // Wrapped/zoomed controls can exceed 56px; keep the compact command header below them.
    const measure=()=>area.style.setProperty('--topbar-height',`${Math.ceil(topbar.getBoundingClientRect().height)}px`);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(topbar);
    // Browsers do not account for sticky overlays when focus is already partly visible.
    let focusFrame=0;
    const keepFocusVisible=(event:FocusEvent)=>{
      const target=event.target;
      if(!(target instanceof HTMLElement)||!area.contains(target)||target.closest('.topbar,.live-header'))return;
      cancelAnimationFrame(focusFrame);
      // Run after the browser's own minimal focus scroll, then correct sticky overlap.
      focusFrame=requestAnimationFrame(()=>{
        const header=area.querySelector<HTMLElement>('.live-workspace-compact .live-header');
        const stickyHeader=header&&getComputedStyle(header).position==='sticky'?header:null;
        const safeTop=Math.max(topbar.getBoundingClientRect().bottom,stickyHeader?.getBoundingClientRect().bottom??0)+8;
        const delta=focusScrollDelta(target.getBoundingClientRect(),safeTop,window.innerHeight);
        if(delta)window.scrollTo(0,Math.max(0,window.scrollY+delta));
      });
    };
    area.addEventListener('focusin',keepFocusVisible);
    return ()=>{observer.disconnect();cancelAnimationFrame(focusFrame);area.removeEventListener('focusin',keepFocusVisible);area.style.removeProperty('--topbar-height');};
  },[]);
  useEffect(() => window.copilotDesktop?.onDeepgramSettings?.(() => {
    setPage('settings');setError('');setNotice('');
    requestAnimationFrame(() => document.getElementById('deepgram-settings-title')?.focus());
  }), []);
  useEffect(() => {
    const revision = ++windowRevision.current;
    let disposed = false;
    void window.copilotDesktop?.getWindowState().then(state => {
      if (disposed || revision !== windowRevision.current) return;
      if (!['compact','expanded'].includes(state.mode) ||
          typeof window.copilotDesktop?.setLiveMode !== 'function' ||
          typeof window.copilotDesktop?.setLiveOpacity !== 'function') {
        setError('Los controles nativos de Live no están actualizados. Cierra la aplicación (se detendrá la captura) y vuelve a iniciarla; recargar la interfaz no basta.');
        return;
      }
      setNativeWindow(state);
      setOnTopState(state.alwaysOnTop);
      if (state.mode === 'compact') setPage('live');
    }).catch(() => {});
    return () => {disposed = true;};
  }, [page]);
  useEffect(() => {
    document.documentElement.classList.toggle('live-overlay', Boolean(compact));
    return () => document.documentElement.classList.remove('live-overlay');
  }, [compact]);
  const changeWindow = async (field:'mode'|'opacity', value:'compact'|'expanded'|number) => {
    const bridge = window.copilotDesktop;
    if (!bridge || onTopRequest.current || modeRequest.current) return false;
    if (typeof bridge.setLiveMode !== 'function' || typeof bridge.setLiveOpacity !== 'function') {
      setError('Los controles nativos de Live no están actualizados. Cierra la aplicación (se detendrá la captura) y vuelve a iniciarla; recargar la interfaz no basta.');
      return false;
    }
    const revision = ++windowRevision.current;
    if (field === 'mode') {modeRequest.current = true;setWindowBusy(true);}
    try {
      const next = field === 'mode' ? await bridge.setLiveMode(value as 'compact'|'expanded')
        : await bridge.setLiveOpacity(value as number);
      if (!next) throw new Error('invalid window setting');
      if (revision === windowRevision.current) {setNativeWindow(next);setOnTopState(next.alwaysOnTop);setError('');}
      return true;
    } catch {setError('No se pudo cambiar la presentación de Live. Usa el modo opaco o vuelve a expandir.');return false;}
    finally {if (field === 'mode') {modeRequest.current = false;setWindowBusy(false);}}
  };
  const toggleOnTop = async () => {
    const bridge = window.copilotDesktop;
    if (!bridge || !nativeWindow || modeRequest.current || onTopRequest.current) return;
    onTopRequest.current = true;
    setOnTopBusy(true);
    ++windowRevision.current;
    try {
      // Read native state before toggling; never invert a stale renderer snapshot.
      const current = await bridge.getWindowState();
      const alwaysOnTop = await bridge.setAlwaysOnTop(!current.alwaysOnTop);
      if (typeof alwaysOnTop !== 'boolean') throw new Error('invalid window state');
      setNativeWindow(previous => previous ? {...previous,alwaysOnTop} : previous);
      setOnTopState(alwaysOnTop);
      setError(previous => previous === 'No se pudo cambiar la configuración de ventana.' ? '' : previous);
    } catch {setOnTopState(null);setError('No se pudo cambiar la configuración de ventana.');}
    finally {onTopRequest.current = false;setOnTopBusy(false);}
  };
  const refresh = async () => { try { const result = await api.documents(); setDocuments(result.documents); setConnected(true); } catch { setConnected(false); } };
  useEffect(() => { void api.health().then(() => setConnected(true)).catch(() => setConnected(false)); void refresh(); }, []);
  const navigate = (to: Page) => {
    // Leaving Live restores normal geometry before changing pages. Mode switches never navigate.
    if (compact && to !== 'live') {
      void changeWindow('mode','expanded').then(ok => {if (ok) {setPage(to);setError('');setNotice('');}});
    } else {setPage(to); setError(''); setNotice('');}
  };
  const showError = (err: unknown) => setError(err instanceof Error ? err.message : 'Error desconocido');
  const onUpload = async (file: File): Promise<UploadResult | null> => {
    setError(''); setNotice('');
    try {
      const result = await api.upload(file);
      if(result.semantic_indexing_error && result.qa_count !== 0)setError('Documento importado. No se pudo confirmar la programación de la indexación semántica; actualiza el estado antes de reintentar.');
      return result;
    }
    catch(err) { showError(err); return null; }
  };
  return <div className={`app-layout ${page === 'live' ? 'app-layout-live' : ''} ${compact ? 'app-layout-compact' : ''} ${nativeWindow?.customFrame ? 'app-custom-frame' : ''}`}
    style={{'--overlay-opacity':compact ? nativeWindow?.backgroundOpacity ?? 1 : 1} as CSSProperties}>
    <aside className="sidebar">
       <div className="brand"><div className="brand-mark"><AudioLines size={23}/></div><div><b>Interview<span>Copilot</span></b><small>{t('YOUR AI INTERVIEW WORKSPACE')}</small></div></div>
       <div className="workspace-label">{t('WORKSPACE')}</div>
       <nav className="sidebar-nav" aria-label={t('Workspace')}>{NAV.map(item => <button key={item.id} type="button" aria-label={t(item.label)} aria-current={page === item.id ? 'page' : undefined} title={t(item.label)} className={`nav-link ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><item.icon size={18} aria-hidden="true"/><span>{t(item.label)}</span>{page === item.id && <ChevronRight size={16} className="nav-arrow" aria-hidden="true"/>}</button>)}</nav>
       <div className="sidebar-bottom"><div className="privacy-tile"><Shield size={18}/><div><strong>{t('Private by design')}</strong><span>{t('Documents stored locally')}</span></div></div><div className="profile"><div className="avatar">IC</div><div><strong>{t('Personal workspace')}</strong><span>{t('Version 0.1.2 · Local preview')}</span></div></div></div>
    </aside>
    <main className="main-area" ref={mainArea}>
       <div className="topbar"><div className="breadcrumb">{t('WORKSPACE')} <ChevronRight size={13}/> <strong>{t(NAV.find(n=>n.id===page)?.label ?? '')}</strong></div><span className="overlay-brand">Interview Copilot</span><div className="topbar-tools"><label className="ui-language"><span>{t('Idioma de interfaz')}</span><select value={language} onChange={event=>setLanguage(event.target.value === 'en' ? 'en' : 'es')} title={t('El idioma de interfaz no cambia el idioma de transcripción ni de la IA.')}><option value="en">EN — English</option><option value="es">ES — Español</option></select></label><div className={`status ${connected ? 'online':'offline'}`}>{connected ? <Check size={14}/> : <WifiOff size={14}/>} {t(connected ? 'API connected' : 'API offline')}</div>{nativeWindow?.customFrame && <div className="native-window-actions"><button type="button" title={t('Minimizar ventana')} aria-label={t('Minimizar ventana')} onClick={()=>{void window.copilotDesktop?.minimizeWindow().catch(()=>{});}}><Minus size={16}/></button><button type="button" title={t('Cerrar aplicación y detener captura')} aria-label={t('Cerrar aplicación y detener captura')} onClick={()=>{void window.copilotDesktop?.closeWindow().catch(()=>{});}}><X size={16}/></button></div>}</div></div>
       {!saved && <div role="status" aria-atomic="true" className="availability-notice app-notice" data-severity="warning">
         <TriangleAlert aria-hidden="true"/><div><strong>{t('Preferencia sin guardar')}</strong><p>{t('No se pudo guardar el idioma. Se aplicará solo hasta cerrar esta ventana.')}</p></div></div>}
       {error && <div role="alert" aria-atomic="true" className="availability-notice app-notice" data-severity="error">
         <CircleX aria-hidden="true"/><div><strong>{t('Requiere atención')}</strong><p>{t(error)}</p>
           <button type="button" className="btn secondary" onClick={()=>setError('')}>{t('Cerrar')}</button></div></div>}
       {notice && <div role="status" aria-atomic="true" className="availability-notice app-notice" data-severity="success">
         <Check aria-hidden="true"/><div><strong>{t('Operación completada')}</strong><p>{t(notice)}</p>
           <button type="button" className="btn secondary" onClick={()=>setNotice('')}>{t('Cerrar')}</button></div></div>}
      <div className={`content ${page === 'live' ? 'content-live' : ''}`}>
        {page === 'overview' && <Overview docs={documents} navigate={navigate}/>}
        {page === 'knowledge' && <Knowledge docs={documents} onUpload={onUpload} refresh={refresh} showError={showError} onNotice={setNotice}/>}
        {page === 'practice' && <Practice showError={showError}/>}
        {page === 'live' && <LiveWorkspace showError={showError} windowState={nativeWindow} windowBusy={windowBusy || onTopBusy}
          onTopState={onTopState} onTopBusy={onTopBusy}
          onModeChange={mode=>{void changeWindow('mode',mode);}}
          onOpacityChange={opacity=>{void changeWindow('opacity',opacity);}} onTopChange={()=>{void toggleOnTop();}}/>}
        {page === 'settings' && <><SettingsPage /><DeepgramSettings /><DeepSeekSettings /></>}
      </div>
    </main>
  </div>;
}

function Overview({docs,navigate}: {docs: DocumentRecord[]; navigate: (p:Page)=>void}) {
  const {t} = useI18n();
  return <>
     <div className="eyebrow"><span className="eyebrow-dot"/> {t('YOUR PERSONAL AI ASSISTANT')}</div>
     <h1>{t('Get ready for your')} <em>{t('next big opportunity.')}</em></h1>
     <p className="page-description">{t('Your knowledge, your answers, your interview preparation. Everything in one workspace.')}</p>
     <div className="stats"><div className="stat"><div>{t('Knowledge documents')}</div><strong>{docs.length.toString().padStart(2,'0')}</strong><span>{t('Local library')}</span></div><div className="stat"><div>{t('Indexed knowledge entries')}</div><strong>{docs.reduce((acc,d)=>acc+d.entry_count,0)}</strong><span>{t('Ready for retrieval')}</span></div><div className="stat"><div>{t('Available interview modes')}</div><strong>02</strong><span>{t('Practice + Live audio')}</span></div></div>
     <h2 className="section-heading">{t('Your workspace')} <span>{t('Choose where to start')}</span></h2>
    <div className="feature-grid">
       <button className="feature-card" onClick={()=>navigate('practice')}><span className="feature-icon violet"><GraduationCap size={24}/></span><span className="feature-kicker">{t('LEARN & IMPROVE')}</span><strong>{t('Practice Interview')}</strong><span>{t('Practice questions from your own files and compare your answers with trusted references.')}</span><span className="feature-cta">{t('Start practicing')} <ChevronRight size={17}/></span></button>
       <button className="feature-card" onClick={()=>navigate('live')}><span className="feature-icon cyan"><Headphones size={24}/></span><span className="feature-kicker">{t('ON-DEMAND ASSISTANCE')}</span><strong>{t('Live Interview')}</strong><span>{t('Capture Windows system audio with consent, transcribe questions and retrieve documented answers.')}</span><span className="feature-cta">{t('Open live mode')} <ChevronRight size={17}/></span></button>
    </div>
     <div className="onboarding"><div className="onboarding-icon"><UploadCloud size={23}/></div><div><strong>{t('Build your personal knowledge base')}</strong><p>{t('Upload XLSX, DOCX, PDF, TXT or Markdown to retrieve source-backed answers.')}</p></div><button className="btn secondary" onClick={()=>navigate('knowledge')}>{t('Add documents')} <Plus size={16}/></button></div>
  </>;
}

const INDEX_STATES: Record<SemanticDocument['state'], string> = {
  pending:'Indexación pendiente', indexing:'Indexando Q&A', completed:'Indexación completada', failed:'Falló la indexación',
};
const INDEX_ERRORS: Record<NonNullable<SemanticDocument['error']>, string> = {
  model_unavailable:'Modelo o runtime local no disponible. Prepara el modelo con autorización explícita; después, reintenta. No se descargó ningún modelo.',
  indexing_failed:'No se pudo completar la indexación. Los documentos y la búsqueda léxica siguen disponibles; reintenta solo lo pendiente.',
  interrupted:'Indexación interrumpida. Los embeddings guardados se conservan; reintenta para completar lo pendiente.',
};

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function ZeroQaText() {
  const {t} = useI18n();
  return <>
    <strong>{t('No se detectaron pares Q&A')}</strong>
    <p>{t('Los fragmentos de texto solo sirven para consulta manual de extractos; Live no los usará como respuestas automáticas.')}</p>
    <p>{t('Si esperabas pares Q&A, abre la guía de formatos admitidos, corrige el original y vuelve a importarlo.')}</p>
  </>;
}

function FormatsButton({onOpenFormats}: {onOpenFormats:()=>void}) {
  const {t} = useI18n();
  return <button type="button" className="btn secondary zero-qa-formats" onClick={onOpenFormats}>{t('Ver formatos admitidos')}</button>;
}

export function Knowledge({docs,onUpload,refresh,showError,onNotice}: {docs: DocumentRecord[]; onUpload: (file:File)=>Promise<UploadResult|null>; refresh:()=>Promise<void>; showError:(err:unknown)=>void; onNotice:(s:string)=>void}) {
  const {language,t} = useI18n();
  const en = language === 'en';
  const picker = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDetailsElement>(null);
  const uploadInFlight = useRef(false);
  const [busy,setBusy] = useState(false);
  const [lastImport,setLastImport] = useState<UploadResult|null>(null);
  const [copyState,setCopyState] = useState<''|'ok'|'error'>('');
  const [query,setQuery] = useState('');
  const [answer,setAnswer] = useState<AnswerResponse|null>(null);
  const [loading,setLoading] = useState(false);
  const [semantic,setSemantic] = useState<SemanticStatus|null>(null);
  const [semanticError,setSemanticError] = useState('');
  const [checking,setChecking] = useState(true);
  const [revision,setRevision] = useState(0);
  const [indexing,setIndexing] = useState<string|null>(null);
  const alive = useRef(false);
  const indexRequest = useRef<AbortController|null>(null);
  useEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;indexRequest.current?.abort();};
  },[]);
  useEffect(()=>{
    let disposed=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let controller:AbortController;
    setChecking(true);
    const read=async()=>{
      controller=new AbortController();
      try {
        const result=await api.semanticStatus(controller.signal);
        if(disposed)return;
        setSemantic(result);setSemanticError('');
        if(result.worker_active || result.documents.some(doc=>doc.requested))timer=setTimeout(()=>void read(),1000);
      } catch {
        if(!disposed)setSemanticError('No se pudo consultar la indexación. Los documentos y la búsqueda léxica siguen disponibles. Actualiza el estado.');
      } finally {if(!disposed)setChecking(false);}
    };
    void read();
    return ()=>{disposed=true;clearTimeout(timer);controller?.abort();};
  },[docs,revision]);
  const index=async(id:string)=>{
    if(indexRequest.current)return;
    const controller=new AbortController();indexRequest.current=controller;setIndexing(id);
    try {
      await api.indexDocument(id,controller.signal);
      if(alive.current){setSemanticError('');setRevision(value=>value+1);}
    } catch {
      if(alive.current)setSemanticError('No se pudo confirmar la solicitud. Puede seguir en curso. Actualiza el estado antes de reintentar; no se autorizaron descargas.');
    } finally {
      indexRequest.current=null;
      if(alive.current)setIndexing(null);
    }
  };
  const openFormats = () => {
    const details=helpRef.current;
    if(!details)return;
    details.open=true;
    details.querySelector('summary')?.focus();
  };
  const copyExample = async (text:string) => {
    try {
      if(!navigator.clipboard?.writeText)throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setCopyState('ok');
    } catch {
      setCopyState('error');
    }
  };
  const copyExampleButton = (text:string, label:string) => <button type="button" className="btn secondary copy-example"
    aria-label={`${t('Copiar ejemplo')}: ${label}`} onClick={()=>void copyExample(text)}>{t('Copiar ejemplo')}</button>;
  const select = async (file?: File) => {
    if (!file || uploadInFlight.current) return;
    uploadInFlight.current=true;
    setBusy(true);setLastImport(null);
    try {
      const result=await onUpload(file);
      if(result){setLastImport(result);await refresh();}
    }
    finally {uploadInFlight.current=false;setBusy(false);}
  };
  const ask = async () => { if (query.trim().length < 3) return; setLoading(true); try {setAnswer(await api.answer(query.trim()));} catch(err) {showError(err);} finally {setLoading(false);} };
   const remove = async (id: string) => { if (!window.confirm(t('¿Eliminar este documento y su índice?'))) return; try {await api.deleteDocument(id);setLastImport(prev=>prev && prev.id===id ? null : prev);onNotice('Documento eliminado.');await refresh();} catch(err) {showError(err);} };
   const missingEmbeddings = !!semantic && !semanticError && semantic.documents.some(doc=>doc.questions>0 && doc.pending>0);
   return <><div className="page-header"><div><div className="eyebrow">{t('KNOWLEDGE MANAGEMENT')}</div><h1>{t('Knowledge Base')}</h1><p className="page-description">{t('Your source of truth for every interview answer.')}</p></div><button className="btn primary" onClick={()=>picker.current?.click()} disabled={busy}><Plus size={17}/> {t('Add documents')}</button></div>
    <input className="visually-hidden" ref={picker} type="file" tabIndex={-1} accept=".xlsx,.docx,.pdf,.txt,.md" onChange={e=>{void select(e.target.files?.[0]);e.target.value='';}}/>
      <button type="button" className="upload-zone" disabled={busy} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void select(e.dataTransfer.files?.[0]);}} onClick={()=>picker.current?.click()}><span className="upload-icon"><UploadCloud size={27}/></span><strong>{t(busy ? 'Importando documento...' : 'Arrastra un documento o haz clic para elegirlo')}</strong><span>{t('Excel (.xlsx), Word (.docx), PDF, TXT y Markdown · Máximo 20 MB')}</span></button>
      <div className="availability-notice upload-result" data-severity={lastImport?.qa_count===0?'warning':'success'} data-empty={lastImport ? undefined : 'true'}>
        {lastImport && (lastImport.qa_count===0?<TriangleAlert aria-hidden="true"/>:<CircleCheck aria-hidden="true"/>)}
        <div>
          <div role="status" aria-live="polite" aria-atomic="true">
            {lastImport && <>
              <strong>{en?`Imported: ${lastImport.name}`:`Importado: ${lastImport.name}`}</strong>
              <p>{typeof lastImport.qa_count==='number' && typeof lastImport.text_fragment_count==='number'
                ? `${countLabel(lastImport.qa_count,en?'Q&A pair':'par Q&A',en?'Q&A pairs':'pares Q&A')} · ${countLabel(lastImport.text_fragment_count,en?'text fragment':'fragmento de texto',en?'text fragments':'fragmentos de texto')}`
                : `${lastImport.entry_count} ${t('entries')}`}</p>
              {lastImport.qa_count===0 && <ZeroQaText/>}
            </>}
          </div>
          {lastImport?.qa_count===0 && <FormatsButton onOpenFormats={openFormats}/>}
        </div>
      </div>
      <details className="import-help" ref={helpRef}>
        <summary>{t('Formatos y ejemplos admitidos')}</summary>
        <div className="import-help-body">
          <p>{t('Los pares Q&A alimentan las respuestas exactas y la búsqueda semántica. Los fragmentos de texto extraídos solo sirven para consulta manual de extractos; nunca como respuestas automáticas de Live.')}</p>
          <p>{t('El texto no emparejado de TXT/Markdown no se conserva por separado cuando se encuentran bloques Q&A. Las filas estructuradas incompletas se omiten.')}</p>
          <p className="copy-status" role="status" aria-live="polite">{copyState==='ok'?t('Ejemplo copiado.'):copyState==='error'?t('No se pudo copiar. Selecciona el texto del ejemplo y cópialo manualmente.'):''}</p>
          <h3>{t('Excel (.xlsx)')}</h3>
          <p>{t('Usa una fila de encabezado con Pregunta y Respuesta (también Question/Answer o sus plurales). Cada par de columnas coincidentes puede aportar un Q&A completo por fila de datos; las filas no vacías anteriores o las hojas sin encabezado reconocido pueden quedar como fragmentos. Se admiten columnas no adyacentes y etiquetas de idioma; ambas sin etiqueta también se emparejan. Las filas incompletas se omiten.')}</p>
          <table className="import-example-table"><thead><tr><th>Pregunta (ES)</th><th>Respuesta (ES)</th><th>Question (EN)</th><th>Answer (EN)</th></tr></thead><tbody><tr><td>¿Qué es OAuth?</td><td>OAuth es un marco de autorización.</td><td>What is OAuth?</td><td>OAuth is an authorization framework.</td></tr></tbody></table>
          {copyExampleButton('Pregunta (ES)\tRespuesta (ES)\tQuestion (EN)\tAnswer (EN)\n¿Qué es OAuth?\tOAuth es un marco de autorización.\tWhat is OAuth?\tOAuth is an authorization framework.', t('Excel (.xlsx)'))}
          <h3>{t('Word (.docx)')}</h3>
          <p>{t('Tabla con el encabezado en la primera fila y un par por fila en celdas separadas:')}</p>
          <div className="import-example-tables">
            <table className="import-example-table"><thead><tr><th>Pregunta</th><th>Respuesta</th></tr></thead><tbody><tr><td>¿Qué es OAuth?</td><td>OAuth es un marco de autorización.</td></tr></tbody></table>
            <table className="import-example-table"><thead><tr><th>Question</th><th>Answer</th></tr></thead><tbody><tr><td>What is OAuth?</td><td>OAuth is an authorization framework.</td></tr></tbody></table>
          </div>
          {copyExampleButton('Pregunta\tRespuesta\n¿Qué es OAuth?\tOAuth es un marco de autorización.\n\nQuestion\tAnswer\nWhat is OAuth?\tOAuth is an authorization framework.', t('Word (.docx): tabla'))}
          <p>{t('O párrafos de cuerpo adyacentes y separados, cada uno con una etiqueta y texto: Q:, Question: o Pregunta: para la pregunta; A:, Answer: o Respuesta: para la respuesta. Un párrafo vacío, tabla u otro bloque corta el par; solo se usa el párrafo inmediatamente siguiente como respuesta.')}</p>
          <pre tabIndex={0}><code>{`Pregunta: ¿Qué es OAuth?
Respuesta: OAuth es un marco de autorización.

Question: What is OAuth?
Answer: OAuth is an authorization framework.`}</code></pre>
          {copyExampleButton('Pregunta: ¿Qué es OAuth?\nRespuesta: OAuth es un marco de autorización.\n\nQuestion: What is OAuth?\nAnswer: OAuth is an authorization framework.', t('Word (.docx): párrafos'))}
          <h3>{t('Texto y Markdown (.txt, .md)')}</h3>
          <p>{t('Solo se reconocen prefijos planos al inicio de línea con dos puntos: Q:, Pregunta: o Question:, seguidos de A:, Respuesta: o Answer:. Los encabezados o tablas de Markdown no crean pares Q&A. Usa UTF-8.')}</p>
          <pre tabIndex={0}><code>{`Q: What is OAuth?
A: OAuth is an authorization framework.

Pregunta: ¿Qué es OAuth?
Respuesta: OAuth es un marco de autorización.`}</code></pre>
          {copyExampleButton('Q: What is OAuth?\nA: OAuth is an authorization framework.\n\nPregunta: ¿Qué es OAuth?\nRespuesta: OAuth es un marco de autorización.', t('Texto y Markdown (.txt, .md)'))}
          <h3>{t('PDF')}</h3>
          <p>{t('Solo se importa texto extraíble como material de referencia (fragmentos); no hay OCR. Un escaneo compuesto solo por imágenes no produce texto. Los PDF cifrados no son compatibles.')}</p>
          <p>{t('Si un archivo no genera los pares esperados, corrige el original e importa primero una copia corregida. Un archivo idéntico se rechaza por hash. Eliminar el documento antiguo es solo una última opción explícita: borra sus entradas guardadas, su estado de índice y las respuestas de práctica vinculadas. No elimines una base de trabajo para probar una importación. Los documentos nunca se modifican automáticamente.')}</p>
        </div>
      </details>
      <div className="availability-notice" data-severity={semanticError?'warning':'information'} role="status" aria-live="polite" aria-atomic="true">
        {semanticError?<TriangleAlert aria-hidden="true"/>:<Info aria-hidden="true"/>}
        <div><strong>{t(semanticError || !semantic ? 'Indexación automática: sin confirmar' : semantic.automatic_enabled
          ? 'Indexación automática: activada' : 'Indexación automática: desactivada')}</strong>
          <p>{t('Solo se indexan preguntas Q&A sin embeddings. Importar conserva la búsqueda léxica aunque falle el índice semántico.')}</p>
          <p>{t('Las preguntas exactas están disponibles en Live sin embeddings; la indexación solo añade coincidencias semánticas.')}</p>
          <p>{t(semantic?.automatic_enabled && !semanticError
            ? 'Las nuevas importaciones Q&A se programan automáticamente. Los documentos anteriores siguen bajo control manual. Indexar y Reintentar no descargan modelos.'
            : missingEmbeddings
              ? 'La indexación automática no está activada o no está confirmada en este backend. Puedes indexar manualmente; Indexar y Reintentar no descargan modelos.'
              : 'La indexación automática no está activada o no está confirmada en este backend. Indexar y Reintentar no descargan modelos.')}</p>
          {semantic?.deferred_for_live && semantic.documents.some(doc=>doc.requested) && <p>{t('Indexación en espera mientras Live está activo. Se reanudará al terminar la captura.')}</p>}
          {semanticError && <p>{t(semanticError)}</p>}
          <button type="button" className="btn secondary" disabled={checking || indexing!==null}
            onClick={()=>setRevision(value=>value+1)}>{t(checking?'Actualizando estado…':'Actualizar estado')}</button>
        </div>
      </div>
      <div className="panel"><div className="panel-title"><h2>{t('Imported documents')} <span className="counter">{docs.length}</span></h2><span className="hint">{t('Stored locally')}</span></div>{docs.length ? <div className="document-list">{docs.map(doc=>{
        const state=semanticError?undefined:semantic?.documents.find(item=>item.document_id===doc.id);
        const knownQa = typeof doc.qa_count === 'number';
        const zeroQa = knownQa && doc.qa_count === 0;
        const noQa = zeroQa || state?.questions === 0;
        const qaCount = knownQa ? doc.qa_count : state?.questions;
        const fragmentCount = typeof doc.text_fragment_count === 'number' ? doc.text_fragment_count
          : state ? Math.max(0, doc.entry_count - state.questions) : undefined;
        const actionState = state && !noQa && state.pending > 0 ? state : null;
        return <div className="document-row" key={doc.id}><div className="doc-icon">{doc.extension==='.xlsx'?<FileSpreadsheet size={22}/>:<File size={22}/>}</div>
          <div className="doc-details"><strong>{doc.name}</strong><span>{qaCount!==undefined && fragmentCount!==undefined
            ? `${countLabel(qaCount,en?'Q&A pair':'par Q&A',en?'Q&A pairs':'pares Q&A')} · ${countLabel(fragmentCount,en?'text fragment':'fragmento de texto',en?'text fragments':'fragmentos de texto')} · ${doc.extension.toUpperCase().slice(1)}`
            : `${doc.entry_count} ${t('entries')} · ${doc.extension.toUpperCase().slice(1)}`}</span>
            {noQa && <div className="reference-warning"><ZeroQaText/><FormatsButton onOpenFormats={openFormats}/></div>}
            {!noQa && <div className="semantic-progress" data-state={state?.state} role="status" aria-atomic="true">
              {state ? <>{state.state==='failed'?<CircleX size={16} aria-hidden="true"/>:state.state==='completed'?<CircleCheck size={16} aria-hidden="true"/>:<Clock size={16} aria-hidden="true"/>}<span>{t(INDEX_STATES[state.state])}{state.questions>0 && <> · {state.indexed}/{state.questions} Q&A</>}</span></>
                : <><Clock size={16} aria-hidden="true"/><span>{t('Estado semántico sin confirmar')}</span></>}
            </div>}
            {!noQa && (state?.state==='failed' || state?.error) && <p className="semantic-error">{t(INDEX_ERRORS[state.error ?? 'indexing_failed'] ?? INDEX_ERRORS.indexing_failed)}</p>}
            {actionState && <button type="button" className="btn secondary semantic-index-action"
              disabled={actionState.requested || indexing!==null} aria-label={`${t(actionState.state==='failed'?'Reintentar indexación':'Indexar')}: ${doc.name}`}
              onClick={()=>void index(doc.id)}>{t(actionState.state==='failed'?'Reintentar indexación':'Indexar')}</button>}
          </div><button title={t('Eliminar documento')} className="icon-btn" onClick={()=>void remove(doc.id)}><Trash2 size={17}/></button></div>;
      })}</div>:<EmptyState icon={BookOpen} title={t('No documents yet')} body={t('Upload your first file to start building the knowledge base.')}/>}</div>
     <div className="panel query-panel"><div className="panel-title"><h2>{t('Test your knowledge base')}</h2><span className="hint">{t('Source-grounded retrieval')}</span></div><div className="ask-row"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void ask();}} placeholder={t('What is refresh token rotation?')}/><button className="btn primary" disabled={loading||query.trim().length<3} onClick={()=>void ask()}>{t(loading?'Searching...':'Ask')} <Send size={16}/></button></div>{answer && <AnswerCard answer={answer}/>}</div>
  </>;
}
function AnswerCard({answer}: {answer:AnswerResponse}) {
   const {t} = useI18n();
   if (answer.status!=='found') return <div className="answer-box no-evidence"><CircleHelp size={17}/> {t('No se encontró información suficiente en tus archivos. No generamos una respuesta sin evidencia.')}</div>;
   return <div className="answer-box"><div className="answer-heading"><Sparkles size={17}/> {t(answer.match_type==='document_excerpt'?'Document excerpt':'Answer from your files')} <span className="tiny-pill">{answer.match_type === null ? '' : t(answer.match_type === 'exact_qa' ? 'Coincidencia exacta' : answer.match_type === 'document_excerpt' ? 'Document excerpt' : 'Coincidencia similar')}</span></div><p>{answer.answer}</p><SourceTag source={answer.source}/></div>;
}
function Practice({showError}: {showError:(e:unknown)=>void}) {
    const {t} = useI18n();
  const [session,setSession] = useState<Session|null>(null);
  const [question,setQuestion] = useState<PracticeQuestion|null>(null);
  const [draft,setDraft] = useState('');
  const [feedback,setFeedback] = useState<Feedback|null>(null);
  const [busy,setBusy] = useState(false);
  const [report,setReport] = useState<SessionReport|null>(null);

  const start = async () => {
    setBusy(true);
    try {
      const newSession=await api.createSession('practice');
      setSession(newSession);setDraft('');setFeedback(null);setReport(null);
      setQuestion(await api.nextQuestion(newSession.id));
    } catch(err) {showError(err);} finally {setBusy(false);}
  };
  const next = async () => {
    if(!session)return;
    setBusy(true);
    try {setQuestion(await api.nextQuestion(session.id));setDraft('');setFeedback(null);}
    catch(err) {
      // The knowledge base may be exhausted. Keep the completed answers available for reporting.
      setQuestion(null);setFeedback(null);
      if(!(err instanceof Error && err.message.includes('No unused Q&A')))showError(err);
    } finally {setBusy(false);}
  };
  const evaluate = async () => {
    if(!session || !draft.trim())return;
    setBusy(true);
    try {setFeedback(await api.evaluate(session.id,draft.trim()));}
    catch(err){showError(err);}finally{setBusy(false);}
  };
  const finish = async () => {
    if(!session)return;
    setBusy(true);
    try {setReport(await api.finishSession(session.id));setQuestion(null);setFeedback(null);}
    catch(err){showError(err);}finally{setBusy(false);}
  };
  return <>
     <div className="page-header"><div><div className="eyebrow">{t('INTERVIEW TRAINING')}</div><h1>{t('Practice Interview')}</h1><p className="page-description">{t('Answer questions from your knowledge base and review your session.')}</p></div><span className="page-icon violet"><GraduationCap size={23}/></span></div>
     {!session && <div className="hero-panel"><span className="feature-icon violet"><GraduationCap size={27}/></span><h2>{t('Train with your own answers.')}</h2><p>{t('Practice with the approved Q&A pairs in your files. Get feedback after each answer and a session report at the end.')}</p><button className="btn primary" disabled={busy} onClick={()=>void start()}>{t('Start practice session')} <ChevronRight size={18}/></button></div>}
    {session && !report && <div className="practice-layout">
      <div className="panel">
         <div className="panel-title"><h2>{t('Interview question')}</h2><span className="tiny-pill">{t('Practice session')}</span></div>
        {question ? <>
           <div className="question-box">{question.question}<div className="question-origin">{t('From')} {question.document_name}</div></div>
           <label className="field-label" htmlFor="practice-answer">{t('Your answer')}</label>
           <textarea id="practice-answer" rows={7} placeholder={t('Explain the concept in your own words...')} value={draft} disabled={Boolean(feedback)} onChange={e=>setDraft(e.target.value)}/>
          <div className="action-row">
             {!feedback ? <button className="btn primary" disabled={busy||!draft.trim()} onClick={()=>void evaluate()}>{t('Submit answer')} <Send size={16}/></button> : <>
               <button className="btn secondary" disabled={busy} onClick={()=>void finish()}>{t('Finish & view report')}</button>
               <button className="btn primary" disabled={busy} onClick={()=>void next()}>{t('Next question')} <ChevronRight size={17}/></button>
            </>}
          </div>
        </> : <>
           <EmptyState icon={Check} title={t('No more questions')} body={t('Finish the session to review the answers you completed.')}/>
           <div className="action-row"><button className="btn primary" disabled={busy} onClick={()=>void finish()}>{t('View session report')}</button></div>
        </>}
      </div>
      {feedback && <div className="panel feedback-panel">
         <div className="panel-title"><h2>{t('Review your answer')}</h2><span className="tiny-pill">{t('Basic comparison')}</span></div>
         <div className="feedback-score">{feedback.score}% <span>{t('Keyword coverage only')}</span></div>
         <p className="small-muted">{t(feedback.feedback)}</p>
         <h3>{t('Reference answer')}</h3><p>{feedback.expected_answer}</p><SourceTag source={feedback.source}/>
         {feedback.missing_concepts.length>0 && <><h3>{t('Terms to revisit')}</h3><div className="chips">{feedback.missing_concepts.map(word=><span className="chip" key={word}>{word}</span>)}</div></>}
      </div>}
    </div>}
    {session && report && <div className="panel session-report">
       <div className="panel-title"><h2>{t('Session report')}</h2><span className="tiny-pill">{t('Completed')}</span></div>
       <div className="feedback-score">{report.coverage_score===null?t('Not scored'):`${report.coverage_score}%`} <span>{t(`Cobertura media de palabras clave en ${report.answered_questions} respuestas`)}</span></div>
       <p className="small-muted">{t(report.warning)}</p>
       <h3>{t('Concepts to review')}</h3>
       {report.areas_to_improve.length ? <div className="chips">{report.areas_to_improve.map(concept=><span className="chip" key={concept}>{concept}</span>)}</div>:<p className="small-muted">{t('No missing terms detected in your submitted responses.')}</p>}
       <h3>{t('Suggested next steps')}</h3>
       {report.recommendations.map((item,index)=><p key={index}>{t(item)}</p>)}
       <h3>{t('Question results')}</h3>
       <div className="review-list">{report.questions.map((item,index)=><div className="review-item" key={index}><strong>{item.question}</strong><span>{item.coverage_score}% {t('keyword coverage')} · {item.source.document_name} · {item.source.location}</span></div>)}</div>
       <div className="action-row"><button className="btn primary" onClick={()=>{setSession(null);setQuestion(null);setFeedback(null);setReport(null);}}>{t('New practice session')}</button></div>
    </div>}
  </>;
}
function SettingsPage() {
   const {t} = useI18n();
  const [state,setState] = useState<{available:boolean;protected:boolean;alwaysOnTop:boolean}|null>(null);
  const [note,setNote] = useState('');
  useEffect(()=>{void window.copilotDesktop?.getWindowState().then(setState);},[]);
  const toggle = async (field:'protected'|'alwaysOnTop') => {
    if(!state||!window.copilotDesktop)return;
    try {const next=field==='protected'?await window.copilotDesktop.setContentProtection(!state.protected):await window.copilotDesktop.setAlwaysOnTop(!state.alwaysOnTop);setState({...state,[field]:next});setNote('Window setting updated. Test it with your actual screen sharing software.');}catch{setNote('Could not change window setting.');}
  };
   return <><div className="page-header"><div><div className="eyebrow">{t('APPLICATION PREFERENCES')}</div><h1>{t('Settings')}</h1><p className="page-description">{t('Desktop behavior and privacy controls.')}</p></div><span className="page-icon"><Settings size={22}/></span></div><div className="panel"><div className="panel-title"><h2>{t('Window & privacy')}</h2><LockKeyhole size={18}/></div><div className="setting-row"><div><strong>{t('Capture exclusion (Windows)')}</strong><p>{t('Requests that compatible screen-capture software exclude this window. Not guaranteed for all capture methods.')}</p></div><button className={`toggle ${state?.protected?'enabled':''}`} aria-label={t('Capture exclusion (Windows)')} aria-pressed={Boolean(state?.protected)} disabled={!state?.available} onClick={()=>void toggle('protected')}><span/></button></div><div className="setting-row"><div><strong>{t('Always on top')}</strong><p>{t('Keep this window above other applications for convenient access.')}</p></div><button className={`toggle ${state?.alwaysOnTop?'enabled':''}`} aria-label={t('Always on top')} aria-pressed={Boolean(state?.alwaysOnTop)} disabled={!state?.available} onClick={()=>void toggle('alwaysOnTop')}><span/></button></div><p className="small-muted">{t(state?.available ? 'Native window controls available in Electron.' : 'Open the app in Electron (not the browser) to configure Windows window behavior.')}</p>{note && <p className="small-muted">{t(note)}</p>}</div><div className="callout"><Shield size={21}/><div><strong>{t('Use responsibly')}</strong><span>{t('Capture exclusion does not guarantee invisibility. Follow the rules and consent requirements of each interview and conferencing platform.')}</span></div></div></>;
}
