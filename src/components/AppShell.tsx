import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  CheckCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSignature,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Receipt,
  Settings,
  Users,
} from 'lucide-react';
import { cn, formatRelativeTimestamp } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { markAllNotificationsRead, markNotificationRead } from '@/lib/firestore-service';
import type { AppSection } from '@/types';
import { Button } from './ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from './ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

interface NavItem {
  id: AppSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'projects', label: 'Projects', icon: Briefcase },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'proposals', label: 'Proposals', icon: FileSignature },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  clients: 'Clients',
  projects: 'Projects',
  tasks: 'Tasks & Deadlines',
  proposals: 'Proposals',
  invoices: 'Invoices',
  payments: 'Payments',
  reports: 'Reports & Analytics',
  notifications: 'Notifications',
  settings: 'Studio Settings',
};

interface AppShellProps {
  children: React.ReactNode;
  onQuickCreate: (type: 'client' | 'project' | 'task' | 'proposal' | 'invoice') => void;
}

export function AppShell({ children, onQuickCreate }: AppShellProps) {
  const {
    user,
    profile,
    activeSection,
    setActiveSection,
    setSelectedClientId,
    notifications,
    logout,
  } = useWorkspace();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    if (section !== 'clients') {
      setSelectedClientId(null);
    }
    setMobileOpen(false);
  };

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav className="flex-1 space-y-1 px-2.5 py-3 overflow-y-auto" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavigate(item.id)}
            title={isCollapsed ? item.label : undefined}
            className={cn(
              'w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap',
              active
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white',
              isCollapsed && 'justify-center px-2'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="flex-1 text-left truncate">{item.label}</span>}
            {!isCollapsed && item.id === 'notifications' && unreadCount > 0 && (
              <span className="tabular-nums rounded bg-[#38BDF8]/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#38BDF8]">
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col bg-[#172554] text-white shrink-0 transition-[width] duration-200 sticky top-0 h-screen',
          collapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        <div
          className={cn(
            'flex items-center h-16 px-4 border-b border-white/10 shrink-0',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white font-display font-bold text-sm shrink-0">
              FH
            </div>
            {!collapsed && (
              <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                FreelanceHub
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNavLinks(collapsed)}

        <div className="p-2.5 border-t border-white/10 shrink-0 space-y-1">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-slate-200',
              collapsed && 'justify-center px-1'
            )}
          >
            {profile?.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full object-cover shrink-0 border border-white/20"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white shrink-0">
                {(profile?.fullName || 'F').slice(0, 2).toUpperCase()}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white truncate">{profile?.studioName || profile?.fullName}</p>
                <p className="text-[11px] text-slate-400 truncate">{profile?.email}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="bg-[#172554] text-white border-r-0 p-0">
          <SheetHeader className="px-4 h-16 flex justify-center border-b border-white/10">
            <SheetTitle className="text-white flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white font-display font-bold text-sm">
                FH
              </div>
              <span>FreelanceHub</span>
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col h-[calc(100%-4rem)]">
            {renderNavLinks(false)}
            <div className="p-4 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void logout()}
                className="w-full bg-white/10 border-white/15 text-white hover:bg-white/20 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">FreelanceHub</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Create Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Quick Create</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onQuickCreate('client')}>
                  <Users className="h-4 w-4 text-slate-500" />
                  New Client
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onQuickCreate('project')}>
                  <Briefcase className="h-4 w-4 text-slate-500" />
                  New Project
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onQuickCreate('task')}>
                  <CheckSquare className="h-4 w-4 text-slate-500" />
                  New Task
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onQuickCreate('proposal')}>
                  <FileSignature className="h-4 w-4 text-slate-500" />
                  New Proposal
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onQuickCreate('invoice')}>
                  <Receipt className="h-4 w-4 text-slate-500" />
                  New Invoice
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Notifications Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Open notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-semibold text-white tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 sm:w-96 p-0">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                  <span className="font-display text-sm font-semibold text-slate-900">
                    Notifications
                  </span>
                  {unreadCount > 0 && user && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead(user.uid, notifications)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-slate-500">
                      No alerts right now. You are all caught up.
                    </p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (user && !n.isRead) {
                            void markNotificationRead(user.uid, n.id, true);
                          }
                          if (n.entityType === 'invoice') handleNavigate('invoices');
                          else if (n.entityType === 'task') handleNavigate('tasks');
                          else if (n.entityType === 'proposal') handleNavigate('proposals');
                        }}
                        className={cn(
                          'w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer',
                          !n.isRead && 'bg-[#2563EB]/[0.03]'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className={cn('text-xs font-medium text-slate-900', !n.isRead && 'font-semibold')}>
                            {n.title}
                          </p>
                          <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                            {formatRelativeTimestamp(n.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
                <div className="border-t border-slate-100 p-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleNavigate('notifications')}
                    className="w-full text-xs"
                  >
                    View all notifications
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            {/* Account Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {profile?.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.fullName}
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#172554] text-[11px] font-semibold text-white">
                      {(profile?.fullName || 'F').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="hidden md:inline max-w-[120px] truncate text-xs font-medium">
                    {profile?.fullName || 'Account'}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="px-2.5 py-1.5">
                  <p className="text-xs font-semibold text-slate-900 truncate">{profile?.fullName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{profile?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleNavigate('settings')}>
                  <Settings className="h-4 w-4 text-slate-500" />
                  Studio Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void logout()}
                  className="text-[#DC2626] focus:text-[#DC2626]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
