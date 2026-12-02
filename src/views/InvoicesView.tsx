import { useMemo, useState } from 'react';
import {
  CreditCard,
  Download,
  Edit2,
  Eye,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { deleteInvoice, getInvoiceItems } from '@/lib/firestore-service';
import { downloadInvoicePdf } from '@/lib/pdf-generator';
import { formatCurrency, formatShortDate } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Invoice, InvoiceItem } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusLabel } from '@/components/ui/status-label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { InvoiceModal } from '@/components/modals/InvoiceModal';
import { PaymentModal } from '@/components/modals/PaymentModal';

export function InvoicesView() {
  const { user, profile, clients, invoices } = useWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);

  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewItems, setPreviewItems] = useState<InvoiceItem[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const clientsById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const cName = clientsById.get(inv.clientId)?.name.toLowerCase() || '';
      return inv.invoiceNumber.toLowerCase().includes(q) || cName.includes(q);
    });
  }, [invoices, statusFilter, search, clientsById]);

  const openPreview = async (invoice: Invoice) => {
    if (!user) return;
    setPreviewInvoice(invoice);
    setLoadingPreview(true);
    try {
      const items = await getInvoiceItems(user.uid, invoice.id);
      setPreviewItems(items);
    } catch {
      setPreviewItems([]);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadPdf = async (invoice: Invoice) => {
    if (!user || !profile) return;
    try {
      const items = await getInvoiceItems(user.uid, invoice.id);
      downloadInvoicePdf(invoice, items, clientsById.get(invoice.clientId), profile);
      toast.success(`Downloaded ${invoice.invoiceNumber}.pdf`);
    } catch {
      toast.error('Failed to generate invoice PDF.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deletingInvoice) return;
    setDeleting(true);
    try {
      await deleteInvoice(user.uid, deletingInvoice);
      toast.success(`Deleted ${deletingInvoice.invoiceNumber}`);
      if (previewInvoice?.id === deletingInvoice.id) setPreviewInvoice(null);
      setDeletingInvoice(null);
    } catch {
      toast.error('Failed to delete invoice.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or client..."
              className="pl-9"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unpaid', label: 'Unpaid' },
                { id: 'partially_paid', label: 'Partially Paid' },
                { id: 'paid', label: 'Paid' },
                { id: 'overdue', label: 'Overdue' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === s.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={() => {
            setEditingInvoice(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Invoice
        </Button>
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No invoices issued yet"
          description="Create itemized invoices with tax calculations, due dates, payment tracking, and downloadable studio-branded PDFs."
          actionLabel="Create First Invoice"
          onAction={() => {
            setEditingInvoice(null);
            setModalOpen(true);
          }}
        />
      ) : filteredInvoices.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching invoices"
          description="Adjust your search or status filter to see your invoices."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('all');
          }}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInvoices.map((inv) => {
                const client = clientsById.get(inv.clientId);
                const balance = Math.max(0, inv.totalAmount - inv.amountPaid);
                return (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => void openPreview(inv)}
                        className="font-mono text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        {inv.invoiceNumber}
                      </button>
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{client?.name || 'Client'}</TableCell>
                    <TableCell className="text-xs text-slate-500 tabular-nums">
                      {formatShortDate(inv.issueDate)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 tabular-nums">
                      {formatShortDate(inv.dueDate)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-medium">
                      {formatCurrency(inv.totalAmount, inv.currency)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(balance, inv.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={inv.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {inv.status !== 'paid' && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => {
                              setPaymentInvoice(inv);
                              setPaymentModalOpen(true);
                            }}
                          >
                            <CreditCard className="h-3 w-3" />
                            Pay
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Preview ${inv.invoiceNumber}`}
                          onClick={() => void openPreview(inv)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Download PDF ${inv.invoiceNumber}`}
                          onClick={() => void handleDownloadPdf(inv)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${inv.invoiceNumber}`}
                          onClick={() => {
                            setEditingInvoice(inv);
                            setModalOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${inv.invoiceNumber}`}
                          className="text-slate-400 hover:text-[#DC2626]"
                          onClick={() => setDeletingInvoice(inv)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Invoice Live Preview Drawer */}
      <Sheet open={Boolean(previewInvoice)} onOpenChange={(o) => !o && setPreviewInvoice(null)}>
        <SheetContent className="sm:max-w-2xl">
          {previewInvoice && (
            <div className="space-y-6">
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-500">
                    {previewInvoice.invoiceNumber}
                  </span>
                  <StatusLabel status={previewInvoice.status} />
                </div>
                <SheetTitle>
                  Invoice for {clientsById.get(previewInvoice.clientId)?.name || 'Client'}
                </SheetTitle>
                <SheetDescription>
                  Issued {formatShortDate(previewInvoice.issueDate)} · Due{' '}
                  {formatShortDate(previewInvoice.dueDate)}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-wrap items-center gap-2 border-y border-slate-100 py-3">
                <Button size="sm" onClick={() => void handleDownloadPdf(previewInvoice)}>
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
                {previewInvoice.status !== 'paid' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPaymentInvoice(previewInvoice);
                      setPaymentModalOpen(true);
                    }}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Record Payment
                  </Button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-sm">
                <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-display font-bold text-[#172554] text-base">
                      {profile?.studioName || profile?.fullName}
                    </p>
                    <p className="text-xs text-slate-500">{profile?.studioEmail || profile?.email}</p>
                    {profile?.studioAddress && (
                      <p className="text-xs text-slate-500">{profile.studioAddress}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-semibold text-[#2563EB]">INVOICE</p>
                    <p className="font-mono text-xs text-slate-700">{previewInvoice.invoiceNumber}</p>
                  </div>
                </div>

                {loadingPreview ? (
                  <p className="text-xs text-slate-400">Loading line items...</p>
                ) : (
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">Description</th>
                          <th className="text-right px-3 py-2 font-medium">Qty</th>
                          <th className="text-right px-3 py-2 font-medium">Rate</th>
                          <th className="text-right px-3 py-2 font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewItems.map((it) => (
                          <tr key={it.id}>
                            <td className="px-3 py-2 text-slate-800">{it.description}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{it.quantity}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              {formatCurrency(it.unitPrice, previewInvoice.currency)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                              {formatCurrency(it.lineTotal, previewInvoice.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-col items-end space-y-1.5 text-xs pt-2">
                  <div className="flex justify-between w-56 text-slate-500">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {formatCurrency(previewInvoice.subtotal, previewInvoice.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between w-56 text-slate-500">
                    <span>Tax ({previewInvoice.taxRate}%)</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {formatCurrency(previewInvoice.taxAmount, previewInvoice.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between w-56 text-slate-700 font-semibold">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(previewInvoice.totalAmount, previewInvoice.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between w-56 text-[#16A34A]">
                    <span>Paid</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(previewInvoice.amountPaid, previewInvoice.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between w-56 pt-1.5 border-t border-slate-200 text-sm font-bold text-[#172554]">
                    <span>Balance Due</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(
                        Math.max(0, previewInvoice.totalAmount - previewInvoice.amountPaid),
                        previewInvoice.currency
                      )}
                    </span>
                  </div>
                </div>

                {previewInvoice.notes && (
                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-xs font-medium text-slate-500 mb-1">Notes & Payment Instructions</p>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap">{previewInvoice.notes}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <InvoiceModal open={modalOpen} onOpenChange={setModalOpen} invoice={editingInvoice} />
      <PaymentModal
        open={paymentModalOpen}
        onOpenChange={setPaymentModalOpen}
        defaultInvoice={paymentInvoice}
      />
      <ConfirmDialog
        open={Boolean(deletingInvoice)}
        onOpenChange={(o) => !o && setDeletingInvoice(null)}
        title={`Delete ${deletingInvoice?.invoiceNumber}?`}
        description="This deletes the invoice, its line items, and any associated payment records."
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
