import { useState } from 'react';
import { Toaster } from 'sonner';
import { WorkspaceProvider, useWorkspace } from './contexts/WorkspaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './views/DashboardView';
import { ClientsView } from './views/ClientsView';
import { ProjectsView } from './views/ProjectsView';
import { TasksView } from './views/TasksView';
import { ProposalsView } from './views/ProposalsView';
import { InvoicesView } from './views/InvoicesView';
import { PaymentsView } from './views/PaymentsView';
import { ReportsView } from './views/ReportsView';
import { NotificationsView } from './views/NotificationsView';
import { SettingsView } from './views/SettingsView';
import { ClientModal } from './components/modals/ClientModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { TaskModal } from './components/modals/TaskModal';
import { ProposalModal } from './components/modals/ProposalModal';
import { InvoiceModal } from './components/modals/InvoiceModal';
import { PaymentModal } from './components/modals/PaymentModal';

function WorkspaceApp() {
  const { authReady, user, activeSection } = useWorkspace();

  const [quickModal, setQuickModal] = useState<
    'client' | 'project' | 'task' | 'proposal' | 'invoice' | 'payment' | null
  >(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#172554] text-white font-display font-bold text-base">
            FH
          </div>
          <p className="text-sm text-slate-500">Loading FreelanceHub...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView onQuickCreate={setQuickModal} />;
      case 'clients':
        return <ClientsView />;
      case 'projects':
        return <ProjectsView />;
      case 'tasks':
        return <TasksView />;
      case 'proposals':
        return <ProposalsView />;
      case 'invoices':
        return <InvoicesView />;
      case 'payments':
        return <PaymentsView />;
      case 'reports':
        return <ReportsView />;
      case 'notifications':
        return <NotificationsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView onQuickCreate={setQuickModal} />;
    }
  };

  return (
    <AppShell onQuickCreate={setQuickModal}>
      {renderSection()}

      <ClientModal open={quickModal === 'client'} onOpenChange={(o) => !o && setQuickModal(null)} />
      <ProjectModal open={quickModal === 'project'} onOpenChange={(o) => !o && setQuickModal(null)} />
      <TaskModal open={quickModal === 'task'} onOpenChange={(o) => !o && setQuickModal(null)} />
      <ProposalModal open={quickModal === 'proposal'} onOpenChange={(o) => !o && setQuickModal(null)} />
      <InvoiceModal open={quickModal === 'invoice'} onOpenChange={(o) => !o && setQuickModal(null)} />
      <PaymentModal open={quickModal === 'payment'} onOpenChange={(o) => !o && setQuickModal(null)} />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <WorkspaceApp />
        <Toaster position="bottom-right" richColors closeButton />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
