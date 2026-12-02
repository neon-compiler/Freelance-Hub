import { useMemo, useState } from 'react';
import { CreditCard, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deletePayment } from '@/lib/firestore-service';
import { formatCurrency, formatShortDate } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Payment } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { PaymentModal } from '@/components/modals/PaymentModal';

export function PaymentsView() {
  const { user, clients, invoices, payments } = useWorkspace();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const clientsById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const invoicesById = useMemo(() => new Map(invoices.map((i) => [i.id, i])), [invoices]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      if (!q) return true;
      const clientName = clientsById.get(p.clientId)?.name.toLowerCase() || '';
      const invNum = invoicesById.get(p.invoiceId)?.invoiceNumber.toLowerCase() || '';
      return (
        clientName.includes(q) ||
        invNum.includes(q) ||
        (p.reference || '').toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, search, clientsById, invoicesById]);

  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    filteredPayments.forEach((p) => {
      map.set(p.currency, (map.get(p.currency) || 0) + p.amount);
    });
    return Array.from(map.entries());
  }, [filteredPayments]);

  const handleConfirmDelete = async () => {
    if (!user || !deletingPayment) return;
    setDeleting(true);
    try {
      await deletePayment(user.uid, deletingPayment, invoicesById.get(deletingPayment.invoiceId));
      toast.success('Payment removed and invoice balance updated');
      setDeletingPayment(null);
    } catch {
      toast.error('Failed to remove payment.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Totals Summary */}
      {totalsByCurrency.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {totalsByCurrency.map(([cur, amt]) => (
            <div key={cur} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Collected ({cur})</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#16A34A]">
                {formatCurrency(amt, cur)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, invoice #, ref..."
              className="pl-9"
            />
          </div>
          <Select value={methodFilter} onValueChange={setMethodFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All methods" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Methods</SelectItem>
              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="stripe">Stripe</SelectItem>
              <SelectItem value="paypal">PayPal</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded yet"
          description="Record partial or full client payments against open invoices to automatically reconcile balances."
          actionLabel="Record First Payment"
          onAction={() => setModalOpen(true)}
        />
      ) : filteredPayments.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching payments"
          description="Adjust your search or method filter."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setMethodFilter('all');
          }}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Invoice #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.map((pay) => {
                const client = clientsById.get(pay.clientId);
                const invoice = invoicesById.get(pay.invoiceId);
                return (
                  <TableRow key={pay.id}>
                    <TableCell className="text-xs text-slate-600 tabular-nums">
                      {formatShortDate(pay.paymentDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-700">
                      {invoice?.invoiceNumber || 'Invoice'}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{client?.name || 'Client'}</TableCell>
                    <TableCell className="capitalize text-sm">{pay.method.replace('_', ' ')}</TableCell>
                    <TableCell className="font-mono text-xs text-slate-500">
                      {pay.reference || '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                      {formatCurrency(pay.amount, pay.currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete payment"
                        className="text-slate-400 hover:text-[#DC2626]"
                        onClick={() => setDeletingPayment(pay)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <PaymentModal open={modalOpen} onOpenChange={setModalOpen} />
      <ConfirmDialog
        open={Boolean(deletingPayment)}
        onOpenChange={(o) => !o && setDeletingPayment(null)}
        title="Remove Payment Record?"
        description="Removing this payment will automatically restore the open balance on the linked invoice."
        confirmLabel="Remove Payment"
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
