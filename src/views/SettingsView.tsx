import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Database, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { settingsSchema, type SettingsFormValues } from '@/lib/schemas';
import {
  clearAllWorkspaceData,
  loadSamplePortfolio,
  updateUserSettings,
} from '@/lib/firestore-service';
import { SUPPORTED_CURRENCIES } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ConfirmDialog';

export function SettingsView() {
  const { user, profile } = useWorkspace();
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [seeding, setSeeding] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema) as never,
    defaultValues: {
      fullName: '',
      studioName: '',
      studioEmail: '',
      studioPhone: '',
      studioAddress: '',
      taxId: '',
      defaultCurrency: 'USD',
      defaultTaxRate: 0,
      invoicePrefix: 'INV',
      defaultTerms: '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        fullName: profile.fullName || '',
        studioName: profile.studioName || '',
        studioEmail: profile.studioEmail || '',
        studioPhone: profile.studioPhone || '',
        studioAddress: profile.studioAddress || '',
        taxId: profile.taxId || '',
        defaultCurrency: profile.defaultCurrency || 'USD',
        defaultTaxRate: profile.defaultTaxRate ?? 0,
        invoicePrefix: profile.invoicePrefix || 'INV',
        defaultTerms: profile.defaultTerms || '',
      });
      setLogoDataUrl(profile.logoDataUrl || '');
    }
  }, [profile, reset]);

  const defaultCurrency = watch('defaultCurrency');

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/png');
          setLogoDataUrl(compressed);
          toast.success('Studio logo ready — click Save Settings to apply.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: SettingsFormValues) => {
    if (!user) return;
    try {
      await updateUserSettings(user.uid, values, logoDataUrl);
      toast.success('Studio settings saved');
    } catch {
      toast.error('Failed to update settings.');
    }
  };

  const handleLoadSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await loadSamplePortfolio(user.uid);
      toast.success('Sample freelance portfolio loaded');
    } catch {
      toast.error('Failed to load sample portfolio.');
    } finally {
      setSeeding(false);
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    setClearing(true);
    try {
      await clearAllWorkspaceData(user.uid);
      toast.success('All workspace records cleared');
      setClearOpen(false);
    } catch {
      toast.error('Failed to clear workspace data.');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Studio Profile & PDF Branding</CardTitle>
          <CardDescription>
            Customize your business identity, logo, tax ID, and default billing preferences used in downloadable PDF proposals and invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Logo Uploader */}
            <div className="flex items-center gap-4 pb-2 border-b border-slate-100">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Studio logo"
                  className="h-14 w-14 rounded-lg border border-slate-200 object-contain bg-white p-1"
                />
              ) : (
                <div className="h-14 w-14 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center font-display font-bold text-slate-400">
                  LOGO
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                  {logoDataUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setLogoDataUrl('')}
                      className="text-xs text-[#DC2626]"
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  PNG or JPEG. Automatically scaled for crisp proposal & invoice PDF headers.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-full">Full Name *</Label>
                <Input id="set-full" {...register('fullName')} />
                {errors.fullName && <p className="text-xs text-[#DC2626]">{errors.fullName.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-studio">Studio / Business Name *</Label>
                <Input id="set-studio" {...register('studioName')} />
                {errors.studioName && <p className="text-xs text-[#DC2626]">{errors.studioName.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-email">Business Email</Label>
                <Input id="set-email" type="email" {...register('studioEmail')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-phone">Phone</Label>
                <Input id="set-phone" {...register('studioPhone')} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-address">Business Address</Label>
                <Input id="set-address" {...register('studioAddress')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-taxid">Tax ID / VAT / EIN</Label>
                <Input id="set-taxid" placeholder="XX-XXXXXXX" {...register('taxId')} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Default Currency</Label>
                <Select
                  value={defaultCurrency}
                  onValueChange={(v) => setValue('defaultCurrency', v, { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code} — {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-taxrate">Default Tax Rate (%)</Label>
                <Input id="set-taxrate" type="number" step="0.1" min="0" max="100" {...register('defaultTaxRate')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-prefix">Invoice Prefix *</Label>
                <Input id="set-prefix" placeholder="INV" {...register('invoicePrefix')} />
                {errors.invoicePrefix && <p className="text-xs text-[#DC2626]">{errors.invoicePrefix.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-terms">Default Invoice & Proposal Terms</Label>
              <Textarea id="set-terms" rows={3} {...register('defaultTerms')} />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Workspace Data Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Workspace Data</CardTitle>
          <CardDescription>
            Load realistic sample portfolio data to test charts and workflows, or reset your workspace to an empty state.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => void handleLoadSample()} disabled={seeding}>
            <Database className="h-4 w-4" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Portfolio'}
          </Button>
          <Button
            variant="outline"
            className="text-[#DC2626] hover:text-[#DC2626]"
            onClick={() => setClearOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Clear All Workspace Data
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear All Workspace Data?"
        description="This permanently deletes all clients, projects, tasks, proposals, invoices, payments, and notifications in your workspace. Your studio settings will be kept."
        confirmLabel="Clear Everything"
        onConfirm={handleClearAll}
        loading={clearing}
      />
    </div>
  );
}
