import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type AuthContextValue = { user: User | null; signOut: () => Promise<void>; openLogin: () => void }
const AuthContext = createContext<AuthContextValue | null>(null)
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de AuthGate')
  return value
}
type Mode = 'login' | 'signup' | 'forgot' | 'update'

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAuth, setShowAuth] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false) }
    }).catch(() => { if (alive) setLoading(false) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') { setMode('update'); setShowAuth(true) }
      else if (next) { setShowAuth(false); setError(''); setMessage('') }
      setLoading(false)
    })
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  const clear = () => { setError(''); setMessage('') }
  const redirectUrl = window.location.origin + '/'
  async function submit(event: FormEvent) {
    event.preventDefault(); clear(); setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: redirectUrl } })
        if (error) throw error
        setMessage(data.session ? 'Conta criada. Seus trabalhos já podem ser salvos na nuvem.' : 'Enviamos um link de confirmação para seu e-mail.')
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
        setMode('login'); setPassword('')
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Não foi possível concluir. Tente novamente.'
      setError(reason.includes('Invalid login credentials') ? 'E-mail ou senha incorretos.' : reason.includes('User already registered') ? 'Este e-mail já possui uma conta.' : reason)
    } finally { setBusy(false) }
  }
  async function googleLogin() {
    clear(); setBusy(true)
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl, queryParams: { access_type: 'offline', prompt: 'consent' } } })
    if (error) { setError(error.message); setBusy(false) }
  }

  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    signOut: async () => { await supabase.auth.signOut(); window.location.reload() },
    openLogin: () => { clear(); setMode('login'); setShowAuth(true) },
  }), [session])

  if (loading) return <div className="auth-loading"><span className="auth-brand-mark">EJ</span><span>Preparando seu espaço…</span></div>
  const title = mode === 'signup' ? 'Crie sua conta grátis' : mode === 'forgot' ? 'Recuperar acesso' : mode === 'update' ? 'Nova senha' : 'Entre para salvar seu trabalho'
  return <AuthContext.Provider value={value}>
    {children}
    {showAuth && (!session || mode === 'update') && <div className="guest-auth-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && mode !== 'update') setShowAuth(false) }}>
      <section className="guest-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="guest-auth-title">
        {mode !== 'update' && <button className="guest-auth-close" onClick={() => setShowAuth(false)} aria-label="Fechar">×</button>}
        <span className="guest-auth-brand">ETIQUETAJÁ / AXIOMATEX</span>
        <h2 id="guest-auth-title">{title}</h2>
        <p>{mode === 'update' ? 'Escolha uma nova senha para sua conta.' : 'Crie e imprima sem conta. Entre gratuitamente para salvar seus modelos e sincronizar seus projetos na nuvem.'}</p>
        {mode !== 'forgot' && mode !== 'update' && <button className="guest-google-button" onClick={() => void googleLogin()} disabled={busy}>Continuar com Google</button>}
        {mode !== 'forgot' && mode !== 'update' && <div className="guest-auth-divider">ou use seu e-mail</div>}
        <form onSubmit={submit} className="guest-auth-form">
          {mode === 'signup' && <label>Nome<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" required /></label>}
          {mode !== 'update' && <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" required /></label>}
          {mode !== 'forgot' && <label>{mode === 'update' ? 'Nova senha' : 'Senha'}<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete={mode === 'signup' || mode === 'update' ? 'new-password' : 'current-password'} required /></label>}
          {error && <p className="guest-auth-error" role="alert">{error}</p>}
          {message && <p className="guest-auth-success" role="status">{message}</p>}
          <button className="guest-auth-submit" type="submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'signup' ? 'Criar conta grátis' : mode === 'forgot' ? 'Enviar link' : mode === 'update' ? 'Salvar nova senha' : 'Entrar'}</button>
        </form>
        <div className="guest-auth-links">
          {mode === 'login' && <button onClick={() => { clear(); setMode('forgot') }}>Esqueci minha senha</button>}
          {mode !== 'update' && <button onClick={() => { clear(); setPassword(''); setMode(mode === 'signup' || mode === 'forgot' ? 'login' : 'signup') }}>{mode === 'signup' ? 'Já tenho conta' : 'Criar conta grátis'}</button>}
        </div>
        <small>Grátis. Sem cartão e sem plano pago.</small>
      </section>
    </div>}
  </AuthContext.Provider>
}
