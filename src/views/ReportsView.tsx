import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/EmptyState';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const METHOD_COLORS = ['#172554', '#2563EB', '#38BDF8', '#16A34A', '#F59E0B', '#64748B'];

export function ReportsView() {
  const { profile, clients, projects, proposals, invoices, payments } = useWorkspace();

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>([profile?.defaultCurrency || 'USD']);
    payments.forEach((p) => set.add(p.currency));
    invoices.forEach((i) => set.add(i.currency));
    return Array.from(set);
  }, [profile?.defaultCurrency, payments, invoices]);

  const availableYears = useMemo(() => {
    const set = new Set<string>([String(new Date().getFullYear())]);
    payments.forEach((p) => {
      if (p.paymentDate.length >= 4) set.add(p.paymentDate.slice(0, 4));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [payments]);

  const [selectedCurrency, setSelectedCurrency] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>(availableYears[0] || String(new Date().getFullYear()));

  const displayCurrency =
    selectedCurrency === 'ALL' ? profile?.defaultCurrency || 'USD' : selectedCurrency;

  const filteredPayments = useMemo(
    () => payments.filter((p) => selectedCurrency === 'ALL' || p.currency === selectedCurrency),
    [payments, selectedCurrency]
  );

  // 1. Monthly Earnings (for selectedYear)
  const monthlyEarnings = useMemo(() => {
    const rows = MONTH_NAMES.map((name, idx) => ({
      month: name,
      monthNum: String(idx + 1).padStart(2, '0'),
      earnings: 0,
    }));
    filteredPayments.forEach((p) => {
      if (p.paymentDate.startsWith(selectedYear)) {
        const mIdx = Number(p.paymentDate.slice(5, 7)) - 1;
        if (rows[mIdx]) rows[mIdx].earnings += p.amount;
      }
    });
    return rows;
  }, [filteredPayments, selectedYear]);

  // 2. Yearly Earnings
  const yearlyEarnings = useMemo(() => {
    const map = new Map<string, number>();
    filteredPayments.forEach((p) => {
      const y = p.paymentDate.slice(0, 4);
      map.set(y, (map.get(y) || 0) + p.amount);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([year, total]) => ({ year, total }));
  }, [filteredPayments]);

  // 3. Client-wise Revenue
  const clientRevenue = useMemo(() => {
    const clientsById = new Map(clients.map((c) => [c.id, c]));
    const map = new Map<string, { name: string; total: number; count: number }>();
    filteredPayments.forEach((p) => {
      const c = clientsById.get(p.clientId);
      const label = c?.name || 'Client';
      const entry = map.get(p.clientId) || { name: label, total: 0, count: 0 };
      entry.total += p.amount;
      entry.count += 1;
      map.set(p.clientId, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredPayments, clients]);

  // 4. Payment Methods Report
  const paymentMethods = useMemo(() => {
    const map = new Map<string, { method: string; total: number; count: number }>();
    filteredPayments.forEach((p) => {
      const label = p.method.replace('_', ' ');
      const entry = map.get(p.method) || { method: label, total: 0, count: 0 };
      entry.total += p.amount;
      entry.count += 1;
      map.set(p.method, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredPayments]);

  // 5. Project Statistics
  const projectStats = useMemo(() => {
    const total = projects.length;
    const completed = projects.filter((p) => p.status === 'completed').length;
    const active = projects.filter((p) => p.status === 'in_progress' || p.status === 'review').length;
    const avgProgress = total > 0 ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / total) : 0;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, avgProgress, completionRate };
  }, [projects]);

  // 6. Proposal Conversion Rate
  const proposalStats = useMemo(() => {
    const finalizedOrSent = proposals.filter((p) => p.status !== 'draft');
    const accepted = proposals.filter((p) => p.status === 'accepted').length;
    const rejected = proposals.filter((p) => p.status === 'rejected').length;
    const sent = proposals.filter((p) => p.status === 'sent').length;
    const expired = proposals.filter((p) => p.status === 'expired').length;
    const conversionRate =
      finalizedOrSent.length > 0 ? Math.round((accepted / finalizedOrSent.length) * 100) : 0;
    return {
      total: proposals.length,
      accepted,
      rejected,
      sent,
      expired,
      conversionRate,
    };
  }, [proposals]);

  const totalYearEarnings = monthlyEarnings.reduce((s, m) => s + m.earnings, 0);

  if (clients.length === 0 && projects.length === 0 && payments.length === 0 && proposals.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No analytics data available yet"
        description="Once you add projects, proposals, invoices, and payments, interactive revenue and conversion reports will populate here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Financial & Studio Analytics</h2>
          <p className="text-xs text-slate-500">
            Real-time earnings, client concentration, project delivery, and proposal win rates
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableYears.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
            <SelectTrigger className="w-36">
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
        </div>
      </div>

      {/* Top Executive Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{selectedYear} Earnings</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#172554]">
            {formatCurrency(totalYearEarnings, displayCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {filteredPayments.filter((p) => p.paymentDate.startsWith(selectedYear)).length} payments in {selectedYear}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-slate-500">Proposal Conversion Rate</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#2563EB]">
            {proposalStats.conversionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {proposalStats.accepted} accepted · {proposalStats.sent} open · {proposalStats.rejected} rejected
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-slate-500">Project Completion Rate</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#16A34A]">
            {projectStats.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {projectStats.completed} of {projectStats.total} projects completed
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-slate-500">Average Project Progress</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {projectStats.avgProgress}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {projectStats.active} currently active
          </p>
        </Card>
      </div>

      {/* Monthly & Yearly Revenue Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Earnings ({selectedYear})</CardTitle>
            <CardDescription>Payments collected per calendar month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyEarnings}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={72}
                    tickFormatter={(v) => formatCurrency(Number(v), displayCurrency)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [formatCurrency(Number(val), displayCurrency), 'Revenue']}
                  />
                  <Bar dataKey="earnings" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Yearly Earnings</CardTitle>
            <CardDescription>Annual collected revenue</CardDescription>
          </CardHeader>
          <CardContent>
            {yearlyEarnings.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500">
                No payment history recorded yet.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearlyEarnings}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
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
                      formatter={(val) => [formatCurrency(Number(val), displayCurrency), 'Annual Total']}
                    />
                    <Bar dataKey="total" fill="#172554" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Client-wise Revenue & Payment Method Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Client-Wise Revenue</CardTitle>
            <CardDescription>Total collected revenue per client</CardDescription>
          </CardHeader>
          <CardContent>
            {clientRevenue.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No client payments logged yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Payments</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clientRevenue.map((row) => (
                    <TableRow key={row.name}>
                      <TableCell className="font-medium text-slate-900">{row.name}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{row.count}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                        {formatCurrency(row.total, displayCurrency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Method Report</CardTitle>
            <CardDescription>Distribution by settlement channel</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentMethods.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentMethods}
                        cx="50%"
                        cy="50%"
                        innerRadius={42}
                        outerRadius={70}
                        dataKey="total"
                        nameKey="method"
                      >
                        {paymentMethods.map((entry, idx) => (
                          <Cell key={entry.method} fill={METHOD_COLORS[idx % METHOD_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatCurrency(Number(val), displayCurrency)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5">
                  {paymentMethods.map((m, idx) => (
                    <div key={m.method} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 capitalize text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: METHOD_COLORS[idx % METHOD_COLORS.length] }}
                        />
                        <span>{m.method}</span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(m.total, displayCurrency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
