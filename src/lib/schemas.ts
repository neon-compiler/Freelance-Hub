import { z } from 'zod';

const currencyRegex = /^[A-Z]{3}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(140, 'Max 140 characters'),
  company: z.string().trim().max(140, 'Max 140 characters').optional().default(''),
  email: z.string().trim().email('Valid email is required').max(200, 'Max 200 characters'),
  phone: z.string().trim().max(50, 'Max 50 characters').optional().default(''),
  address: z.string().trim().max(400, 'Max 400 characters').optional().default(''),
  currency: z.string().regex(currencyRegex, 'Select a valid 3-letter currency'),
  status: z.enum(['active', 'inactive', 'lead']),
  notes: z.string().trim().max(2000, 'Max 2000 characters').optional().default(''),
});

export type ClientFormValues = z.infer<typeof clientSchema>;

export const projectSchema = z.object({
  clientId: z.string().min(1, 'Please select a client'),
  name: z.string().trim().min(1, 'Project name is required').max(160, 'Max 160 characters'),
  description: z.string().trim().max(4000, 'Max 4000 characters').optional().default(''),
  budget: z.coerce.number().min(0, 'Budget cannot be negative').max(100000000),
  currency: z.string().regex(currencyRegex, 'Select a valid currency'),
  startDate: z.string().regex(dateRegex, 'Valid start date required'),
  deadline: z.string().regex(dateRegex, 'Valid deadline required'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  status: z.enum(['planning', 'in_progress', 'review', 'completed', 'on_hold']),
  progress: z.coerce.number().min(0, 'Min 0%').max(100, 'Max 100%'),
});

export type ProjectFormValues = z.infer<typeof projectSchema>;

export const taskSchema = z.object({
  projectId: z.string().min(1, 'Please select a project'),
  parentTaskId: z.string().optional().default(''),
  title: z.string().trim().min(1, 'Task title is required').max(200, 'Max 200 characters'),
  description: z.string().trim().max(2000, 'Max 2000 characters').optional().default(''),
  dueDate: z.string().regex(dateRegex, 'Valid due date required'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  status: z.enum(['todo', 'in_progress', 'done']),
});

export type TaskFormValues = z.infer<typeof taskSchema>;

export const lineItemSchema = z.object({
  description: z.string().trim().min(1, 'Description required').max(300, 'Max 300 characters'),
  quantity: z.coerce.number().min(0.01, 'Qty must be > 0').max(1000000),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').max(100000000),
});

export const proposalSchema = z.object({
  clientId: z.string().min(1, 'Please select a client'),
  proposalNumber: z.string().trim().min(1, 'Proposal number required').max(40),
  title: z.string().trim().min(1, 'Title is required').max(180),
  scopeOfWork: z.string().trim().max(6000).optional().default(''),
  deliverablesText: z.string().max(4000).optional().default(''),
  timeline: z.string().trim().max(1000).optional().default(''),
  terms: z.string().trim().max(4000).optional().default(''),
  currency: z.string().regex(currencyRegex, 'Valid currency required'),
  expirationDate: z.string().regex(dateRegex, 'Valid expiration date required'),
  status: z.enum(['draft', 'sent', 'accepted', 'rejected', 'expired']),
  items: z.array(lineItemSchema).min(1, 'Add at least one pricing item'),
});

export type ProposalFormValues = z.infer<typeof proposalSchema>;

export const invoiceSchema = z.object({
  clientId: z.string().min(1, 'Please select a client'),
  projectId: z.string().optional().default(''),
  invoiceNumber: z.string().trim().min(1, 'Invoice number required').max(40),
  issueDate: z.string().regex(dateRegex, 'Valid issue date required'),
  dueDate: z.string().regex(dateRegex, 'Valid due date required'),
  currency: z.string().regex(currencyRegex, 'Valid currency required'),
  taxRate: z.coerce.number().min(0, 'Min 0%').max(100, 'Max 100%'),
  notes: z.string().trim().max(2000).optional().default(''),
  items: z.array(lineItemSchema).min(1, 'Add at least one line item'),
});

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export const paymentSchema = z.object({
  invoiceId: z.string().min(1, 'Please select an invoice'),
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0').max(100000000),
  paymentDate: z.string().regex(dateRegex, 'Valid payment date required'),
  method: z.enum(['bank_transfer', 'card', 'paypal', 'stripe', 'cash', 'other']),
  reference: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export type PaymentFormValues = z.infer<typeof paymentSchema>;

export const settingsSchema = z.object({
  fullName: z.string().trim().min(1, 'Your name is required').max(120),
  studioName: z.string().trim().min(1, 'Studio or business name is required').max(120),
  studioEmail: z.string().trim().max(200).optional().default(''),
  studioPhone: z.string().trim().max(50).optional().default(''),
  studioAddress: z.string().trim().max(400).optional().default(''),
  taxId: z.string().trim().max(80).optional().default(''),
  defaultCurrency: z.string().regex(currencyRegex, 'Select a valid currency'),
  defaultTaxRate: z.coerce.number().min(0).max(100),
  invoicePrefix: z.string().trim().min(1, 'Prefix required').max(16),
  defaultTerms: z.string().trim().max(2000).optional().default(''),
});

export type SettingsFormValues = z.infer<typeof settingsSchema>;
