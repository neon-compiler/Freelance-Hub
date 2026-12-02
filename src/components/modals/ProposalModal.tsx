import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { proposalSchema, type ProposalFormValues } from '@/lib/schemas';
import { getProposalItems, saveProposal } from '@/lib/firestore-service';
import { addDaysISO, formatCurrency, getTodayISO, roundMoney, SUPPORTED_CURRENCIES } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Proposal } from '@/types';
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

interface ProposalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal?: Proposal | null;
  defaultClientId?: string;
}

export function ProposalModal({ open, onOpenChange, proposal, defaultClientId }: ProposalModalProps) {
  const { user, profile, clients, proposals } = useWorkspace();
  const [loadingItems, setLoadingItems] = useState(false);
  const today = getTodayISO();

  const nextProposalNum = `PROP-${new Date().getFullYear()}-${String(proposals.length + 1).padStart(2, '0')}`;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalSchema) as never,
    defaultValues: {
      clientId: defaultClientId || '',
      proposalNumber: nextProposalNum,
      title: '',
      scopeOfWork: '',
      deliverablesText: '',
      timeline: '4 weeks',
      terms: profile?.defaultTerms || '50% upfront upon approval, 50% upon final delivery.',
      currency: profile?.defaultCurrency || 'USD',
      expirationDate: addDaysISO(today, 21),
      status: 'draft',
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
      const initialClient = proposal?.clientId || defaultClientId || clients[0]?.id || '';
      const matchedClient = clients.find((c) => c.id === initialClient);

      if (proposal) {
        setLoadingItems(true);
        try {
          const existingItems = await getProposalItems(user.uid, proposal.id);
          if (!active) return;
          reset({
            clientId: proposal.clientId,
            proposalNumber: proposal.proposalNumber,
            title: proposal.title,
            scopeOfWork: proposal.scopeOfWork || '',
            deliverablesText: (proposal.deliverables || []).join('\n'),
            timeline: proposal.timeline || '',
            terms: proposal.terms || '',
            currency: proposal.currency,
            expirationDate: proposal.expirationDate,
            status: proposal.status,
            items:
              existingItems.length > 0
                ? existingItems.map((it) => ({
                    description: it.description,
                    quantity: it.quantity,
                    unitPrice: it.unitPrice,
                  }))
                : [{ description: proposal.title, quantity: 1, unitPrice: proposal.totalAmount }],
          });
        } finally {
          if (active) setLoadingItems(false);
        }
      } else {
        reset({
          clientId: initialClient,
          proposalNumber: nextProposalNum,
          title: '',
          scopeOfWork: '',
          deliverablesText: '',
          timeline: '4 weeks',
          terms: profile?.defaultTerms || '50% upfront upon approval, 50% upon final delivery.',
          currency: matchedClient?.currency || profile?.defaultCurrency || 'USD',
          expirationDate: addDaysISO(today, 21),
          status: 'draft',
          items: [{ description: '', quantity: 1, unitPrice: 0 }],
        });
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [open, user, proposal, defaultClientId, clients, profile, reset, today, nextProposalNum]);

  const clientId = watch('clientId');
  const currency = watch('currency');
  const status = watch('status');
  const watchedItems = watch('items');

  const computedTotal = roundMoney(
    (watchedItems || []).reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const p = Number(item.unitPrice) || 0;
      return sum + q * p;
    }, 0)
  );

  const isLocked = proposal ? proposal.status === 'accepted' || proposal.status === 'rejected' : false;

  const onSubmit = async (values: ProposalFormValues) => {
    if (!user) return;
    try {
      await saveProposal(user.uid, values, proposal?.id);
      toast.success(proposal ? 'Proposal updated' : 'Proposal created');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save proposal.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{proposal ? `Edit Proposal ${proposal.proposalNumber}` : 'New Proposal'}</DialogTitle>
          <DialogDescription>
            Define scope, deliverables, timeline, and itemized pricing for client approval.
          </DialogDescription>
        </DialogHeader>

        {clients.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Please add a client first before creating a proposal.
          </div>
        ) : loadingItems ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading proposal line items...</div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {isLocked && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                This proposal is marked as {proposal?.status}. Scope and pricing are locked to preserve the client agreement.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prop-title">Proposal Title *</Label>
                <Input id="prop-title" disabled={isLocked} placeholder="Brand & Web Application Redesign" {...register('title')} />
                {errors.title && <p className="text-xs text-[#DC2626]">{errors.title.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prop-num">Proposal # *</Label>
                <Input id="prop-num" disabled={isLocked} {...register('proposalNumber')} />
                {errors.proposalNumber && <p className="text-xs text-[#DC2626]">{errors.proposalNumber.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Client *</Label>
                <Select
                  disabled={isLocked}
                  value={clientId}
                  onValueChange={(v) => {
                    setValue('clientId', v, { shouldValidate: true });
                    const c = clients.find((item) => item.id === v);
                    if (c && !proposal) setValue('currency', c.currency);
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
              </div>

              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select disabled={isLocked} value={currency} onValueChange={(v) => setValue('currency', v)}>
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
                <Label>Status</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setValue('status', v as ProposalFormValues['status'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="sent">Sent</SelectItem>
                    <SelectItem value="accepted">Accepted</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="prop-timeline">Estimated Timeline</Label>
                <Input id="prop-timeline" disabled={isLocked} placeholder="4 weeks across 2 milestones" {...register('timeline')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prop-exp">Expiration Date *</Label>
                <Input id="prop-exp" disabled={isLocked} type="date" {...register('expirationDate')} />
                {errors.expirationDate && <p className="text-xs text-[#DC2626]">{errors.expirationDate.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-scope">Scope of Work</Label>
              <Textarea
                id="prop-scope"
                disabled={isLocked}
                rows={3}
                placeholder="Describe objectives, architecture, and project boundaries..."
                {...register('scopeOfWork')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-deliv">Deliverables (one per line)</Label>
              <Textarea
                id="prop-deliv"
                disabled={isLocked}
                rows={3}
                placeholder={'Interactive Figma prototype\nResponsive web application\nQA & launch handoff'}
                {...register('deliverablesText')}
              />
            </div>

            {/* Pricing Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>Pricing Breakdown *</Label>
                {!isLocked && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Item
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
                          disabled={isLocked}
                          placeholder="Service or milestone description"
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
                          disabled={isLocked}
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="Qty"
                          {...register(`items.${index}.quantity`)}
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <Input
                          disabled={isLocked}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Price"
                          {...register(`items.${index}.unitPrice`)}
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1.5 h-9">
                        <span className="text-xs font-mono tabular-nums font-medium text-slate-700 truncate">
                          {formatCurrency(lineTotal, currency)}
                        </span>
                        {!isLocked && fields.length > 1 && (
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
                {errors.items?.root && (
                  <p className="text-xs text-[#DC2626]">{errors.items.root.message}</p>
                )}

                <div className="flex items-center justify-end pt-2 border-t border-slate-200">
                  <div className="text-right">
                    <span className="text-xs text-slate-500 mr-3">Estimated Proposal Total</span>
                    <span className="font-mono tabular-nums text-base font-bold text-[#172554]">
                      {formatCurrency(computedTotal, currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-terms">Terms & Conditions</Label>
              <Textarea id="prop-terms" disabled={isLocked} rows={2} {...register('terms')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isLocked}>
                {isSubmitting ? 'Saving...' : proposal ? 'Save Proposal' : 'Create Proposal'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
