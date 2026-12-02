import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { projectSchema, type ProjectFormValues } from '@/lib/schemas';
import { saveProject } from '@/lib/firestore-service';
import { addDaysISO, getTodayISO, SUPPORTED_CURRENCIES } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import type { Project } from '@/types';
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

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
  defaultClientId?: string;
}

export function ProjectModal({ open, onOpenChange, project, defaultClientId }: ProjectModalProps) {
  const { user, profile, clients } = useWorkspace();
  const today = getTodayISO();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema) as never,
    defaultValues: {
      clientId: defaultClientId || '',
      name: '',
      description: '',
      budget: 0,
      currency: profile?.defaultCurrency || 'USD',
      startDate: today,
      deadline: addDaysISO(today, 30),
      priority: 'medium',
      status: 'planning',
      progress: 0,
    },
  });

  useEffect(() => {
    if (open) {
      const initialClient = project?.clientId || defaultClientId || clients[0]?.id || '';
      const matchedClient = clients.find((c) => c.id === initialClient);
      reset({
        clientId: initialClient,
        name: project?.name || '',
        description: project?.description || '',
        budget: project?.budget ?? 0,
        currency: project?.currency || matchedClient?.currency || profile?.defaultCurrency || 'USD',
        startDate: project?.startDate || today,
        deadline: project?.deadline || addDaysISO(today, 30),
        priority: project?.priority || 'medium',
        status: project?.status || 'planning',
        progress: project?.progress ?? 0,
      });
    }
  }, [open, project, defaultClientId, clients, profile?.defaultCurrency, reset, today]);

  const clientId = watch('clientId');
  const currency = watch('currency');
  const priority = watch('priority');
  const status = watch('status');

  const onSubmit = async (values: ProjectFormValues) => {
    if (!user) return;
    try {
      await saveProject(user.uid, values, project?.id);
      toast.success(project ? 'Project updated' : 'Project created');
      onOpenChange(false);
    } catch {
      toast.error('Failed to save project.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{project ? 'Edit Project' : 'New Project'}</DialogTitle>
          <DialogDescription>
            Assign a client, set budget and dates, and track progress.
          </DialogDescription>
        </DialogHeader>

        {clients.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Please add a client first before creating a project.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="proj-name">Project Name *</Label>
                <Input id="proj-name" placeholder="Website Redesign" {...register('name')} />
                {errors.name && <p className="text-xs text-[#DC2626]">{errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Client *</Label>
                <Select
                  value={clientId}
                  onValueChange={(v) => {
                    setValue('clientId', v, { shouldValidate: true });
                    const c = clients.find((item) => item.id === v);
                    if (c && !project) setValue('currency', c.currency);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}{c.company ? ` (${c.company})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.clientId && <p className="text-xs text-[#DC2626]">{errors.clientId.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-desc">Description</Label>
              <Textarea id="proj-desc" rows={3} placeholder="Key scope, milestones, and deliverables..." {...register('description')} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="proj-budget">Budget</Label>
                <Input id="proj-budget" type="number" step="0.01" min="0" {...register('budget')} />
                {errors.budget && <p className="text-xs text-[#DC2626]">{errors.budget.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={(v) => setValue('currency', v, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proj-progress">Progress (%)</Label>
                <Input id="proj-progress" type="number" min="0" max="100" {...register('progress')} />
                {errors.progress && <p className="text-xs text-[#DC2626]">{errors.progress.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="proj-start">Start Date *</Label>
                <Input id="proj-start" type="date" {...register('startDate')} />
                {errors.startDate && <p className="text-xs text-[#DC2626]">{errors.startDate.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proj-deadline">Deadline *</Label>
                <Input id="proj-deadline" type="date" {...register('deadline')} />
                {errors.deadline && <p className="text-xs text-[#DC2626]">{errors.deadline.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setValue('priority', v as ProjectFormValues['priority'], { shouldValidate: true })}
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
                  onValueChange={(v) => setValue('status', v as ProjectFormValues['status'], { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planning">Planning</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="review">In Review</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : project ? 'Save Project' : 'Create Project'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
