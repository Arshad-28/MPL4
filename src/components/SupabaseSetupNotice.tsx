import { AlertTriangle, Database, KeyRound, ShieldCheck } from 'lucide-react'

interface SupabaseSetupNoticeProps {
  compact?: boolean
}

export function SupabaseSetupNotice({ compact = false }: SupabaseSetupNoticeProps) {
  return (
    <div
      className="ds-card p-4 sm:p-6"
      style={{
        borderColor: 'var(--warning)',
        backgroundColor: 'var(--warning-soft)',
      }}
    >
      <div className="flex flex-col min-[360px]:flex-row items-start gap-3.5">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
          style={{
            borderColor: 'var(--warning)',
            backgroundColor: 'var(--surface)',
            color: 'var(--warning)',
          }}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-3 text-base leading-relaxed">
          <div>
            <h3 className="ds-section-title" style={{ color: 'var(--warning)' }}>
              Supabase Cloud Connection Required
            </h3>
            <p className="mt-1 ds-small text-[var(--text-muted)] break-words">
              Live cloud database &amp; photograph storage are currently{' '}
              <strong className="text-[var(--text)]">not connected</strong> because{' '}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[var(--text)] break-all">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[var(--text)] break-all">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              are not configured yet.
            </p>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 pt-1">
              <div className="ds-card-raised p-3.5">
                <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--accent)' }}>
                  <Database className="h-4 w-4 shrink-0" />
                  <span>1. Run SQL Schema</span>
                </div>
                <p className="mt-1.5 ds-small text-[var(--text-muted)] break-words">
                  Open Supabase SQL Editor and execute{' '}
                  <code className="text-[var(--text)] break-all">supabase/migrations/live_tournament.sql</code>.
                </p>
              </div>
              <div className="ds-card-raised p-3.5">
                <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--accent)' }}>
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>2. Add Env Keys</span>
                </div>
                <p className="mt-1.5 ds-small text-[var(--text-muted)] break-words">
                  Set <code className="text-[var(--text)]">.env.local</code> Project URL and public
                  Publishable Key.
                </p>
              </div>
              <div className="ds-card-raised p-3.5">
                <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--accent)' }}>
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>3. Create Admin User</span>
                </div>
                <p className="mt-1.5 ds-small text-[var(--text-muted)] break-words">
                  In Supabase Auth &rarr; Users, create your organizer email and password.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
