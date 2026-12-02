import type { Timestamp } from 'firebase/firestore';

export type ClientStatus = 'active' | 'inactive' | 'lead';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';
export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'on_hold';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type ProposalStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
export type InvoiceStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue';
export type PaymentMethod = 'bank_transfer' | 'card' | 'paypal' | 'stripe' | 'cash' | 'other';
export type NotificationType = 'deadline' | 'overdue_invoice' | 'proposal_expiring' | 'payment_received' | 'system';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  photoUrl?: string;
  studioName: string;
  studioEmail?: string;
  studioPhone?: string;
  studioAddress?: string;
  taxId?: string;
  logoDataUrl?: string;
  defaultCurrency: string;
  defaultTaxRate: number;
  invoicePrefix: string;
  defaultTerms?: string;
  sampleDataLoaded?: boolean;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Client {
  id: string;
  userId: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  address?: string;
  currency: string;
  status: ClientStatus;
  notes?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Project {
  id: string;
  userId: string;
  clientId: string;
  name: string;
  description?: string;
  budget: number;
  currency: string;
  startDate: string;
  deadline: string;
  priority: PriorityLevel;
  status: ProjectStatus;
  progress: number;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Task {
  id: string;
  userId: string;
  projectId: string;
  parentTaskId?: string;
  title: string;
  description?: string;
  dueDate: string;
  priority: PriorityLevel;
  status: TaskStatus;
  completedDate?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface LineItemInput {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sortOrder: number;
}

export interface Proposal {
  id: string;
  userId: string;
  clientId: string;
  proposalNumber: string;
  title: string;
  scopeOfWork: string;
  deliverables: string[];
  timeline: string;
  terms: string;
  currency: string;
  totalAmount: number;
  expirationDate: string;
  status: ProposalStatus;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface ProposalItem {
  id: string;
  userId: string;
  proposalId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sortOrder: number;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Invoice {
  id: string;
  userId: string;
  clientId: string;
  projectId?: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  status: InvoiceStatus;
  notes?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface InvoiceItem {
  id: string;
  userId: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sortOrder: number;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface Payment {
  id: string;
  userId: string;
  invoiceId: string;
  clientId: string;
  amount: number;
  currency: string;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType: string;
  entityId: string;
  isRead: boolean;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface ActivityItem {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export type AppSection =
  | 'dashboard'
  | 'clients'
  | 'projects'
  | 'tasks'
  | 'proposals'
  | 'invoices'
  | 'payments'
  | 'reports'
  | 'notifications'
  | 'settings';
