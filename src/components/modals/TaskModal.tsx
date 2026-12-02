import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { taskSchema, type TaskFormValues } from '@/lib/schemas';
import { saveTask } from '@/lib/firestore-service';
import { addDaysISO, getTodayISO } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Task } from '@/types';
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

interface TaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
  defaultProjectId?: string;
  defaultParentTaskId?: string;
}

export function TaskModal({
  open,
  onOpenChange,
  task,
  defaultProjectId,
  defaultParentTaskId,
}: TaskModalProps) {
  const { user, projects, tasks } = useWorkspace();
  const today = getTodayISO();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema) as never,
    defaultValues: {
      projectId: defaultProjectId || '',
      parentTaskId: defaultParentTaskId || '',
      title: '',
      description: '',
      dueDate: addDaysISO(today, 3),
      priority: 'medium',
      status: 'todo',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        projectId: task?.projectId || defaultProjectId || projects[0]?.id || '',
        parentTaskId: task?.parentTaskId || defaultParentTaskId || '',
        title: task?.title || '',
        description: task?.description || '',
        dueDate: task?.dueDate || addDaysISO(today, 3),
        priority: task?.priority || 'medium',
        status: task?.status || 'todo',
      });
    }
  }, [open, task, defaultProjectId, defaultParentTaskId, projects, reset, today]);

  const projectId = watch('projectId');
  const parentTaskId = watch('parentTaskId');
  const priority = watch('priority');
  const status = watch('status');

  const eligibleParentTasks = tasks.filter(
    (t) => t.projectId === projectId && !t.parentTaskId && t.id !== task?.id
  );

  const onSubmit = async (values: TaskFormValues) => {
    if (!user) return;
    try {
      await saveTask(user.uid, values, task?.id);
      toast.success(task ? 'Task updated' : 'Task added');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save task.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {task ? 'Edit Task' : defaultParentTaskId ? 'New Subtask' : 'New Task'}
          </DialogTitle>
          <DialogDescription>
            Link deliverables to a project, set deadlines, or nest subtasks.
          </DialogDescription>
        </DialogHeader>

        {projects.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Create a project first before adding tasks.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Task Title *</Label>
              <Input id="task-title" placeholder="Design mobile checkout state" {...register('title')} />
              {errors.title && <p className="text-xs text-[#DC2626]">{errors.title.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Project *</Label>
                <Select
                  value={projectId}
                  onValueChange={(v) => {
                    setValue('projectId', v, { shouldValidate: true });
                    setValue('parentTaskId', '');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.projectId && <p className="text-xs text-[#DC2626]">{errors.projectId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Parent Task (Optional)</Label>
                <Select
                  value={parentTaskId || 'none'}
                  onValueChange={(v) => setValue('parentTaskId', v === 'none' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None (Top-level task)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None (Top-level task)</SelectItem>
                    {eligibleParentTasks.map((pt) => (
                      <SelectItem key={pt.id} value={pt.id}>
                        {pt.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="task-due">Due Date *</Label>
                <Input id="task-due" type="date" {...register('dueDate')} />
                {errors.dueDate && <p className="text-xs text-[#DC2626]">{errors.dueDate.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setValue('priority', v as TaskFormValues['priority'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setValue('status', v as TaskFormValues['status'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="done">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-desc">Notes</Label>
              <Textarea id="task-desc" rows={3} placeholder="Acceptance criteria or notes..." {...register('description')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : task ? 'Save Task' : 'Create Task'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
