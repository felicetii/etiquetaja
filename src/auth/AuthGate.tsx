import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, Tag } from 'lucide-react'
import { supabase } from '../lib/supabase'

type AuthContextValue = { user: User; signOut: () => Promise<void> }
const AuthContext = createContext<AuthContextValue | null>(null)
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de AuthGate')
  return value
}
type Mode = 'login' | 'signup' | 'forgot' | 'update'

function BrandMark() {
  return <span className="auth-brand-mark" aria-hidden="true"><Tag size={19} strokeWidth={2.2}/></span>
}

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false) }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setMode('update')
      setLoading(false)
    })
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  const clearFeedback = () => { setError(''); setMessage('') }
  const redirectUrl = window.location.origin + '/'

  async function submit(event: FormEvent) {
    event.preventDefault()
    clearFeedback()
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: redirectUrl },
        })
        if (error) throw error
        setMessage(data.session ? 'Conta criada. Você já pode começar a usar o EtiquetaJá.' : 'Enviamos um link de confirmação para seu e-mail. Confirme para entrar.')
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl })
        if (error) throw error
        setMessage('Se esse e-mail estiver cadastrado, você receberá um link para redefinir sua senha.')
      } else {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        setMessage('Senha atualizada com sucesso.')
        setMode('login')
        setPassword('')
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Não foi possível concluir. Tente novamente.'
      setError(text.includes('Invalid login credentials') ? 'E-mail ou senha incorretos.' : text.includes('User already registered') ? 'Este e-mail já possui uma conta. Entre ou recupere sua senha.' : text)
    } finally { setBusy(false) }
  }

  async function googleLogin() {
    clearFeedback()
    setBusy(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl, queryParams: { access_type: 'offline', prompt: 'consent' } },
    })
    if (error) { setError(error.message); setBusy(false) }
  }

  const value = useMemo(() => session?.user ? { user: session.user, signOut: async () => { await supabase.auth.signOut() } } : null, [session])
  if (loading) return <div className="auth-loading"><BrandMark/><span>Preparando seu espaço…</span></div>
  if (value) return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>

  const title = mode === 'signup' ? 'Crie sua conta' : mode === 'forgot' ? 'Recupere seu acesso' : mode === 'update' ? 'Nova senha' : 'Entre no EtiquetaJá'
  const subtitle = mode === 'signup' ? 'Seu espaço de criação fica pronto em instantes.' : mode === 'forgot' ? 'Vamos enviar um link seguro para seu e-mail.' : mode === 'update' ? 'Escolha uma nova senha para sua conta.' : 'Continue de onde sua criatividade parou.'

  return <main className="auth-screen">
    <section className="auth-showcase" aria-label="Conheça o EtiquetaJá">
      <header className="auth-brand">
        <BrandMark/>
        <span><b>EtiquetaJá</b><small>uma ferramenta Axiomatex</small></span>
      </header>

      <div className="auth-showcase-content">
        <div className="auth-kicker"><span className="auth-kicker-dot"/> ESTÚDIO DE CRIAÇÃO DE ETIQUETAS</div>
        <h1>Da ideia à<br/><span>etiqueta pronta.</span></h1>
        <p>Crie do seu jeito. Ajuste cada detalhe. Imprima no tamanho certo.</p>

        <div className="auth-editor-preview" aria-label="Prévia ilustrativa do editor de etiquetas">
          <div className="preview-window-bar">
            <div className="preview-window-brand"><span/> EtiquetaJá <small>/ Novo projeto</small></div>
            <div className="preview-window-actions"><i/><i/><i/></div>
          </div>
          <div className="preview-workspace">
            <div className="preview-toolbar"><span className="preview-tool-active">↖</span><span>T</span><span>▧</span><span>⌗</span><span>▱</span></div>
            <div className="preview-canvas-area">
              <div className="preview-label-card">
                <div className="preview-label-top"><span>ATELIÊ BOTÂNICO</span><span>01 — 25</span></div>
                <div className="preview-flower">✳</div>
                <strong>feito à mão</strong>
                <span className="preview-label-sub">com cuidado em cada detalhe</span>
                <div className="preview-label-bottom"><span>AX-0428</span><span className="preview-barcode"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></span></div>
              </div>
              <div className="preview-selection"><span/><span/><span/><span/></div>
            </div>
            <div className="preview-properties"><b>Propriedades</b><span>Dimensões</span><div className="preview-property-line"><i/><i/></div><span>Cor</span><div className="preview-color-row"><i/><i/><i/><i/></div><span>Camadas</span><div className="preview-layer"><i/> Texto principal</div><div className="preview-layer"><i/> Código de barras</div></div>
          </div>
          <div className="preview-bottom-bar"><span><i/> Todas as alterações salvas</span><span>100 × 60 mm</span></div>
        </div>

        <div className="auth-benefits">
          <span><Check size={15}/> Editor visual completo</span>
          <span><Check size={15}/> QR Code e código de barras</span>
          <span><Check size={15}/> Projetos salvos na sua conta</span>
        </div>
      </div>

      <footer className="auth-showcase-footer"><span>FEITO PARA FACILITAR O SEU DIA A DIA</span><span>© 2026 AXIOMATEX</span></footer>
    </section>

    <section className="auth-panel">
      <div className="auth-free-note"><span className="auth-free-icon"><Check size={13}/></span> 100% gratuito <i/> Sem assinatura <i/> Sem plano pago</div>
      <div className="auth-form-wrap">
        <div className="auth-form-heading">
          <span className="auth-overline">{mode === 'signup' ? 'COMECE GRATUITAMENTE' : mode === 'forgot' ? 'RECUPERAÇÃO DE ACESSO' : mode === 'update' ? 'SEGURANÇA DA CONTA' : 'BEM-VINDO DE VOLTA'}</span>
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
        </div>

        {mode !== 'forgot' && mode !== 'update' && <button className="google-button" onClick={googleLogin} disabled={busy}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.26 5.64c4.24-3.91 7.51-9.67 7.51-17.29z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.79l-7.26-5.64c-2.02 1.35-4.6 2.15-8.65 2.15-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48z"/></svg> Continuar com Google <ArrowRight size={16}/></button>}
        {mode !== 'forgot' && mode !== 'update' && <div className="auth-divider"><span/>ou entre com e-mail<span/></div>}

        <form onSubmit={submit} className="auth-form">
          {mode === 'signup' && <label>Nome completo<div className="auth-input"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Seu nome" autoComplete="name" required/></div></label>}
          {mode !== 'update' && <label>E-mail<div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" required/></div></label>}
          {mode !== 'forgot' && <label>{mode === 'update' ? 'Nova senha' : 'Senha'}<div className="auth-input"><LockKeyhole size={17}/><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='update'?'Mínimo de 8 caracteres':'Sua senha'} minLength={8} autoComplete={mode==='signup'||mode==='update'?'new-password':'current-password'} required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label="Mostrar ou ocultar senha">{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>}
          {mode === 'login' && <button type="button" className="forgot-link" onClick={()=>{clearFeedback();setMode('forgot')}}>Esqueceu a senha?</button>}
          {error && <div className="auth-alert auth-error" role="alert">{error}</div>}
          {message && <div className="auth-alert auth-success" role="status">{message}</div>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy?'Aguarde…':mode==='signup'?'Criar conta grátis':mode==='forgot'?'Enviar link de recuperação':mode==='update'?'Salvar nova senha':'Entrar'} <ArrowRight size={17}/></button>
        </form>

        <div className="auth-switch">{mode==='signup'?'Já tem uma conta?':mode==='forgot'||mode==='update'?'Lembrou sua senha?':'Ainda não tem uma conta?'} <button onClick={()=>{clearFeedback();setPassword('');setMode(mode==='signup'||mode==='forgot'||mode==='update'?'login':'signup')}}>{mode==='signup'||mode==='forgot'||mode==='update'?'Fazer login':'Criar conta grátis'}</button></div>
        <div className="auth-privacy-note"><LockKeyhole size={13}/> Seus projetos são privados e vinculados à sua conta.</div>
      </div>
      <footer className="auth-panel-foot"><span>EtiquetaJá é gratuito para usar.</span><span>Uma ferramenta Axiomatex</span></footer>
    </section>
  </main>
}
