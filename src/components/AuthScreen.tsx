import { useState } from 'react';
import { Briefcase, CheckCircle2, FileText, ShieldCheck, TrendingUp } from 'lucide-react';
import { Button } from './ui/button';
import { useWorkspace } from '@/contexts/WorkspaceContext';

export function AuthScreen() {
  const { signInWithGoogle, signingIn } = useWorkspace();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Brand & Value Column */}
      <div className="flex-1 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172554] text-white font-display font-bold text-base">
              FH
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-[#172554]">
              FreelanceHub
            </span>
          </div>
        </div>

        <div className="my-12 max-w-md space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              Run your entire freelance studio from one calm workspace.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Manage clients, projects, tasks, proposals, multi-currency invoices, and revenue analytics without switching between disconnected tools.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {[
              { icon: FileText, text: 'Branded PDF proposals and itemized invoices' },
              { icon: TrendingUp, text: 'Real-time payment tracking and revenue reports' },
              { icon: ShieldCheck, text: 'Private cloud-backed workspace scoped to your account' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>

          <div className="pt-4">
            <Button
              size="lg"
              variant="navy"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="w-full sm:w-auto min-w-[240px] h-11 text-sm font-medium"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {signingIn ? 'Signing in...' : 'Continue with Google'}
            </Button>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          FreelanceHub · Secure personal workspace
        </p>
      </div>

      {/* Right Visual Showcase Column */}
      <div className="flex-1 bg-[#172554] p-8 sm:p-12 lg:p-16 flex items-center justify-center">
        <div className="w-full max-w-xl space-y-6">
          <div className="overflow-hidden rounded-xl border border-white/15 bg-slate-900/40 aspect-[4/3]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/studio_workspace_cover_1796231139110.jpg"
                alt="FreelanceHub minimalist studio workspace"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#0F172A] p-8 text-center">
                <Briefcase className="h-10 w-10 text-[#38BDF8] mb-3" />
                <p className="font-display text-lg font-semibold text-white">FreelanceHub Workspace</p>
                <p className="text-sm text-slate-300 mt-1">Clients · Projects · Proposals · Invoices</p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-4 text-left">
            {[
              { label: 'Projects', value: 'List · Kanban · Calendar' },
              { label: 'Billing', value: 'Multi-Currency PDFs' },
              { label: 'Analytics', value: 'Revenue & Conversion' },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-white/10 bg-white/5 p-3.5">
                <p className="text-xs text-[#38BDF8] font-medium">{item.label}</p>
                <p className="mt-1 text-xs font-medium text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
