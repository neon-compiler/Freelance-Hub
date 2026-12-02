import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CreditCard,
  Edit2,
  FileSignature,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { deleteClient } from '@/lib/firestore-service';
import { formatCurrency, formatShortDate } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Client } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusLabel } from '@/components/ui/status-label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ClientModal } from '@/components/modals/ClientModal';
import { ProjectModal } from '@/components/modals/ProjectModal';
import { ProposalModal } from '@/components/modals/ProposalModal';
import { InvoiceModal } from '@/components/modals/InvoiceModal';

export function ClientsView() {
  const {
    user,
    clients,
    projects,
    proposals,
    invoices,
    payments,
    selectedClientId,
    setSelectedClientId,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deletingClient, setDeletingClient] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Quick-create bound to detail client
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter]);

  const handleConfirmDelete = async () => {
    if (!user || !deletingClient) return;
    setDeleting(true);
    try {
      await deleteClient(user.uid, deletingClient);
      toast.success(`Removed ${deletingClient.name}`);
      if (selectedClientId === deletingClient.id) {
        setSelectedClientId(null);
      }
      setDeletingClient(null);
    } catch {
      toast.error('Failed to delete client.');
    } finally {
      setDeleting(false);
    }
  };

  if (selectedClient) {
    const clientProjects = projects.filter((p) => p.clientId === selectedClient.id);
    const clientProposals = proposals.filter((p) => p.clientId === selectedClient.id);
    const clientInvoices = invoices.filter((i) => i.clientId === selectedClient.id);
    const clientPayments = payments.filter((p) => p.clientId === selectedClient.id);
    const totalPaid = clientPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalOutstanding = clientInvoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.amountPaid),
      0
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setSelectedClientId(null)}>
              <ArrowLeft className="h-4 w-4" />
              All Clients
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {selectedClient.name}
                </h2>
                <StatusLabel status={selectedClient.status} />
              </div>
              {selectedClient.company && (
                <p className="text-xs text-slate-500">{selectedClient.company}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingClient(selectedClient);
                setModalOpen(true);
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-[#DC2626] hover:text-[#DC2626]"
              onClick={() => setDeletingClient(selectedClient)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>

        {/* Contact & Summary Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2.5 text-slate-700">
                <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                <span className="truncate">{selectedClient.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                <span>{selectedClient.phone || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700 sm:col-span-2">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                <span>{selectedClient.address || 'No billing address saved'}</span>
              </div>
              {selectedClient.notes && (
                <p className="sm:col-span-2 text-xs text-slate-500 border-t border-slate-100 pt-3 leading-relaxed">
                  {selectedClient.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Financial Summary ({selectedClient.currency})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Total Collected</span>
                <span className="font-mono tabular-nums font-semibold text-[#16A34A]">
                  {formatCurrency(totalPaid, selectedClient.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Open Balance</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatCurrency(totalOutstanding, selectedClient.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm border-t border-slate-100 pt-2.5">
                <span className="text-slate-500">Projects / Invoices</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {clientProjects.length} / {clientInvoices.length}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Linked Records Tabs */}
        <Tabs defaultValue="projects">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="projects">Projects ({clientProjects.length})</TabsTrigger>
              <TabsTrigger value="proposals">Proposals ({clientProposals.length})</TabsTrigger>
              <TabsTrigger value="invoices">Invoices ({clientInvoices.length})</TabsTrigger>
              <TabsTrigger value="payments">Payments ({clientPayments.length})</TabsTrigger>
            </TabsList>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setProjectModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Project
              </Button>
              <Button size="sm" variant="outline" onClick={() => setProposalModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Proposal
              </Button>
              <Button size="sm" onClick={() => setInvoiceModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Invoice
              </Button>
            </div>
          </div>

          <TabsContent value="projects">
            <Card>
              {clientProjects.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No projects linked to {selectedClient.name} yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead className="text-right">Budget</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Progress</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientProjects.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium text-slate-900">{p.name}</TableCell>
                        <TableCell className="tabular-nums text-xs">{formatShortDate(p.deadline)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatCurrency(p.budget, p.currency)}
                        </TableCell>
                        <TableCell>
                          <StatusLabel status={p.status} />
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{p.progress}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="proposals">
            <Card>
              {clientProposals.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No proposals sent to {selectedClient.name} yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Proposal #</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientProposals.map((pr) => (
                      <TableRow key={pr.id}>
                        <TableCell className="font-mono text-xs">{pr.proposalNumber}</TableCell>
                        <TableCell className="font-medium text-slate-900">{pr.title}</TableCell>
                        <TableCell className="tabular-nums text-xs">{formatShortDate(pr.expirationDate)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatCurrency(pr.totalAmount, pr.currency)}
                        </TableCell>
                        <TableCell>
                          <StatusLabel status={pr.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="invoices">
            <Card>
              {clientInvoices.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No invoices issued to {selectedClient.name} yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Issue Date</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientInvoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono text-xs">{inv.invoiceNumber}</TableCell>
                        <TableCell className="tabular-nums text-xs">{formatShortDate(inv.issueDate)}</TableCell>
                        <TableCell className="tabular-nums text-xs">{formatShortDate(inv.dueDate)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatCurrency(inv.totalAmount, inv.currency)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatCurrency(inv.amountPaid, inv.currency)}
                        </TableCell>
                        <TableCell>
                          <StatusLabel status={inv.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card>
              {clientPayments.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No payments recorded for {selectedClient.name} yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientPayments.map((pay) => (
                      <TableRow key={pay.id}>
                        <TableCell className="tabular-nums text-xs">{formatShortDate(pay.paymentDate)}</TableCell>
                        <TableCell className="capitalize">{pay.method.replace('_', ' ')}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-500">{pay.reference || '—'}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums font-semibold text-[#16A34A]">
                          {formatCurrency(pay.amount, pay.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>
        </Tabs>

        <ClientModal open={modalOpen} onOpenChange={setModalOpen} client={editingClient} />
        <ProjectModal open={projectModalOpen} onOpenChange={setProjectModalOpen} defaultClientId={selectedClient.id} />
        <ProposalModal open={proposalModalOpen} onOpenChange={setProposalModalOpen} defaultClientId={selectedClient.id} />
        <InvoiceModal open={invoiceModalOpen} onOpenChange={setInvoiceModalOpen} defaultClientId={selectedClient.id} />
        <ConfirmDialog
          open={Boolean(deletingClient)}
          onOpenChange={(o) => !o && setDeletingClient(null)}
          title={`Delete ${deletingClient?.name}?`}
          description="This permanently removes the client record from your directory."
          onConfirm={handleConfirmDelete}
          loading={deleting}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, company, email..."
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'active', 'lead', 'inactive'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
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
            setEditingClient(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Client
        </Button>
      </div>

      {clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No clients added yet"
          description="Create your first client profile to start tracking projects, sending proposals, and issuing invoices."
          actionLabel="Add First Client"
          onAction={() => {
            setEditingClient(null);
            setModalOpen(true);
          }}
        />
      ) : filteredClients.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching clients"
          description="Try clearing your search filter or switching status tabs."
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
                <TableHead>Client</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">Projects</TableHead>
                <TableHead className="text-right">Total Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.map((client) => {
                const countProj = projects.filter((p) => p.clientId === client.id).length;
                const clientPaid = payments
                  .filter((p) => p.clientId === client.id)
                  .reduce((sum, p) => sum + p.amount, 0);
                return (
                  <TableRow key={client.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setSelectedClientId(client.id)}
                        className="text-left group cursor-pointer"
                      >
                        <p className="font-medium text-slate-900 group-hover:text-[#2563EB] transition-colors">
                          {client.name}
                        </p>
                        {client.company && (
                          <p className="text-xs text-slate-500">{client.company}</p>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{client.email}</TableCell>
                    <TableCell className="font-mono text-xs">{client.currency}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{countProj}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatCurrency(clientPaid, client.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={client.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedClientId(client.id)}
                        >
                          Profile
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${client.name}`}
                          onClick={() => {
                            setEditingClient(client);
                            setModalOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${client.name}`}
                          className="text-slate-400 hover:text-[#DC2626]"
                          onClick={() => setDeletingClient(client)}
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

      <ClientModal open={modalOpen} onOpenChange={setModalOpen} client={editingClient} />
      <ConfirmDialog
        open={Boolean(deletingClient)}
        onOpenChange={(o) => !o && setDeletingClient(null)}
        title={`Delete ${deletingClient?.name}?`}
        description="This permanently removes the client record from your directory."
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
