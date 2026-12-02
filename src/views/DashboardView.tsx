import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  CreditCard,
  Database,
  DollarSign,
  FileSignature,
  Plus,
  Receipt,
  Users,
} from 'lucide-react';
import {
  addDaysISO,
  daysUntil,
  formatCurrency,
  formatRelativeTimestamp,
  formatShortDate,
  getTodayISO,
} from '@/lib/utils';
import { loadSamplePortfolio, toggleTaskStatus } from '@/lib/firestore-service';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusLabel } from '@/components/ui/status-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AppSection } from '@/types';

const STATUS_COLORS: Record<string, string> = {
  planning: '#64748B',
  in_progress: '#2563EB',
  review: '#F59E0B',
  completed: '#16A34A',
  on_hold: '#94A3B8',
};

const STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In Progress',
  review: 'In Review',
  completed: 'Completed',
  on_hold: 'On Hold',
};

interface DashboardViewProps {
  onQuickCreate: (type: 'client' | 'project' | 'task' | 'proposal' | 'invoice' | 'payment') => void;
}

export function DashboardView({ onQuickCreate }: DashboardViewProps) {
  const {
    user,
    profile,
    dataLoading,
    clients,
    projects,
    tasks,
    invoices,
    payments,
    activities,
    setActiveSection,
  } = useWorkspace();

  const [seeding, setSeeding] = useState(false);

  // Available currencies in data, defaulting to studio currency
  const availableCurrencies = useMemo(() => {
    const set = new Set<string>([profile?.defaultCurrency || 'USD']);
    payments.forEach((p) => set.add(p.currency));
    invoices.forEach((i) => set.add(i.currency));
    return Array.from(set);
  }, [profile?.defaultCurrency, payments, invoices]);

  const [chartCurrency, setChartCurrency] = useState<string>('ALL');

  const today = getTodayISO();
  const nextWeek = addDaysISO(today, 7);

  const activeProjectsCount = projects.filter(
    (p) => p.status === 'planning' || p.status === 'in_progress' || p.status === 'review'
  ).length;
  const completedProjectsCount = projects.filter((p) => p.status === 'completed').length;

  // Earnings by currency
  const earningsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    payments.forEach((p) => {
      map.set(p.currency, (map.get(p.currency) || 0) + p.amount);
    });
    return Array.from(map.entries());
  }, [payments]);

  // Pending payments by currency
  const pendingByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    invoices.forEach((inv) => {
      const rem = Math.max(0, inv.totalAmount - inv.amountPaid);
      if (rem > 0.01) {
        map.set(inv.currency, (map.get(inv.currency) || 0) + rem);
      }
    });
    return Array.from(map.entries());
  }, [invoices]);

  // Upcoming deadlines (projects + tasks due <= nextWeek & not completed)
  const upcomingDeadlinesCount = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status !== 'done' && t.dueDate <= nextWeek).length;
    const openProjects = projects.filter(
      (p) => p.status !== 'completed' && p.deadline <= nextWeek
    ).length;
    return openTasks + openProjects;
  }, [tasks, projects, nextWeek]);

  // Monthly revenue (last 6 months)
  const monthlyRevenueData = useMemo(() => {
    const months: { key: string; label: string; revenue: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      months.push({ key, label, revenue: 0 });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    payments.forEach((p) => {
      if (chartCurrency !== 'ALL' && p.currency !== chartCurrency) return;
      const monthKey = p.paymentDate.slice(0, 7);
      const bucket = map.get(monthKey);
      if (bucket) {
        bucket.revenue += p.amount;
      }
    });
    return months;
  }, [payments, chartCurrency]);

  // Project status breakdown
  const projectStatusData = useMemo(() => {
    const counts: Record<string, number> = {
      planning: 0,
      in_progress: 0,
      review: 0,
      completed: 0,
      on_hold: 0,
    };
    projects.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([status, count]) => ({
        status,
        name: STATUS_LABELS[status] || status,
        value: count,
        color: STATUS_COLORS[status] || '#64748B',
      }));
  }, [projects]);

  const upcomingTasksList = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [tasks]);

  const projectsById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const isEmptyWorkspace =
    !dataLoading && clients.length === 0 && projects.length === 0 && invoices.length === 0;

  const handleLoadSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await loadSamplePortfolio(user.uid);
      toast.success('Sample freelance portfolio loaded');
    } catch {
      toast.error('Failed to load sample portfolio.');
    } finally {
      setSeeding(false);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  const displayCurrency =
    chartCurrency === 'ALL' ? profile?.defaultCurrency || 'USD' : chartCurrency;

  return (
    <div className="space-y-6">
      {/* Empty Workspace Onboarding Banner */}
      {isEmptyWorkspace && (
        <Card className="border-[#2563EB]/25 bg-gradient-to-r from-[#172554] to-[#1E3A8A] text-white">
          <CardContent className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-display text-lg font-semibold text-white">
                Welcome to FreelanceHub, {profile?.fullName}
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Your workspace is clean and ready. Start by adding your first client and project, or load a realistic multi-currency sample portfolio to explore dashboards, Kanban boards, and PDF billing immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                variant="secondary"
                onClick={() => void handleLoadSample()}
                disabled={seeding}
                className="bg-white text-[#172554] hover:bg-slate-100"
              >
                <Database className="h-4 w-4" />
                {seeding ? 'Loading Sample Data...' : 'Load Sample Portfolio'}
              </Button>
              <Button
                onClick={() => onQuickCreate('client')}
                className="bg-[#2563EB] text-white hover:bg-[#1D4ED8] border border-white/15"
              >
                <Plus className="h-4 w-4" />
                Add First Client
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Studio Overview
          </h2>
          <p className="text-xs text-slate-500">
            Live operational summary across clients, projects, and revenue
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onQuickCreate('client')}>
            <Users className="h-3.5 w-3.5" />
            Add Client
          </Button>
          <Button variant="outline" size="sm" onClick={() => onQuickCreate('project')}>
            <Briefcase className="h-3.5 w-3.5" />
            New Project
          </Button>
          <Button variant="outline" size="sm" onClick={() => onQuickCreate('proposal')}>
            <FileSignature className="h-3.5 w-3.5" />
            New Proposal
          </Button>
          <Button variant="outline" size="sm" onClick={() => onQuickCreate('invoice')}>
            <Receipt className="h-3.5 w-3.5" />
            Create Invoice
          </Button>
          <Button size="sm" onClick={() => onQuickCreate('payment')}>
            <CreditCard className="h-3.5 w-3.5" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* 6 KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Total Clients"
          value={String(clients.length)}
          subtext={`${clients.filter((c) => c.status === 'active').length} active`}
          icon={Users}
          onClick={() => setActiveSection('clients')}
        />
        <KpiCard
          title="Active Projects"
          value={String(activeProjectsCount)}
          subtext={`${projects.filter((p) => p.status === 'review').length} in review`}
          icon={Briefcase}
          onClick={() => setActiveSection('projects')}
        />
        <KpiCard
          title="Completed Projects"
          value={String(completedProjectsCount)}
          subtext="Delivered milestones"
          icon={CheckCircle2}
          accent="success"
          onClick={() => setActiveSection('projects')}
        />
        <KpiCard
          title="Total Earnings"
          value={
            earningsByCurrency.length > 0
              ? formatCurrency(earningsByCurrency[0][1], earningsByCurrency[0][0])
              : formatCurrency(0, profile?.defaultCurrency || 'USD')
          }
          subtext={
            earningsByCurrency.length > 1
              ? `+ ${earningsByCurrency
                  .slice(1)
                  .map(([cur, amt]) => formatCurrency(amt, cur))
                  .join(' · ')}`
              : `${payments.length} payments logged`
          }
          icon={DollarSign}
          accent="primary"
          onClick={() => setActiveSection('payments')}
        />
        <KpiCard
          title="Pending Payments"
          value={
            pendingByCurrency.length > 0
              ? formatCurrency(pendingByCurrency[0][1], pendingByCurrency[0][0])
              : formatCurrency(0, profile?.defaultCurrency || 'USD')
          }
          subtext={
            pendingByCurrency.length > 1
              ? `+ ${pendingByCurrency
                  .slice(1)
                  .map(([cur, amt]) => formatCurrency(amt, cur))
                  .join(' · ')}`
              : `${invoices.filter((i) => i.status === 'overdue').length} overdue`
          }
          icon={Receipt}
          accent="warning"
          onClick={() => setActiveSection('invoices')}
        />
        <KpiCard
          title="Upcoming Deadlines"
          value={String(upcomingDeadlinesCount)}
          subtext="Due within 7 days"
          icon={CalendarClock}
          onClick={() => setActiveSection('tasks')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Monthly Revenue</CardTitle>
              <CardDescription>Collected payments over the past 6 months</CardDescription>
            </div>
            <Select value={chartCurrency} onValueChange={setChartCurrency}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Currencies</SelectItem>
                {availableCurrencies.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c} only
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                <p>No recorded payments yet.</p>
                <Button variant="link" size="sm" onClick={() => onQuickCreate('payment')}>
                  Record your first payment
                </Button>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyRevenueData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={68}
                      tickFormatter={(v) => formatCurrency(Number(v), displayCurrency)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [formatCurrency(Number(val), displayCurrency), 'Collected']}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#2563EB"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#revGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Project Status</CardTitle>
            <CardDescription>Distribution across workflow stages</CardDescription>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                <p>No projects created yet.</p>
                <Button variant="link" size="sm" onClick={() => onQuickCreate('project')}>
                  Create a project
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={projectStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {projectStatusData.map((entry) => (
                          <Cell key={entry.status} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E2E8F0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {projectStatusData.map((item) => (
                    <div key={item.status} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.name}</span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Operational Row: Upcoming Tasks + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Tasks</CardTitle>
              <CardDescription>Next due deliverables across your projects</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveSection('tasks')}
              className="text-xs text-[#2563EB]"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingTasksList.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                <CheckSquare className="h-6 w-6 mx-auto text-slate-300 mb-2" />
                No open tasks remaining.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingTasksList.map((task) => {
                  const projectName = projectsById.get(task.projectId)?.name || 'Project';
                  const delta = daysUntil(task.dueDate);
                  return (
                    <div key={task.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <Checkbox
                          checked={task.status === 'done'}
                          onCheckedChange={() => {
                            if (user) void toggleTaskStatus(user.uid, task, 'done');
                          }}
                          className="mt-0.5"
                          aria-label={`Mark ${task.title} complete`}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {projectName} · Due {formatShortDate(task.dueDate)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {delta < 0 ? (
                          <span className="text-xs font-medium text-[#DC2626] tabular-nums">
                            {Math.abs(delta)}d overdue
                          </span>
                        ) : delta === 0 ? (
                          <span className="text-xs font-medium text-[#D97706]">Today</span>
                        ) : (
                          <StatusLabel status={task.priority} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest updates across your studio</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveSection('notifications' as AppSection)}
              className="text-xs text-[#2563EB]"
            >
              Alerts
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Activity will appear here as you create clients, proposals, and invoices.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activities.slice(0, 7).map((act) => (
                  <div key={act.id} className="flex items-start justify-between gap-3 py-3">
                    <p className="text-sm text-slate-700 leading-snug">{act.summary}</p>
                    <span className="text-xs text-slate-400 shrink-0 tabular-nums">
                      {formatRelativeTimestamp(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtext,
  icon: Icon,
  accent = 'neutral',
  onClick,
}: {
  title: string;
  value: string;
  subtext: string;
  icon: typeof Users;
  accent?: 'neutral' | 'primary' | 'success' | 'warning';
  onClick?: () => void;
}) {
  const iconColor =
    accent === 'primary'
      ? 'text-[#2563EB]'
      : accent === 'success'
      ? 'text-[#16A34A]'
      : accent === 'warning'
      ? 'text-[#D97706]'
      : 'text-slate-500';

  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 transition-colors cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 truncate">{title}</span>
        <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
      </div>
      <p className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900 truncate">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 truncate">{subtext}</p>
    </button>
  );
}
