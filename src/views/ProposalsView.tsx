import { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Edit2,
  Eye,
  FileSignature,
  Plus,
  Receipt,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  convertProposalToInvoice,
  convertProposalToProject,
  deleteProposal,
  getProposalItems,
  updateProposalStatus,
} from '@/lib/firestore-service';
import { downloadProposalPdf } from '@/lib/pdf-generator';
import { formatCurrency, formatShortDate } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Proposal, ProposalItem, ProposalStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusLabel } from '@/components/ui/status-label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ProposalModal } from '@/components/modals/ProposalModal';

export function ProposalsView() {
  const { user, profile, clients, proposals, setActiveSection } = useWorkspace();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [deletingProposal, setDeletingProposal] = useState<Proposal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [previewProposal, setPreviewProposal] = useState<Proposal | null>(null);
  const [previewItems, setPreviewItems] = useState<ProposalItem[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const clientsById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const filteredProposals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      const cName = clientsById.get(p.clientId)?.name.toLowerCase() || '';
      return (
        p.title.toLowerCase().includes(q) ||
        p.proposalNumber.toLowerCase().includes(q) ||
        cName.includes(q)
      );
    });
  }, [proposals, statusFilter, search, clientsById]);

  const openPreview = async (proposal: Proposal) => {
    if (!user) return;
    setPreviewProposal(proposal);
    setLoadingPreview(true);
    try {
      const items = await getProposalItems(user.uid, proposal.id);
      setPreviewItems(items);
    } catch {
      setPreviewItems([]);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadPdf = async (proposal: Proposal) => {
    if (!user || !profile) return;
    try {
      const items = await getProposalItems(user.uid, proposal.id);
      downloadProposalPdf(proposal, items, clientsById.get(proposal.clientId), profile);
      toast.success(`Downloaded ${proposal.proposalNumber}.pdf`);
    } catch {
      toast.error('Failed to generate proposal PDF.');
    }
  };

  const handleStatusChange = async (proposal: Proposal, nextStatus: ProposalStatus) => {
    if (!user) return;
    try {
      await updateProposalStatus(user.uid, proposal, nextStatus);
      if (previewProposal?.id === proposal.id) {
        setPreviewProposal({ ...proposal, status: nextStatus });
      }
      toast.success(`Proposal marked as ${nextStatus}`);
    } catch {
      toast.error('Failed to update proposal status.');
    }
  };

  const handleConvertProject = async (proposal: Proposal) => {
    if (!user) return;
    try {
      await convertProposalToProject(user.uid, proposal);
      toast.success('Project created from proposal');
      setActiveSection('projects');
    } catch {
      toast.error('Failed to convert proposal to project.');
    }
  };

  const handleConvertInvoice = async (proposal: Proposal) => {
    if (!user || !profile) return;
    try {
      const items = await getProposalItems(user.uid, proposal.id);
      await convertProposalToInvoice(user.uid, proposal, items, profile);
      toast.success('Invoice created from proposal');
      setActiveSection('invoices');
    } catch {
      toast.error('Failed to convert proposal to invoice.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deletingProposal) return;
    setDeleting(true);
    try {
      await deleteProposal(user.uid, deletingProposal);
      toast.success(`Deleted ${deletingProposal.proposalNumber}`);
      if (previewProposal?.id === deletingProposal.id) setPreviewProposal(null);
      setDeletingProposal(null);
    } catch {
      toast.error('Failed to delete proposal.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search proposals or clients..."
              className="pl-9"
            />
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'draft', 'sent', 'accepted', 'rejected', 'expired'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={() => {
            setEditingProposal(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Proposal
        </Button>
      </div>

      {proposals.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="No proposals yet"
          description="Draft scope-of-work proposals with itemized pricing, terms, and instant studio-branded PDF downloads."
          actionLabel="Create First Proposal"
          onAction={() => {
            setEditingProposal(null);
            setModalOpen(true);
          }}
        />
      ) : filteredProposals.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching proposals"
          description="Clear your search query or status filter to view all proposals."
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
                <TableHead>Number</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProposals.map((proposal) => {
                const client = clientsById.get(proposal.clientId);
                return (
                  <TableRow key={proposal.id}>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {proposal.proposalNumber}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => void openPreview(proposal)}
                        className="font-medium text-slate-900 hover:text-[#2563EB] text-left cursor-pointer"
                      >
                        {proposal.title}
                      </button>
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">{client?.name || 'Client'}</TableCell>
                    <TableCell className="text-xs text-slate-500 tabular-nums">
                      {formatShortDate(proposal.expirationDate)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(proposal.totalAmount, proposal.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={proposal.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Preview ${proposal.proposalNumber}`}
                          onClick={() => void openPreview(proposal)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Download PDF ${proposal.proposalNumber}`}
                          onClick={() => void handleDownloadPdf(proposal)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${proposal.proposalNumber}`}
                          onClick={() => {
                            setEditingProposal(proposal);
                            setModalOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${proposal.proposalNumber}`}
                          className="text-slate-400 hover:text-[#DC2626]"
                          onClick={() => setDeletingProposal(proposal)}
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

      {/* Proposal Live Preview Drawer */}
      <Sheet open={Boolean(previewProposal)} onOpenChange={(o) => !o && setPreviewProposal(null)}>
        <SheetContent className="sm:max-w-2xl">
          {previewProposal && (
            <div className="space-y-6">
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-500">
                    {previewProposal.proposalNumber}
                  </span>
                  <StatusLabel status={previewProposal.status} />
                </div>
                <SheetTitle>{previewProposal.title}</SheetTitle>
                <SheetDescription>
                  Prepared for {clientsById.get(previewProposal.clientId)?.name || 'Client'} · Expires{' '}
                  {formatShortDate(previewProposal.expirationDate)}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-wrap items-center gap-2 border-y border-slate-100 py-3">
                <Button size="sm" onClick={() => void handleDownloadPdf(previewProposal)}>
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
                {previewProposal.status === 'draft' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleStatusChange(previewProposal, 'sent')}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark Sent
                  </Button>
                )}
                {(previewProposal.status === 'draft' || previewProposal.status === 'sent') && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-[#16A34A]"
                    onClick={() => void handleStatusChange(previewProposal, 'accepted')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Accepted
                  </Button>
                )}
                {previewProposal.status === 'accepted' && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleConvertProject(previewProposal)}
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      Convert to Project
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleConvertInvoice(previewProposal)}
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Create Invoice
                    </Button>
                  </>
                )}
              </div>

              {/* Branded Document Sheet Preview */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-sm">
                <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-display font-bold text-[#172554] text-base">
                      {profile?.studioName || profile?.fullName}
                    </p>
                    <p className="text-xs text-slate-500">{profile?.studioEmail || profile?.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-semibold text-[#2563EB]">PROPOSAL</p>
                    <p className="font-mono text-xs text-slate-500">{previewProposal.proposalNumber}</p>
                  </div>
                </div>

                {previewProposal.scopeOfWork && (
                  <div className="space-y-1">
                    <h4 className="font-display text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Scope of Work
                    </h4>
                    <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {previewProposal.scopeOfWork}
                    </p>
                  </div>
                )}

                {previewProposal.deliverables && previewProposal.deliverables.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="font-display text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Deliverables
                    </h4>
                    <ul className="list-disc pl-5 space-y-1 text-slate-700">
                      {previewProposal.deliverables.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {previewProposal.timeline && (
                  <div className="space-y-1">
                    <h4 className="font-display text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Timeline
                    </h4>
                    <p className="text-slate-700">{previewProposal.timeline}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="font-display text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Pricing Breakdown
                  </h4>
                  {loadingPreview ? (
                    <p className="text-xs text-slate-400">Loading items...</p>
                  ) : (
                    <div className="rounded-lg border border-slate-200 overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="text-left px-3 py-2 font-medium">Description</th>
                            <th className="text-right px-3 py-2 font-medium">Qty</th>
                            <th className="text-right px-3 py-2 font-medium">Rate</th>
                            <th className="text-right px-3 py-2 font-medium">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {previewItems.map((it) => (
                            <tr key={it.id}>
                              <td className="px-3 py-2 text-slate-800">{it.description}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">{it.quantity}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {formatCurrency(it.unitPrice, previewProposal.currency)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums font-medium">
                                {formatCurrency(it.lineTotal, previewProposal.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-slate-50 border-t border-slate-200">
                          <tr>
                            <td colSpan={3} className="px-3 py-2.5 text-right font-semibold text-slate-700">
                              Estimated Total
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-[#172554]">
                              {formatCurrency(previewProposal.totalAmount, previewProposal.currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>

                {previewProposal.terms && (
                  <div className="space-y-1 border-t border-slate-100 pt-3">
                    <h4 className="font-display text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Terms
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {previewProposal.terms}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ProposalModal open={modalOpen} onOpenChange={setModalOpen} proposal={editingProposal} />
      <ConfirmDialog
        open={Boolean(deletingProposal)}
        onOpenChange={(o) => !o && setDeletingProposal(null)}
        title={`Delete ${deletingProposal?.proposalNumber}?`}
        description="This permanently deletes the proposal and its pricing line items."
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
