import { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Edit2,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { deleteProject, updateProjectQuickStatus } from '@/lib/firestore-service';
import { cn, formatCurrency, formatShortDate } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Project, ProjectStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { StatusLabel } from '@/components/ui/status-label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ProjectModal } from '@/components/modals/ProjectModal';

const KANBAN_COLUMNS: { status: ProjectStatus; title: string }[] = [
  { status: 'planning', title: 'Planning' },
  { status: 'in_progress', title: 'In Progress' },
  { status: 'review', title: 'In Review' },
  { status: 'completed', title: 'Completed' },
  { status: 'on_hold', title: 'On Hold' },
];

export function ProjectsView() {
  const { user, clients, projects } = useWorkspace();
  const [viewMode, setViewMode] = useState<'list' | 'kanban' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);

  // Calendar Month State
  const [calDate, setCalDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const clientsById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
      if (!q) return true;
      const clientName = clientsById.get(p.clientId)?.name.toLowerCase() || '';
      return p.name.toLowerCase().includes(q) || clientName.includes(q);
    });
  }, [projects, search, statusFilter, priorityFilter, clientsById]);

  const handleConfirmDelete = async () => {
    if (!user || !deletingProject) return;
    setDeleting(true);
    try {
      await deleteProject(user.uid, deletingProject);
      toast.success(`Deleted "${deletingProject.name}"`);
      setDeletingProject(null);
    } catch {
      toast.error('Failed to delete project.');
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusMove = async (project: Project, nextStatus: ProjectStatus) => {
    if (!user || project.status === nextStatus) return;
    try {
      await updateProjectQuickStatus(user.uid, project, nextStatus);
      toast.success(`Moved "${project.name}" to ${nextStatus.replace('_', ' ')}`);
    } catch {
      toast.error('Failed to update project status.');
    }
  };

  // Calendar generation
  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calDate]);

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
              placeholder="Search projects or clients..."
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="planning">Planning</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="review">In Review</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="on_hold">On Hold</SelectItem>
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All priorities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>

          <Button
            onClick={() => {
              setEditingProject(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        </div>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No projects yet"
          description="Create your first freelance project to track budgets, deadlines, Kanban status, and progress."
          actionLabel="Create First Project"
          onAction={() => {
            setEditingProject(null);
            setModalOpen(true);
          }}
        />
      ) : viewMode === 'list' ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Budget</TableHead>
                <TableHead>Timeline</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-36">Progress</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProjects.map((project) => {
                const client = clientsById.get(project.clientId);
                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{project.name}</p>
                      {project.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">{project.description}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">{client?.name || 'Client'}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-medium">
                      {formatCurrency(project.budget, project.currency)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(project.startDate)} → {formatShortDate(project.deadline)}
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={project.priority} />
                    </TableCell>
                    <TableCell>
                      <StatusLabel status={project.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={project.progress} className="h-1.5 flex-1" />
                        <span className="font-mono tabular-nums text-xs text-slate-600 w-9 text-right">
                          {project.progress}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${project.name}`}
                          onClick={() => {
                            setEditingProject(project);
                            setModalOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${project.name}`}
                          className="text-slate-400 hover:text-[#DC2626]"
                          onClick={() => setDeletingProject(project)}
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
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colProjects = filteredProjects.filter((p) => p.status === col.status);
            return (
              <div
                key={col.status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedProjectId) {
                    const proj = projects.find((p) => p.id === draggedProjectId);
                    if (proj) void handleStatusMove(proj, col.status);
                    setDraggedProjectId(null);
                  }
                }}
                className="rounded-xl border border-slate-200 bg-slate-100/70 p-3 min-h-[360px] space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-xs font-semibold text-slate-700">
                    {col.title}
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {colProjects.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colProjects.map((project) => {
                    const client = clientsById.get(project.clientId);
                    return (
                      <div
                        key={project.id}
                        draggable
                        onDragStart={() => setDraggedProjectId(project.id)}
                        className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5 cursor-grab active:cursor-grabbing hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProject(project);
                              setModalOpen(true);
                            }}
                            className="text-left text-sm font-semibold text-slate-900 hover:text-[#2563EB] leading-snug cursor-pointer"
                          >
                            {project.name}
                          </button>
                        </div>

                        <p className="text-xs text-slate-500 truncate">
                          {client?.name || 'Client'} · {formatCurrency(project.budget, project.currency)}
                        </p>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <StatusLabel status={project.priority} />
                          <span className="tabular-nums text-slate-500">
                            {formatShortDate(project.deadline)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Progress value={project.progress} className="h-1.5 flex-1" />
                          <span className="font-mono tabular-nums text-[11px] text-slate-500">
                            {project.progress}%
                          </span>
                        </div>

                        <Select
                          value={project.status}
                          onValueChange={(v) => void handleStatusMove(project, v as ProjectStatus)}
                        >
                          <SelectTrigger className="h-7 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {KANBAN_COLUMNS.map((c) => (
                              <SelectItem key={c.status} value={c.status} className="text-xs">
                                Move to {c.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {calDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous month"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const now = new Date();
                  setCalDate(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next month"
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-t border-l border-slate-200 rounded-lg overflow-hidden">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div
                key={d}
                className="bg-slate-50 border-r border-b border-slate-200 px-2 py-2 text-xs font-medium text-slate-500 text-center"
              >
                {d}
              </div>
            ))}
            {calendarDays.map((cell, idx) => {
              const dueHere = cell.iso
                ? filteredProjects.filter((p) => p.deadline === cell.iso)
                : [];
              const startsHere = cell.iso
                ? filteredProjects.filter((p) => p.startDate === cell.iso)
                : [];
              return (
                <div
                  key={idx}
                  className={cn(
                    'min-h-[104px] border-r border-b border-slate-200 p-2 space-y-1',
                    !cell.day && 'bg-slate-50/50'
                  )}
                >
                  {cell.day && (
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      {cell.day}
                    </div>
                  )}
                  {startsHere.map((p) => (
                    <button
                      key={`s-${p.id}`}
                      type="button"
                      onClick={() => {
                        setEditingProject(p);
                        setModalOpen(true);
                      }}
                      className="w-full text-left truncate rounded px-1.5 py-0.5 text-[11px] font-medium bg-sky-50 text-[#172554] border border-sky-200 hover:bg-sky-100 cursor-pointer"
                    >
                      Start: {p.name}
                    </button>
                  ))}
                  {dueHere.map((p) => (
                    <button
                      key={`d-${p.id}`}
                      type="button"
                      onClick={() => {
                        setEditingProject(p);
                        setModalOpen(true);
                      }}
                      className="w-full text-left truncate rounded px-1.5 py-0.5 text-[11px] font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Due: {p.name}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <ProjectModal open={modalOpen} onOpenChange={setModalOpen} project={editingProject} />
      <ConfirmDialog
        open={Boolean(deletingProject)}
        onOpenChange={(o) => !o && setDeletingProject(null)}
        title={`Delete "${deletingProject?.name}"?`}
        description="This deletes the project and all tasks associated with it."
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
