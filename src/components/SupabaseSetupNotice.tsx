import { AlertTriangle, Database, KeyRound, ShieldCheck } from 'lucide-react'

interface SupabaseSetupNoticeProps {
  compact?: boolean
}

export function SupabaseSetupNotice({ compact = false }: SupabaseSetupNoticeProps) {
  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 min-[480px]:p-5 sm:p-6 text-amber-100 shadow-xl backdrop-blur">
      <div className="flex flex-col min-[360px]:flex-row items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-400/30">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-3 text-sm leading-relaxed">
          <div>
            <h3 className="font-display text-lg min-[480px]:text-xl font-bold tracking-wide text-amber-300 uppercase">
              Supabase Cloud Connection Required
            </h3>
            <p className="mt-1 text-slate-300 break-words">
              Live cloud database &amp; photograph storage are currently{' '}
              <strong className="text-white">not connected</strong> because{' '}
              <code className="rounded bg-slate-900/90 px-1.5 py-0.5 text-amber-300 break-all">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="rounded bg-slate-900/90 px-1.5 py-0.5 text-amber-300 break-all">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              are not configured yet.
            </p>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 pt-1">
              <div className="min-w-0 rounded-xl border border-slate-700/70 bg-slate-900/70 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Database className="h-4 w-4 shrink-0" />
                  <span>1. Run SQL Schema</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300 break-words">
                  Open Supabase SQL Editor and execute{' '}
                  <code className="text-amber-200 break-all">supabase/schema.sql</code> to create
                  the <code className="text-amber-200">players</code> table, storage bucket, and RLS
                  policies.
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-slate-700/70 bg-slate-900/70 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>2. Add Env Keys</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300 break-words">
                  Copy <code className="text-amber-200 break-all">.env.example</code> to{' '}
                  <code className="text-amber-200">.env</code> and set your Project URL and public
                  Anon Key. Never expose service-role keys.
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-slate-700/70 bg-slate-900/70 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>3. Create Admin User</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300 break-words">
                  In Supabase Auth &rarr; Users, create your organizer email/password and disable
                  public signups.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
