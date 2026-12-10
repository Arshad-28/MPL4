import { AlertCircle, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { CricketCrest } from '../CricketCrest'
import { SupabaseSetupNotice } from '../SupabaseSetupNotice'
import { signInAdmin } from '../../lib/api'
import { isSupabaseConfigured } from '../../lib/supabase'

interface AdminLoginProps {
  onSuccess: () => void
}

export function AdminLogin({ onSuccess }: AdminLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Connect Supabase first to sign in.')
      return
    }
    if (!email.trim() || !password) {
      setError('Please enter your organizer email and password.')
      return
    }

    setLoading(true)
    try {
      await signInAdmin(email, password)
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      {!isSupabaseConfigured && (
        <div className="mb-6">
          <SupabaseSetupNotice compact />
        </div>
      )}

      <div className="rounded-3xl border border-amber-400/25 bg-gradient-to-b from-[#0E1831] to-[#080E1E] p-6 sm:p-8 shadow-2xl">
        <div className="text-center">
          <CricketCrest className="mx-auto h-16 w-16" />
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Organizer Access Only</span>
          </div>
          <h1 className="mt-3 font-display fluid-section-title font-extrabold uppercase tracking-wide text-white">
            MPL SEASON 4 – ADMIN LOGIN
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign in with your Supabase organizer account to manage registrations and generate
            auction PDFs.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="adminEmail" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Organizer Email
            </label>
            <input
              id="adminEmail"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="organizer@example.com"
              className="w-full min-h-[48px] rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
          </div>

          <div>
            <label htmlFor="adminPassword" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Password
            </label>
            <input
              id="adminPassword"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter organizer password"
              className="w-full min-h-[48px] rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 break-words">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-3.5 text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-105 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                <span>Sign In to Admin Panel</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
