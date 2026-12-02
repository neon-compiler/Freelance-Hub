import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { paymentSchema, type PaymentFormValues } from '@/lib/schemas';
import { recordPayment } from '@/lib/firestore-service';
import { formatCurrency, getTodayISO, roundMoney } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Invoice } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultInvoice?: Invoice | null;
}

export function PaymentModal({ open, onOpenChange, defaultInvoice }: PaymentModalProps) {
  const { user, invoices, clients } = useWorkspace();
  const today = getTodayISO();

  const unpaidInvoices = invoices.filter((inv) => inv.status !== 'paid' && inv.totalAmount - inv.amountPaid > 0.009);
  const clientsById = new Map(clients.map((c) => [c.id, c]));

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema) as never,
    defaultValues: {
      invoiceId: defaultInvoice?.id || '',
      amount: 0,
      paymentDate: today,
      method: 'bank_transfer',
      reference: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    const targetInv = defaultInvoice || unpaidInvoices[0];
    const remaining = targetInv ? roundMoney(Math.max(0, targetInv.totalAmount - targetInv.amountPaid)) : 0;
    reset({
      invoiceId: targetInv?.id || '',
      amount: remaining,
      paymentDate: today,
      method: 'bank_transfer',
      reference: '',
      notes: '',
    });
  }, [open, defaultInvoice, reset, today]);

  const invoiceId = watch('invoiceId');
  const method = watch('method');
  const selectedInvoice = invoices.find((i) => i.id === invoiceId);
  const maxRemaining = selectedInvoice ? roundMoney(Math.max(0, selectedInvoice.totalAmount - selectedInvoice.amountPaid)) : 0;

  const onSubmit = async (values: PaymentFormValues) => {
    if (!user || !selectedInvoice) return;
    if (values.amount > maxRemaining + 0.01) {
      toast.error(`Payment exceeds remaining balance (${formatCurrency(maxRemaining, selectedInvoice.currency)})`);
      return;
    }
    try {
      await recordPayment(user.uid, selectedInvoice, values);
      toast.success('Payment recorded');
      onOpenChange(false);
    } catch {
      toast.error('Failed to record payment.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Log a full or partial payment against an open invoice.
          </DialogDescription>
        </DialogHeader>

        {unpaidInvoices.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            All existing invoices are already paid in full.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Invoice *</Label>
              <Select
                value={invoiceId}
                onValueChange={(v) => {
                  setValue('invoiceId', v, { shouldValidate: true });
                  const inv = invoices.find((i) => i.id === v);
                  if (inv) {
                    setValue('amount', roundMoney(Math.max(0, inv.totalAmount - inv.amountPaid)));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select invoice" />
                </SelectTrigger>
                <SelectContent>
                  {unpaidInvoices.map((inv) => {
                    const cName = clientsById.get(inv.clientId)?.name || 'Client';
                    const rem = Math.max(0, inv.totalAmount - inv.amountPaid);
                    return (
                      <SelectItem key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} · {cName} ({formatCurrency(rem, inv.currency)} due)
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {errors.invoiceId && <p className="text-xs text-[#DC2626]">{errors.invoiceId.message}</p>}
            </div>

            {selectedInvoice && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-500">Remaining Balance</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatCurrency(maxRemaining, selectedInvoice.currency)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pay-amount">Amount ({selectedInvoice?.currency || 'USD'}) *</Label>
                <Input id="pay-amount" type="number" step="0.01" min="0.01" {...register('amount')} />
                {errors.amount && <p className="text-xs text-[#DC2626]">{errors.amount.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-date">Payment Date *</Label>
                <Input id="pay-date" type="date" {...register('paymentDate')} />
                {errors.paymentDate && <p className="text-xs text-[#DC2626]">{errors.paymentDate.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={method}
                  onValueChange={(v) => setValue('method', v as PaymentFormValues['method'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="stripe">Stripe</SelectItem>
                    <SelectItem value="paypal">PayPal</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-ref">Reference / Transaction ID</Label>
                <Input id="pay-ref" placeholder="ACH-90412" {...register('reference')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-notes">Notes</Label>
              <Textarea id="pay-notes" rows={2} placeholder="Deposit or milestone settlement note..." {...register('notes')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Recording...' : 'Record Payment'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
