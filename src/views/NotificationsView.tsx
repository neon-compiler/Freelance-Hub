import { useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/firestore-service';
import { cn, formatRelativeTimestamp } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';

export function NotificationsView() {
  const { user, notifications, setActiveSection } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, filter]
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer',
              filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            )}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer',
              filter === 'unread' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            )}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && user && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void markAllNotificationsRead(user.uid, notifications);
              toast.success('All notifications marked as read');
            }}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Alerts for upcoming task deadlines, expiring proposals, overdue invoices, and recorded payments appear here."
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={cn(
                'flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors',
                !n.isRead && 'bg-[#2563EB]/[0.03]'
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (user && !n.isRead) void markNotificationRead(user.uid, n.id, true);
                  if (n.entityType === 'invoice') setActiveSection('invoices');
                  else if (n.entityType === 'task') setActiveSection('tasks');
                  else if (n.entityType === 'proposal') setActiveSection('proposals');
                }}
                className="text-left min-w-0 flex-1 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <p className={cn('text-sm text-slate-900', !n.isRead ? 'font-semibold' : 'font-medium')}>
                    {n.title}
                  </p>
                  {!n.isRead && (
                    <span className="text-[11px] font-medium text-[#2563EB]">New</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                  {formatRelativeTimestamp(n.createdAt)}
                </p>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {user && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void markNotificationRead(user.uid, n.id, !n.isRead)}
                    className="text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {n.isRead ? 'Unread' : 'Mark Read'}
                  </Button>
                )}
                {user && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete notification"
                    className="text-slate-400 hover:text-[#DC2626]"
                    onClick={() => void deleteNotification(user.uid, n.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
