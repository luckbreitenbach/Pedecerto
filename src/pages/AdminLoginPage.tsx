import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { validateEmail, validatePassword } from '../lib/authValidation'

type LocationState = {
  from?: string
}

function isNetworkError(error: unknown): boolean {
  if (!navigator.onLine) return true
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes('fetch') ||
      message.includes('network') ||
      message.includes('failed')
    )
  }
  return false
}

export function AdminLoginPage() {
  const { user, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0F172A] text-slate-200">
        <p role="status">Verificando sessão...</p>
      </main>
    )
  }

  if (user) return <Navigate to="/admin" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)

    const nextEmailError = validateEmail(email)
    const nextPasswordError = validatePassword(password)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError) {
      emailRef.current?.focus()
      return
    }
    if (nextPasswordError) {
      passwordRef.current?.focus()
      return
    }

    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      const state = location.state as LocationState | null
      navigate(state?.from && state.from !== '/admin/login' ? state.from : '/admin', {
        replace: true,
      })
    } catch (error) {
      setSubmitError(
        isNetworkError(error)
          ? 'Não foi possível conectar. Verifique sua internet e tente novamente.'
          : 'E-mail ou senha incorretos',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0F172A] px-4 py-8 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8">
        <h1 className="text-2xl font-bold">Acesso administrativo</h1>
        <p className="mt-2 text-sm text-slate-300">Entre com sua conta da padaria.</p>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/40 px-4 py-3 text-sm text-red-100">
              {submitError}
            </p>
          )}

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold">
              E-mail
            </label>
            <input
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={emailError ? 'true' : 'false'}
              aria-describedby={emailError ? 'email-error' : undefined}
              className="min-h-12 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-slate-100"
            />
            {emailError && (
              <p id="email-error" role="alert" className="mt-2 text-sm text-red-300">
                {emailError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold">
              Senha
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={passwordError ? 'true' : 'false'}
                aria-describedby={passwordError ? 'password-error' : undefined}
                className="min-h-12 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 pr-28 text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                className="absolute right-2 top-1/2 min-h-10 -translate-y-1/2 rounded-md px-3 text-sm font-semibold text-[#38BDF8]"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
            {passwordError && (
              <p id="password-error" role="alert" className="mt-2 text-sm text-red-300">
                {passwordError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-lg bg-[#38BDF8] px-4 font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </section>
    </main>
  )
}
