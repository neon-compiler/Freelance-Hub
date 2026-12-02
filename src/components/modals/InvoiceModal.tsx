import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { invoiceSchema, type InvoiceFormValues } from '@/lib/schemas';
import { getInvoiceItems, saveInvoice } from '@/lib/firestore-service';
import { addDaysISO, formatCurrency, getTodayISO, roundMoney, SUPPORTED_CURRENCIES } from '@/lib/utils';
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

interface InvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice?: Invoice | null;
  defaultClientId?: string;
}

export function InvoiceModal({ open, onOpenChange, invoice, defaultClientId }: InvoiceModalProps) {
  const { user, profile, clients, projects, invoices } = useWorkspace();
  const [loadingItems, setLoadingItems] = useState(false);
  const today = getTodayISO();

  const prefix = profile?.invoicePrefix || 'INV';
  const nextInvoiceNum = `${prefix}-${1001 + invoices.length}`;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema) as never,
    defaultValues: {
      clientId: defaultClientId || '',
      projectId: '',
      invoiceNumber: nextInvoiceNum,
      issueDate: today,
      dueDate: addDaysISO(today, 14),
      currency: profile?.defaultCurrency || 'USD',
      taxRate: profile?.defaultTaxRate ?? 0,
      notes: profile?.defaultTerms || '',
      items: [{ description: '', quantity: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  useEffect(() => {
    if (!open || !user) return;
    let active = true;

    const hydrate = async () => {
      const initialClient = invoice?.clientId || defaultClientId || clients[0]?.id || '';
      const matchedClient = clients.find((c) => c.id === initialClient);

      if (invoice) {
        setLoadingItems(true);
        try {
          const existingItems = await getInvoiceItems(user.uid, invoice.id);
          if (!active) return;
          reset({
            clientId: invoice.clientId,
            projectId: invoice.projectId || '',
            invoiceNumber: invoice.invoiceNumber,
            issueDate: invoice.issueDate,
            dueDate: invoice.dueDate,
            currency: invoice.currency,
            taxRate: invoice.taxRate,
            notes: invoice.notes || '',
            items:
              existingItems.length > 0
                ? existingItems.map((it) => ({
                    description: it.description,
                    quantity: it.quantity,
                    unitPrice: it.unitPrice,
                  }))
                : [{ description: 'Services Rendered', quantity: 1, unitPrice: invoice.subtotal }],
          });
        } finally {
          if (active) setLoadingItems(false);
        }
      } else {
        reset({
          clientId: initialClient,
          projectId: '',
          invoiceNumber: nextInvoiceNum,
          issueDate: today,
          dueDate: addDaysISO(today, 14),
          currency: matchedClient?.currency || profile?.defaultCurrency || 'USD',
          taxRate: profile?.defaultTaxRate ?? 0,
          notes: profile?.defaultTerms || '',
          items: [{ description: '', quantity: 1, unitPrice: 0 }],
        });
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [open, user, invoice, defaultClientId, clients, profile, reset, today, nextInvoiceNum]);

  const clientId = watch('clientId');
  const projectId = watch('projectId');
  const currency = watch('currency');
  const taxRate = watch('taxRate');
  const watchedItems = watch('items');

  const clientProjects = projects.filter((p) => p.clientId === clientId);

  const subtotal = roundMoney(
    (watchedItems || []).reduce((sum, item) => {
      return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    }, 0)
  );
  const taxAmount = roundMoney((subtotal * (Number(taxRate) || 0)) / 100);
  const grandTotal = roundMoney(subtotal + taxAmount);

  const isPaidLocked = invoice?.status === 'paid';

  const onSubmit = async (values: InvoiceFormValues) => {
    if (!user) return;
    try {
      await saveInvoice(user.uid, values, invoice || undefined);
      toast.success(invoice ? 'Invoice updated' : 'Invoice created');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save invoice.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{invoice ? `Edit Invoice ${invoice.invoiceNumber}` : 'New Invoice'}</DialogTitle>
          <DialogDescription>
            Itemize deliverables, set tax and due dates, and issue client-ready billing.
          </DialogDescription>
        </DialogHeader>

        {clients.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Please add a client first before creating an invoice.
          </div>
        ) : loadingItems ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading invoice line items...</div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {isPaidLocked && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                This invoice is Paid in full. Line items and totals are locked.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="inv-num">Invoice Number *</Label>
                <Input id="inv-num" disabled={isPaidLocked} {...register('invoiceNumber')} />
                {errors.invoiceNumber && <p className="text-xs text-[#DC2626]">{errors.invoiceNumber.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Client *</Label>
                <Select
                  disabled={isPaidLocked}
                  value={clientId}
                  onValueChange={(v) => {
                    setValue('clientId', v, { shouldValidate: true });
                    setValue('projectId', '');
                    const c = clients.find((item) => item.id === v);
                    if (c && !invoice) setValue('currency', c.currency);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}{c.company ? ` (${c.company})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.clientId && <p className="text-xs text-[#DC2626]">{errors.clientId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Project (Optional)</Label>
                <Select
                  disabled={isPaidLocked}
                  value={projectId || 'none'}
                  onValueChange={(v) => setValue('projectId', v === 'none' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No project linked" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project linked</SelectItem>
                    {clientProjects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="inv-issue">Issue Date *</Label>
                <Input id="inv-issue" disabled={isPaidLocked} type="date" {...register('issueDate')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-due">Due Date *</Label>
                <Input id="inv-due" disabled={isPaidLocked} type="date" {...register('dueDate')} />
              </div>

              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select disabled={isPaidLocked} value={currency} onValueChange={(v) => setValue('currency', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-tax">Tax Rate (%)</Label>
                <Input id="inv-tax" disabled={isPaidLocked} type="number" step="0.1" min="0" max="100" {...register('taxRate')} />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>Line Items *</Label>
                {!isPaidLocked && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Line
                  </Button>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                {fields.map((field, index) => {
                  const qty = Number(watchedItems?.[index]?.quantity) || 0;
                  const price = Number(watchedItems?.[index]?.unitPrice) || 0;
                  const lineTotal = roundMoney(qty * price);
                  return (
                    <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
                      <div className="col-span-12 sm:col-span-6">
                        <Input
                          disabled={isPaidLocked}
                          placeholder="Deliverable or hourly service"
                          {...register(`items.${index}.description`)}
                        />
                        {errors.items?.[index]?.description && (
                          <p className="mt-1 text-[11px] text-[#DC2626]">
                            {errors.items[index]?.description?.message}
                          </p>
                        )}
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Input
                          disabled={isPaidLocked}
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="Qty"
                          {...register(`items.${index}.quantity`)}
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <Input
                          disabled={isPaidLocked}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Rate"
                          {...register(`items.${index}.unitPrice`)}
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1.5 h-9">
                        <span className="text-xs font-mono tabular-nums font-medium text-slate-700 truncate">
                          {formatCurrency(lineTotal, currency)}
                        </span>
                        {!isPaidLocked && fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            aria-label="Remove item"
                            className="p-1 text-slate-400 hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="pt-3 border-t border-slate-200 flex flex-col items-end space-y-1 text-xs">
                  <div className="flex justify-between w-56 text-slate-500">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums text-slate-700">{formatCurrency(subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between w-56 text-slate-500">
                    <span>Tax ({Number(taxRate) || 0}%)</span>
                    <span className="font-mono tabular-nums text-slate-700">{formatCurrency(taxAmount, currency)}</span>
                  </div>
                  <div className="flex justify-between w-56 pt-1 border-t border-slate-200 text-sm font-bold text-[#172554]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatCurrency(grandTotal, currency)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-notes">Payment Instructions & Notes</Label>
              <Textarea id="inv-notes" disabled={isPaidLocked} rows={2} {...register('notes')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isPaidLocked}>
                {isSubmitting ? 'Saving...' : invoice ? 'Save Invoice' : 'Issue Invoice'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
