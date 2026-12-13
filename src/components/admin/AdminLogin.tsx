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
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      {!isSupabaseConfigured && (
        <div className="mb-6">
          <SupabaseSetupNotice compact />
        </div>
      )}

      <div className="ds-card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <CricketCrest className="mx-auto h-16 w-16" />
          <div
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Organizer Access Only</span>
          </div>
          <h1 className="ds-page-title text-[var(--text)]">MPL SEASON 4 – ADMIN LOGIN</h1>
          <p className="ds-small text-[var(--text-muted)]">
            Sign in with your organizer account to manage fixtures, squads, and live match scoring.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="adminEmail"
              className="block ds-small font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
            >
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
              className="ds-input"
            />
          </div>

          <div>
            <label
              htmlFor="adminPassword"
              className="block ds-small font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
            >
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
              className="ds-input"
            />
          </div>

          {error && (
            <div
              className="flex items-start gap-2 rounded-[var(--radius-control)] border px-3.5 py-2.5 ds-small break-words"
              style={{
                borderColor: 'var(--live)',
                backgroundColor: 'var(--live-soft)',
                color: 'var(--live)',
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={loading} className="ds-btn ds-btn-primary w-full uppercase">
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
