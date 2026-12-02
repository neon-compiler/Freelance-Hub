import { useMemo, useState } from 'react';
import { CheckSquare, CornerDownRight, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteTask, toggleTaskStatus } from '@/lib/firestore-service';
import { addDaysISO, daysUntil, formatShortDate, getTodayISO } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Task } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { StatusLabel } from '@/components/ui/status-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { TaskModal } from '@/components/modals/TaskModal';

export function TasksView() {
  const { user, projects, tasks } = useWorkspace();
  const [filterTab, setFilterTab] = useState<'all' | 'overdue' | 'upcoming' | 'done'>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [parentTaskId, setParentTaskId] = useState<string>('');
  const [defaultProjId, setDefaultProjId] = useState<string>('');
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const today = getTodayISO();
  const soon = addDaysISO(today, 7);
  const projectsById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const subtasksByParent = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((t) => {
      if (t.parentTaskId) {
        const list = map.get(t.parentTaskId) || [];
        list.push(t);
        map.set(t.parentTaskId, list);
      }
    });
    return map;
  }, [tasks]);

  const topLevelTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.parentTaskId) return false;
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (filterTab === 'overdue' && !(t.status !== 'done' && t.dueDate < today)) return false;
      if (filterTab === 'upcoming' && !(t.status !== 'done' && t.dueDate >= today && t.dueDate <= soon)) return false;
      if (filterTab === 'done' && t.status !== 'done') return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q);
    });
  }, [tasks, projectFilter, filterTab, search, today, soon]);

  const overdueCount = tasks.filter((t) => t.status !== 'done' && t.dueDate < today).length;
  const upcomingCount = tasks.filter((t) => t.status !== 'done' && t.dueDate >= today && t.dueDate <= soon).length;

  const handleConfirmDelete = async () => {
    if (!user || !deletingTask) return;
    setDeleting(true);
    try {
      await deleteTask(user.uid, deletingTask);
      toast.success('Task deleted');
      setDeletingTask(null);
    } catch {
      toast.error('Failed to delete task.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Tasks</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-900">{tasks.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Overdue</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#DC2626]">{overdueCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Due in 7 Days</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#D97706]">{upcomingCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#16A34A]">
            {tasks.filter((t) => t.status === 'done').length}
          </p>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="pl-9"
            />
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'done', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  filterTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={() => {
            setEditingTask(null);
            setParentTaskId('');
            setDefaultProjId('');
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks created yet"
          description="Break your projects down into actionable tasks and subtasks with deadlines."
          actionLabel="Add First Task"
          onAction={() => {
            setEditingTask(null);
            setParentTaskId('');
            setModalOpen(true);
          }}
        />
      ) : topLevelTasks.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No tasks match this filter"
          description="Try switching tabs or clearing your project filter."
          actionLabel="Show All Tasks"
          onAction={() => {
            setFilterTab('all');
            setProjectFilter('all');
            setSearch('');
          }}
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {topLevelTasks.map((task) => {
            const subs = subtasksByParent.get(task.id) || [];
            const project = projectsById.get(task.projectId);
            const delta = daysUntil(task.dueDate);
            const isOverdue = task.status !== 'done' && delta < 0;

            return (
              <div key={task.id} className="p-4 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Checkbox
                      checked={task.status === 'done'}
                      onCheckedChange={(checked) => {
                        if (user) {
                          void toggleTaskStatus(user.uid, task, checked ? 'done' : 'todo');
                        }
                      }}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {project?.name || 'Project'} · Due {formatShortDate(task.dueDate)}
                        {isOverdue && (
                          <span className="ml-2 font-medium text-[#DC2626]">
                            ({Math.abs(delta)}d overdue)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StatusLabel status={task.priority} />
                    <StatusLabel status={task.status} />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs"
                      onClick={() => {
                        setEditingTask(null);
                        setParentTaskId(task.id);
                        setDefaultProjId(task.projectId);
                        setModalOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Subtask
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => {
                        setEditingTask(task);
                        setParentTaskId('');
                        setModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${task.title}`}
                      className="text-slate-400 hover:text-[#DC2626]"
                      onClick={() => setDeletingTask(task)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Subtasks */}
                {subs.length > 0 && (
                  <div className="pl-7 space-y-2 border-l border-slate-200 ml-2">
                    {subs.map((sub) => (
                      <div key={sub.id} className="flex items-center justify-between gap-3 py-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CornerDownRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                          <Checkbox
                            checked={sub.status === 'done'}
                            onCheckedChange={(checked) => {
                              if (user) {
                                void toggleTaskStatus(user.uid, sub, checked ? 'done' : 'todo');
                              }
                            }}
                          />
                          <span
                            className={`text-xs ${
                              sub.status === 'done' ? 'line-through text-slate-400' : 'text-slate-700'
                            }`}
                          >
                            {sub.title}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatShortDate(sub.dueDate)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Edit ${sub.title}`}
                            onClick={() => {
                              setEditingTask(sub);
                              setModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-400 hover:text-[#DC2626]"
                            aria-label={`Delete ${sub.title}`}
                            onClick={() => setDeletingTask(sub)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      <TaskModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        task={editingTask}
        defaultProjectId={defaultProjId}
        defaultParentTaskId={parentTaskId}
      />
      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(o) => !o && setDeletingTask(null)}
        title="Delete Task?"
        description={`"${deletingTask?.title}" and any nested subtasks will be permanently removed.`}
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
