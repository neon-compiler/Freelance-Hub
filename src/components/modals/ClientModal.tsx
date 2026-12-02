import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { clientSchema, type ClientFormValues } from '@/lib/schemas';
import { saveClient } from '@/lib/firestore-service';
import { SUPPORTED_CURRENCIES } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Client } from '@/types';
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

interface ClientModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client | null;
}

export function ClientModal({ open, onOpenChange, client }: ClientModalProps) {
  const { user, profile } = useWorkspace();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema) as never,
    defaultValues: {
      name: '',
      company: '',
      email: '',
      phone: '',
      address: '',
      currency: profile?.defaultCurrency || 'USD',
      status: 'active',
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: client?.name || '',
        company: client?.company || '',
        email: client?.email || '',
        phone: client?.phone || '',
        address: client?.address || '',
        currency: client?.currency || profile?.defaultCurrency || 'USD',
        status: client?.status || 'active',
        notes: client?.notes || '',
      });
    }
  }, [open, client, profile?.defaultCurrency, reset]);

  const currency = watch('currency');
  const status = watch('status');

  const onSubmit = async (values: ClientFormValues) => {
    if (!user) return;
    try {
      await saveClient(user.uid, values, client?.id);
      toast.success(client ? 'Client updated' : 'Client added');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save client. Please check your inputs.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{client ? 'Edit Client' : 'New Client'}</DialogTitle>
          <DialogDescription>
            Store contact details, billing currency, and relationship status.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="client-name">Contact Name *</Label>
              <Input id="client-name" placeholder="Elena Vance" {...register('name')} />
              {errors.name && <p className="text-xs text-[#DC2626]">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-company">Company</Label>
              <Input id="client-company" placeholder="Northstar Logistics" {...register('company')} />
              {errors.company && <p className="text-xs text-[#DC2626]">{errors.company.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="client-email">Email *</Label>
              <Input id="client-email" type="email" placeholder="elena@company.com" {...register('email')} />
              {errors.email && <p className="text-xs text-[#DC2626]">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-phone">Phone</Label>
              <Input id="client-phone" placeholder="+1 (415) 555-0142" {...register('phone')} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Preferred Currency</Label>
              <Select value={currency} onValueChange={(v) => setValue('currency', v, { shouldValidate: true })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) => setValue('status', v as ClientFormValues['status'], { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="lead">Lead</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-address">Billing Address</Label>
            <Input id="client-address" placeholder="450 Mission St, San Francisco, CA" {...register('address')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-notes">Notes</Label>
            <Textarea id="client-notes" rows={3} placeholder="Engagement scope, billing preferences..." {...register('notes')} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : client ? 'Save Changes' : 'Add Client'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
