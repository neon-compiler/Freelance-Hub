import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDaysISO, generateDocId, getTodayISO, roundMoney } from './utils';
import type {
  ActivityItem,
  Client,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  LineItemInput,
  NotificationItem,
  Payment,
  Project,
  ProjectStatus,
  Proposal,
  ProposalItem,
  ProposalStatus,
  Task,
  TaskStatus,
  UserProfile,
} from '@/types';
import type {
  ClientFormValues,
  InvoiceFormValues,
  PaymentFormValues,
  ProjectFormValues,
  ProposalFormValues,
  SettingsFormValues,
  TaskFormValues,
} from './schemas';

function userDoc(uid: string) {
  return doc(db, 'users', uid);
}

function userCol(uid: string, name: string) {
  return collection(db, 'users', uid, name);
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const ref = userDoc(firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const email = firebaseUser.email || 'freelancer@example.com';
    const fullName = firebaseUser.displayName?.trim() || email.split('@')[0] || 'Freelancer';
    const profile: UserProfile = {
      uid: firebaseUser.uid,
      email,
      fullName,
      photoUrl: firebaseUser.photoURL || '',
      studioName: `${fullName} Studio`,
      studioEmail: email,
      studioPhone: '',
      studioAddress: '',
      taxId: '',
      logoDataUrl: '',
      defaultCurrency: 'USD',
      defaultTaxRate: 0,
      invoicePrefix: 'INV',
      defaultTerms: 'Payment is due within 14 days of invoice receipt. Thank you for your business.',
      sampleDataLoaded: false,
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function updateUserSettings(uid: string, values: SettingsFormValues, logoDataUrl?: string) {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      fullName: values.fullName.trim(),
      studioName: values.studioName.trim(),
      studioEmail: (values.studioEmail || '').trim(),
      studioPhone: (values.studioPhone || '').trim(),
      studioAddress: (values.studioAddress || '').trim(),
      taxId: (values.taxId || '').trim(),
      defaultCurrency: values.defaultCurrency,
      defaultTaxRate: Number(values.defaultTaxRate) || 0,
      invoicePrefix: values.invoicePrefix.trim(),
      defaultTerms: (values.defaultTerms || '').trim(),
      updatedAt: serverTimestamp(),
    };
    if (logoDataUrl !== undefined) {
      payload.logoDataUrl = logoDataUrl;
    }
    await updateDoc(userDoc(uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserCollection<T>(
  uid: string,
  colName: string,
  onData: (items: T[]) => void
): Unsubscribe {
  const path = `users/${uid}/${colName}`;
  const q = query(userCol(uid, colName), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as T);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    userDoc(uid),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as UserProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

async function logActivity(
  uid: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
) {
  const id = generateDocId('act');
  const ref = doc(db, 'users', uid, 'activities', id);
  await setDoc(ref, {
    id,
    userId: uid,
    action,
    entityType,
    entityId,
    summary: summary.slice(0, 240),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ---------------- CLIENTS ----------------

export async function saveClient(uid: string, values: ClientFormValues, existingId?: string): Promise<string> {
  const id = existingId || generateDocId('cli');
  const path = `users/${uid}/clients/${id}`;
  const ref = doc(db, 'users', uid, 'clients', id);
  try {
    if (existingId) {
      await updateDoc(ref, {
        name: values.name.trim(),
        company: (values.company || '').trim(),
        email: values.email.trim(),
        phone: (values.phone || '').trim(),
        address: (values.address || '').trim(),
        currency: values.currency,
        status: values.status,
        notes: (values.notes || '').trim(),
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'updated', 'client', id, `Updated client ${values.name.trim()}`);
    } else {
      await setDoc(ref, {
        id,
        userId: uid,
        name: values.name.trim(),
        company: (values.company || '').trim(),
        email: values.email.trim(),
        phone: (values.phone || '').trim(),
        address: (values.address || '').trim(),
        currency: values.currency,
        status: values.status,
        notes: (values.notes || '').trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'created', 'client', id, `Added new client ${values.name.trim()}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteClient(uid: string, client: Client) {
  const path = `users/${uid}/clients/${client.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'clients', client.id));
    await logActivity(uid, 'deleted', 'client', client.id, `Removed client ${client.name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- PROJECTS ----------------

export async function saveProject(uid: string, values: ProjectFormValues, existingId?: string): Promise<string> {
  const id = existingId || generateDocId('prj');
  const path = `users/${uid}/projects/${id}`;
  const ref = doc(db, 'users', uid, 'projects', id);
  try {
    if (existingId) {
      await updateDoc(ref, {
        clientId: values.clientId,
        name: values.name.trim(),
        description: (values.description || '').trim(),
        budget: roundMoney(Number(values.budget) || 0),
        currency: values.currency,
        startDate: values.startDate,
        deadline: values.deadline,
        priority: values.priority,
        status: values.status,
        progress: Math.min(100, Math.max(0, Math.round(Number(values.progress) || 0))),
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'updated', 'project', id, `Updated project ${values.name.trim()}`);
    } else {
      await setDoc(ref, {
        id,
        userId: uid,
        clientId: values.clientId,
        name: values.name.trim(),
        description: (values.description || '').trim(),
        budget: roundMoney(Number(values.budget) || 0),
        currency: values.currency,
        startDate: values.startDate,
        deadline: values.deadline,
        priority: values.priority,
        status: values.status,
        progress: Math.min(100, Math.max(0, Math.round(Number(values.progress) || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'created', 'project', id, `Created project ${values.name.trim()}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateProjectQuickStatus(
  uid: string,
  project: Project,
  status: ProjectStatus,
  progress?: number
) {
  const path = `users/${uid}/projects/${project.id}`;
  try {
    const nextProgress =
      progress !== undefined
        ? progress
        : status === 'completed'
        ? 100
        : project.progress === 100
        ? 75
        : project.progress;
    await updateDoc(doc(db, 'users', uid, 'projects', project.id), {
      status,
      progress: nextProgress,
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, 'updated', 'project', project.id, `Moved "${project.name}" to ${status.replace('_', ' ')}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(uid: string, project: Project) {
  const path = `users/${uid}/projects/${project.id}`;
  try {
    const batch = writeBatch(db);
    const taskSnap = await getDocs(
      query(userCol(uid, 'tasks'), where('userId', '==', uid), where('projectId', '==', project.id))
    );
    taskSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'projects', project.id));
    await batch.commit();
    await logActivity(uid, 'deleted', 'project', project.id, `Deleted project ${project.name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- TASKS ----------------

export async function saveTask(uid: string, values: TaskFormValues, existingId?: string): Promise<string> {
  const id = existingId || generateDocId('tsk');
  const path = `users/${uid}/tasks/${id}`;
  const ref = doc(db, 'users', uid, 'tasks', id);
  const completedDate = values.status === 'done' ? getTodayISO() : '';
  try {
    if (existingId) {
      await updateDoc(ref, {
        projectId: values.projectId,
        parentTaskId: values.parentTaskId || '',
        title: values.title.trim(),
        description: (values.description || '').trim(),
        dueDate: values.dueDate,
        priority: values.priority,
        status: values.status,
        completedDate,
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'updated', 'task', id, `Updated task "${values.title.trim()}"`);
    } else {
      await setDoc(ref, {
        id,
        userId: uid,
        projectId: values.projectId,
        parentTaskId: values.parentTaskId || '',
        title: values.title.trim(),
        description: (values.description || '').trim(),
        dueDate: values.dueDate,
        priority: values.priority,
        status: values.status,
        completedDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity(uid, 'created', 'task', id, `Added task "${values.title.trim()}"`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleTaskStatus(uid: string, task: Task, nextStatus: TaskStatus) {
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
      status: nextStatus,
      completedDate: nextStatus === 'done' ? getTodayISO() : '',
      updatedAt: serverTimestamp(),
    });
    if (nextStatus === 'done') {
      await logActivity(uid, 'completed', 'task', task.id, `Completed task "${task.title}"`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, task: Task) {
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    const batch = writeBatch(db);
    const subSnap = await getDocs(
      query(userCol(uid, 'tasks'), where('userId', '==', uid), where('parentTaskId', '==', task.id))
    );
    subSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'tasks', task.id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- PROPOSALS ----------------

export async function getProposalItems(uid: string, proposalId: string): Promise<ProposalItem[]> {
  const path = `users/${uid}/proposals/${proposalId}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'proposals', proposalId, 'items'), where('userId', '==', uid))
    );
    return snap.docs
      .map((d) => d.data() as ProposalItem)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProposal(
  uid: string,
  values: ProposalFormValues,
  existingId?: string
): Promise<string> {
  const id = existingId || generateDocId('prop');
  const path = `users/${uid}/proposals/${id}`;
  const proposalRef = doc(db, 'users', uid, 'proposals', id);

  const deliverables = (values.deliverablesText || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 25);

  const normalizedItems: LineItemInput[] = values.items.map((item, idx) => {
    const qty = roundMoney(Number(item.quantity) || 1);
    const price = roundMoney(Number(item.unitPrice) || 0);
    return {
      description: item.description.trim(),
      quantity: qty,
      unitPrice: price,
      lineTotal: roundMoney(qty * price),
      sortOrder: idx,
    };
  });

  const totalAmount = roundMoney(normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0));

  try {
    const batch = writeBatch(db);

    if (existingId) {
      const existingItemsSnap = await getDocs(
        query(collection(db, 'users', uid, 'proposals', id, 'items'), where('userId', '==', uid))
      );
      existingItemsSnap.docs.forEach((d) => batch.delete(d.ref));

      batch.update(proposalRef, {
        clientId: values.clientId,
        proposalNumber: values.proposalNumber.trim(),
        title: values.title.trim(),
        scopeOfWork: (values.scopeOfWork || '').trim(),
        deliverables,
        timeline: (values.timeline || '').trim(),
        terms: (values.terms || '').trim(),
        currency: values.currency,
        totalAmount,
        expirationDate: values.expirationDate,
        status: values.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(proposalRef, {
        id,
        userId: uid,
        clientId: values.clientId,
        proposalNumber: values.proposalNumber.trim(),
        title: values.title.trim(),
        scopeOfWork: (values.scopeOfWork || '').trim(),
        deliverables,
        timeline: (values.timeline || '').trim(),
        terms: (values.terms || '').trim(),
        currency: values.currency,
        totalAmount,
        expirationDate: values.expirationDate,
        status: values.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    normalizedItems.forEach((item) => {
      const itemId = generateDocId('pit');
      const itemRef = doc(db, 'users', uid, 'proposals', id, 'items', itemId);
      batch.set(itemRef, {
        id: itemId,
        userId: uid,
        proposalId: id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        sortOrder: item.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    await logActivity(
      uid,
      existingId ? 'updated' : 'created',
      'proposal',
      id,
      `${existingId ? 'Updated' : 'Created'} proposal ${values.proposalNumber} (${values.title.trim()})`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateProposalStatus(uid: string, proposal: Proposal, status: ProposalStatus) {
  const path = `users/${uid}/proposals/${proposal.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'proposals', proposal.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, 'updated', 'proposal', proposal.id, `Marked proposal ${proposal.proposalNumber} as ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProposal(uid: string, proposal: Proposal) {
  const path = `users/${uid}/proposals/${proposal.id}`;
  try {
    const batch = writeBatch(db);
    const itemsSnap = await getDocs(
      query(collection(db, 'users', uid, 'proposals', proposal.id, 'items'), where('userId', '==', uid))
    );
    itemsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'proposals', proposal.id));
    await batch.commit();
    await logActivity(uid, 'deleted', 'proposal', proposal.id, `Deleted proposal ${proposal.proposalNumber}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- INVOICES & PAYMENTS ----------------

export async function getInvoiceItems(uid: string, invoiceId: string): Promise<InvoiceItem[]> {
  const path = `users/${uid}/invoices/${invoiceId}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'invoices', invoiceId, 'items'), where('userId', '==', uid))
    );
    return snap.docs
      .map((d) => d.data() as InvoiceItem)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function computeInvoiceStatus(
  totalAmount: number,
  amountPaid: number,
  dueDate: string
): InvoiceStatus {
  if (amountPaid >= totalAmount - 0.01 && totalAmount > 0) return 'paid';
  if (amountPaid > 0.009) return 'partially_paid';
  if (dueDate < getTodayISO()) return 'overdue';
  return 'unpaid';
}

export async function saveInvoice(
  uid: string,
  values: InvoiceFormValues,
  existingInvoice?: Invoice
): Promise<string> {
  const id = existingInvoice?.id || generateDocId('inv');
  const path = `users/${uid}/invoices/${id}`;
  const invoiceRef = doc(db, 'users', uid, 'invoices', id);

  const normalizedItems: LineItemInput[] = values.items.map((item, idx) => {
    const qty = roundMoney(Number(item.quantity) || 1);
    const price = roundMoney(Number(item.unitPrice) || 0);
    return {
      description: item.description.trim(),
      quantity: qty,
      unitPrice: price,
      lineTotal: roundMoney(qty * price),
      sortOrder: idx,
    };
  });

  const subtotal = roundMoney(normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0));
  const taxRate = roundMoney(Number(values.taxRate) || 0);
  const taxAmount = roundMoney((subtotal * taxRate) / 100);
  const totalAmount = roundMoney(subtotal + taxAmount);
  const amountPaid = existingInvoice ? roundMoney(existingInvoice.amountPaid) : 0;
  const status = computeInvoiceStatus(totalAmount, amountPaid, values.dueDate);

  try {
    const batch = writeBatch(db);

    if (existingInvoice) {
      const existingItemsSnap = await getDocs(
        query(collection(db, 'users', uid, 'invoices', id, 'items'), where('userId', '==', uid))
      );
      existingItemsSnap.docs.forEach((d) => batch.delete(d.ref));

      batch.update(invoiceRef, {
        clientId: values.clientId,
        projectId: values.projectId || '',
        invoiceNumber: values.invoiceNumber.trim(),
        issueDate: values.issueDate,
        dueDate: values.dueDate,
        currency: values.currency,
        taxRate,
        subtotal,
        taxAmount,
        totalAmount,
        amountPaid,
        status,
        notes: (values.notes || '').trim(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(invoiceRef, {
        id,
        userId: uid,
        clientId: values.clientId,
        projectId: values.projectId || '',
        invoiceNumber: values.invoiceNumber.trim(),
        issueDate: values.issueDate,
        dueDate: values.dueDate,
        currency: values.currency,
        taxRate,
        subtotal,
        taxAmount,
        totalAmount,
        amountPaid: 0,
        status,
        notes: (values.notes || '').trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    normalizedItems.forEach((item) => {
      const itemId = generateDocId('iit');
      const itemRef = doc(db, 'users', uid, 'invoices', id, 'items', itemId);
      batch.set(itemRef, {
        id: itemId,
        userId: uid,
        invoiceId: id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        sortOrder: item.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    await logActivity(
      uid,
      existingInvoice ? 'updated' : 'created',
      'invoice',
      id,
      `${existingInvoice ? 'Updated' : 'Issued'} invoice ${values.invoiceNumber.trim()}`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, existingInvoice ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteInvoice(uid: string, invoice: Invoice) {
  const path = `users/${uid}/invoices/${invoice.id}`;
  try {
    const batch = writeBatch(db);
    const itemsSnap = await getDocs(
      query(collection(db, 'users', uid, 'invoices', invoice.id, 'items'), where('userId', '==', uid))
    );
    itemsSnap.docs.forEach((d) => batch.delete(d.ref));

    const paySnap = await getDocs(
      query(userCol(uid, 'payments'), where('userId', '==', uid), where('invoiceId', '==', invoice.id))
    );
    paySnap.docs.forEach((d) => batch.delete(d.ref));

    batch.delete(doc(db, 'users', uid, 'invoices', invoice.id));
    await batch.commit();
    await logActivity(uid, 'deleted', 'invoice', invoice.id, `Deleted invoice ${invoice.invoiceNumber}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordPayment(
  uid: string,
  invoice: Invoice,
  values: PaymentFormValues
): Promise<string> {
  const paymentId = generateDocId('pay');
  const path = `users/${uid}/payments/${paymentId}`;
  const amount = roundMoney(Number(values.amount));
  const nextAmountPaid = roundMoney(Math.min(invoice.totalAmount, invoice.amountPaid + amount));
  const nextStatus = computeInvoiceStatus(invoice.totalAmount, nextAmountPaid, invoice.dueDate);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'payments', paymentId), {
      id: paymentId,
      userId: uid,
      invoiceId: invoice.id,
      clientId: invoice.clientId,
      amount,
      currency: invoice.currency,
      paymentDate: values.paymentDate,
      method: values.method,
      reference: (values.reference || '').trim(),
      notes: (values.notes || '').trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid, 'invoices', invoice.id), {
      amountPaid: nextAmountPaid,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const notifId = generateDocId('ntf');
    batch.set(doc(db, 'users', uid, 'notifications', notifId), {
      id: notifId,
      userId: uid,
      type: 'payment_received',
      title: `Payment recorded for ${invoice.invoiceNumber}`,
      message: `Received ${amount.toFixed(2)} ${invoice.currency} (${nextStatus === 'paid' ? 'Paid in full' : 'Partial payment'}).`,
      entityType: 'invoice',
      entityId: invoice.id,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await logActivity(
      uid,
      'payment',
      'payment',
      paymentId,
      `Recorded ${amount.toFixed(2)} ${invoice.currency} payment for ${invoice.invoiceNumber}`
    );
    return paymentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePayment(uid: string, payment: Payment, invoice?: Invoice) {
  const path = `users/${uid}/payments/${payment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'payments', payment.id));
    if (invoice) {
      const nextPaid = Math.max(0, roundMoney(invoice.amountPaid - payment.amount));
      const nextStatus = computeInvoiceStatus(invoice.totalAmount, nextPaid, invoice.dueDate);
      batch.update(doc(db, 'users', uid, 'invoices', invoice.id), {
        amountPaid: nextPaid,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logActivity(uid, 'deleted', 'payment', payment.id, `Removed payment of ${payment.amount.toFixed(2)} ${payment.currency}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- NOTIFICATIONS ----------------

export async function markNotificationRead(uid: string, notificationId: string, isRead = true) {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      isRead,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, notifications: NotificationItem[]) {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 400).forEach((n) => {
      batch.update(doc(db, 'users', uid, 'notifications', n.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(uid: string, notificationId: string) {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDeadlineAndOverdueAlerts(
  uid: string,
  invoices: Invoice[],
  tasks: Task[],
  proposals: Proposal[],
  existingNotifications: NotificationItem[]
) {
  const today = getTodayISO();
  const soon = addDaysISO(today, 3);
  const existingKeys = new Set(existingNotifications.map((n) => `${n.type}:${n.entityId}`));
  const batch = writeBatch(db);
  let ops = 0;

  for (const inv of invoices) {
    if (inv.status !== 'paid' && inv.dueDate < today && !existingKeys.has(`overdue_invoice:${inv.id}`)) {
      const nid = generateDocId('ntf');
      batch.set(doc(db, 'users', uid, 'notifications', nid), {
        id: nid,
        userId: uid,
        type: 'overdue_invoice',
        title: `Overdue invoice ${inv.invoiceNumber}`,
        message: `Invoice ${inv.invoiceNumber} was due on ${inv.dueDate} and still has an open balance.`,
        entityType: 'invoice',
        entityId: inv.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops++;
    }
    if (inv.status === 'unpaid' && inv.dueDate < today) {
      batch.update(doc(db, 'users', uid, 'invoices', inv.id), {
        status: 'overdue',
        updatedAt: serverTimestamp(),
      });
      ops++;
    }
  }

  for (const task of tasks) {
    if (task.status !== 'done' && task.dueDate <= soon && !existingKeys.has(`deadline:${task.id}`)) {
      const nid = generateDocId('ntf');
      const isOverdue = task.dueDate < today;
      batch.set(doc(db, 'users', uid, 'notifications', nid), {
        id: nid,
        userId: uid,
        type: 'deadline',
        title: isOverdue ? `Overdue task: ${task.title}` : `Upcoming deadline: ${task.title}`,
        message: `Due ${task.dueDate}. Check your Tasks queue to stay on schedule.`,
        entityType: 'task',
        entityId: task.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops++;
    }
  }

  for (const prop of proposals) {
    if (prop.status === 'sent' && prop.expirationDate <= soon && !existingKeys.has(`proposal_expiring:${prop.id}`)) {
      const nid = generateDocId('ntf');
      batch.set(doc(db, 'users', uid, 'notifications', nid), {
        id: nid,
        userId: uid,
        type: 'proposal_expiring',
        title: `Proposal ${prop.proposalNumber} expiring`,
        message: `"${prop.title}" expires on ${prop.expirationDate}.`,
        entityType: 'proposal',
        entityId: prop.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops++;
    }
  }

  if (ops > 0) {
    try {
      await batch.commit();
    } catch (error) {
      console.warn('Alert sync skipped:', error);
    }
  }
}

// ---------------- SAMPLE PORTFOLIO DATA ----------------

export async function loadSamplePortfolio(uid: string) {
  const path = `users/${uid}`;
  const today = getTodayISO();
  const monthAgo = (months: number, day = 12) => {
    const d = new Date();
    d.setMonth(d.getMonth() - months);
    d.setDate(day);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  try {
    const batch = writeBatch(db);

    const c1 = generateDocId('cli');
    const c2 = generateDocId('cli');
    const c3 = generateDocId('cli');
    const c4 = generateDocId('cli');

    const clientsData = [
      {
        id: c1,
        name: 'Elena Vance',
        company: 'Northstar Logistics',
        email: 'elena@northstarlogistics.io',
        phone: '+1 (415) 555-0142',
        address: '450 Mission St, San Francisco, CA',
        currency: 'USD',
        status: 'active',
        notes: 'Retained for B2B fleet portal redesign and design system.',
      },
      {
        id: c2,
        name: 'Henrik Lindqvist',
        company: 'Nordic FinTech AB',
        email: 'henrik@nordicfintech.se',
        phone: '+46 8 501 240 10',
        address: 'Kungsgatan 44, Stockholm',
        currency: 'EUR',
        status: 'active',
        notes: 'Quarterly UX audits and analytics dashboard engineering.',
      },
      {
        id: c3,
        name: 'Claire Beaumont',
        company: 'Atelier Lumiere',
        email: 'claire@atelierlumiere.co.uk',
        phone: '+44 20 7946 0821',
        address: '19 Clerkenwell Rd, London',
        currency: 'GBP',
        status: 'active',
        notes: 'Custom e-commerce storefront optimization.',
      },
      {
        id: c4,
        name: 'Marcus Chen',
        company: 'Kinetix Robotics',
        email: 'm.chen@kinetix.ai',
        phone: '+1 (650) 555-0198',
        address: '800 Middlefield Rd, Palo Alto, CA',
        currency: 'USD',
        status: 'lead',
        notes: 'Evaluating Q1 telemetry dashboard proposal.',
      },
    ];

    clientsData.forEach((c) => {
      batch.set(doc(db, 'users', uid, 'clients', c.id), {
        ...c,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const p1 = generateDocId('prj');
    const p2 = generateDocId('prj');
    const p3 = generateDocId('prj');
    const p4 = generateDocId('prj');

    const projectsData = [
      {
        id: p1,
        clientId: c1,
        name: 'Fleet Telemetry Portal v2',
        description: 'End-to-end operational portal for dispatchers with live route tracking and billing exports.',
        budget: 14500,
        currency: 'USD',
        startDate: monthAgo(2, 1),
        deadline: addDaysISO(today, 14),
        priority: 'high',
        status: 'in_progress',
        progress: 68,
      },
      {
        id: p2,
        clientId: c2,
        name: 'Treasury Reporting Suite',
        description: 'Interactive multi-currency cashflow reporting and compliance export workspace.',
        budget: 9800,
        currency: 'EUR',
        startDate: monthAgo(1, 5),
        deadline: addDaysISO(today, 5),
        priority: 'urgent',
        status: 'review',
        progress: 90,
      },
      {
        id: p3,
        clientId: c3,
        name: 'Editorial Flagship Storefront',
        description: 'High-conversion bespoke lighting storefront and lookbook checkout.',
        budget: 7200,
        currency: 'GBP',
        startDate: monthAgo(4, 3),
        deadline: monthAgo(1, 20),
        priority: 'medium',
        status: 'completed',
        progress: 100,
      },
      {
        id: p4,
        clientId: c4,
        name: 'Kinetix Operator Console',
        description: 'Discovery architecture and interactive prototype for warehouse robotics operators.',
        budget: 11000,
        currency: 'USD',
        startDate: addDaysISO(today, 3),
        deadline: addDaysISO(today, 45),
        priority: 'medium',
        status: 'planning',
        progress: 15,
      },
    ];

    projectsData.forEach((p) => {
      batch.set(doc(db, 'users', uid, 'projects', p.id), {
        ...p,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const t1 = generateDocId('tsk');
    const t2 = generateDocId('tsk');
    const t3 = generateDocId('tsk');
    const t4 = generateDocId('tsk');
    const t5 = generateDocId('tsk');
    const t6 = generateDocId('tsk');

    const tasksData = [
      {
        id: t1,
        projectId: p1,
        parentTaskId: '',
        title: 'Finalize dispatcher route filter table',
        description: 'Implement sortable columns and bulk CSV export.',
        dueDate: addDaysISO(today, 2),
        priority: 'high',
        status: 'in_progress',
        completedDate: '',
      },
      {
        id: t2,
        projectId: p1,
        parentTaskId: t1,
        title: 'Add keyboard shortcut navigation to route rows',
        description: 'Support arrow key focus and quick-inspect drawer.',
        dueDate: addDaysISO(today, 2),
        priority: 'medium',
        status: 'todo',
        completedDate: '',
      },
      {
        id: t3,
        projectId: p2,
        parentTaskId: '',
        title: 'Client sign-off walkthrough on EUR reconciliation charts',
        description: 'Present final Q4 currency breakdown to Henrik.',
        dueDate: addDaysISO(today, -1),
        priority: 'urgent',
        status: 'todo',
        completedDate: '',
      },
      {
        id: t4,
        projectId: p2,
        parentTaskId: '',
        title: 'Optimize PDF ledger export typography',
        description: 'Ensure tabular alignment across all totals.',
        dueDate: addDaysISO(today, 4),
        priority: 'medium',
        status: 'done',
        completedDate: today,
      },
      {
        id: t5,
        projectId: p3,
        parentTaskId: '',
        title: 'Production launch checklist & DNS cutover',
        description: 'Verified SSL, Lighthouse performance, and checkout webhooks.',
        dueDate: monthAgo(1, 18),
        priority: 'high',
        status: 'done',
        completedDate: monthAgo(1, 18),
      },
      {
        id: t6,
        projectId: p4,
        parentTaskId: '',
        title: 'Draft robotics telemetry information architecture',
        description: 'Outline main cockpit modules prior to sprint kickoff.',
        dueDate: addDaysISO(today, 7),
        priority: 'low',
        status: 'todo',
        completedDate: '',
      },
    ];

    tasksData.forEach((t) => {
      batch.set(doc(db, 'users', uid, 'tasks', t.id), {
        ...t,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // Proposals
    const prop1 = generateDocId('prop');
    const prop2 = generateDocId('prop');
    const prop3 = generateDocId('prop');

    const proposalsData = [
      {
        id: prop1,
        clientId: c1,
        proposalNumber: 'PROP-2026-01',
        title: 'Fleet Telemetry Portal Phase 2',
        scopeOfWork: 'Design and full-stack engineering of Northstar Logistics dispatch portal, including live map status, billing automation, and role permissions.',
        deliverables: [
          'Component design system & interactive Figma spec',
          'Responsive React dispatcher workspace',
          'Automated CSV & PDF billing statements',
        ],
        timeline: '6 weeks across 3 bi-weekly milestones',
        terms: '50% deposit upon acceptance, 25% at Beta review, 25% on final production launch.',
        currency: 'USD',
        totalAmount: 14500,
        expirationDate: addDaysISO(today, 30),
        status: 'accepted',
        items: [
          { description: 'UX Architecture & Design System', quantity: 1, unitPrice: 4500 },
          { description: 'Frontend Workspace Engineering', quantity: 1, unitPrice: 7500 },
          { description: 'QA, Accessibility & Launch Support', quantity: 1, unitPrice: 2500 },
        ],
      },
      {
        id: prop2,
        clientId: c4,
        proposalNumber: 'PROP-2026-02',
        title: 'Kinetix Operator Console & Alerting',
        scopeOfWork: 'Build real-time warehouse robot fleet console with anomaly diagnostics and shift handoff reporting.',
        deliverables: [
          'Live operator queue & shift summary',
          'Hardware telemetry charts & alert thresholds',
        ],
        timeline: '4 weeks sprint delivery',
        terms: 'Net 15 upon milestone sign-off. Valid for 14 days.',
        currency: 'USD',
        totalAmount: 11000,
        expirationDate: addDaysISO(today, 2),
        status: 'sent',
        items: [
          { description: 'Discovery & Prototype Sprint', quantity: 1, unitPrice: 3500 },
          { description: 'Operator Console Implementation', quantity: 1, unitPrice: 7500 },
        ],
      },
      {
        id: prop3,
        clientId: c2,
        proposalNumber: 'PROP-2026-03',
        title: 'Q1 Mobile Companion App Concept',
        scopeOfWork: 'Executive mobile dashboard companion for Nordic FinTech treasury approvals.',
        deliverables: ['Interactive iOS/Android web prototype'],
        timeline: '2 weeks',
        terms: 'Fixed fee upon approval.',
        currency: 'EUR',
        totalAmount: 4200,
        expirationDate: addDaysISO(today, 20),
        status: 'draft',
        items: [{ description: 'Mobile UX Concept & Prototype', quantity: 1, unitPrice: 4200 }],
      },
    ];

    proposalsData.forEach((pr) => {
      const { items, ...rest } = pr;
      batch.set(doc(db, 'users', uid, 'proposals', pr.id), {
        ...rest,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      items.forEach((item, idx) => {
        const iid = generateDocId('pit');
        batch.set(doc(db, 'users', uid, 'proposals', pr.id, 'items', iid), {
          id: iid,
          userId: uid,
          proposalId: pr.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: roundMoney(item.quantity * item.unitPrice),
          sortOrder: idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });

    // Invoices & Payments
    const inv1 = generateDocId('inv');
    const inv2 = generateDocId('inv');
    const inv3 = generateDocId('inv');
    const inv4 = generateDocId('inv');

    const invoicesData = [
      {
        id: inv1,
        clientId: c1,
        projectId: p1,
        invoiceNumber: 'INV-1001',
        issueDate: monthAgo(3, 4),
        dueDate: monthAgo(3, 18),
        currency: 'USD',
        taxRate: 0,
        subtotal: 7250,
        taxAmount: 0,
        totalAmount: 7250,
        amountPaid: 7250,
        status: 'paid',
        notes: '50% kickoff deposit for Fleet Telemetry Portal v2.',
        items: [{ description: 'Fleet Telemetry Portal — Milestone 1 Deposit (50%)', quantity: 1, unitPrice: 7250 }],
      },
      {
        id: inv2,
        clientId: c3,
        projectId: p3,
        invoiceNumber: 'INV-1002',
        issueDate: monthAgo(2, 10),
        dueDate: monthAgo(2, 24),
        currency: 'GBP',
        taxRate: 20,
        subtotal: 6000,
        taxAmount: 1200,
        totalAmount: 7200,
        amountPaid: 7200,
        status: 'paid',
        notes: 'Final invoice for Editorial Flagship Storefront.',
        items: [
          { description: 'Custom Storefront Theme & Product Grid', quantity: 1, unitPrice: 4500 },
          { description: 'Checkout & Performance Optimization', quantity: 1, unitPrice: 1500 },
        ],
      },
      {
        id: inv3,
        clientId: c2,
        projectId: p2,
        invoiceNumber: 'INV-1003',
        issueDate: monthAgo(1, 8),
        dueDate: addDaysISO(today, 10),
        currency: 'EUR',
        taxRate: 0,
        subtotal: 9800,
        taxAmount: 0,
        totalAmount: 9800,
        amountPaid: 4900,
        status: 'partially_paid',
        notes: '50% paid at kickoff; remaining balance due upon final review.',
        items: [
          { description: 'Treasury Reporting Suite — Architecture & Charts', quantity: 1, unitPrice: 6800 },
          { description: 'Compliance Export Engine', quantity: 1, unitPrice: 3000 },
        ],
      },
      {
        id: inv4,
        clientId: c1,
        projectId: p1,
        invoiceNumber: 'INV-1004',
        issueDate: addDaysISO(today, -20),
        dueDate: addDaysISO(today, -4),
        currency: 'USD',
        taxRate: 0,
        subtotal: 3625,
        taxAmount: 0,
        totalAmount: 3625,
        amountPaid: 0,
        status: 'overdue',
        notes: 'Milestone 2 beta delivery installment (25%).',
        items: [{ description: 'Fleet Telemetry Portal — Milestone 2 Beta Delivery', quantity: 1, unitPrice: 3625 }],
      },
    ];

    invoicesData.forEach((inv) => {
      const { items, ...rest } = inv;
      batch.set(doc(db, 'users', uid, 'invoices', inv.id), {
        ...rest,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      items.forEach((item, idx) => {
        const iid = generateDocId('iit');
        batch.set(doc(db, 'users', uid, 'invoices', inv.id, 'items', iid), {
          id: iid,
          userId: uid,
          invoiceId: inv.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: roundMoney(item.quantity * item.unitPrice),
          sortOrder: idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });

    const paymentsData = [
      {
        id: generateDocId('pay'),
        invoiceId: inv1,
        clientId: c1,
        amount: 7250,
        currency: 'USD',
        paymentDate: monthAgo(3, 15),
        method: 'bank_transfer',
        reference: 'ACH-88421',
        notes: 'Initial deposit cleared',
      },
      {
        id: generateDocId('pay'),
        invoiceId: inv2,
        clientId: c3,
        amount: 7200,
        currency: 'GBP',
        paymentDate: monthAgo(2, 21),
        method: 'stripe',
        reference: 'STR-44109',
        notes: 'Paid via corporate card',
      },
      {
        id: generateDocId('pay'),
        invoiceId: inv3,
        clientId: c2,
        amount: 4900,
        currency: 'EUR',
        paymentDate: monthAgo(0, 5),
        method: 'bank_transfer',
        reference: 'SEPA-20911',
        notes: '50% kickoff transfer',
      },
    ];

    paymentsData.forEach((pay) => {
      batch.set(doc(db, 'users', uid, 'payments', pay.id), {
        ...pay,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const actId = generateDocId('act');
    batch.set(doc(db, 'users', uid, 'activities', actId), {
      id: actId,
      userId: uid,
      action: 'seeded',
      entityType: 'workspace',
      entityId: uid,
      summary: 'Loaded sample freelance portfolio across 4 clients, 4 projects, and 4 invoices',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(userDoc(uid), {
      sampleDataLoaded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAllWorkspaceData(uid: string) {
  const path = `users/${uid}`;
  try {
    const colNames = ['clients', 'projects', 'tasks', 'payments', 'notifications', 'activities'];
    const docsToDelete: Array<ReturnType<typeof doc>> = [];

    for (const colName of colNames) {
      const snap = await getDocs(query(userCol(uid, colName), where('userId', '==', uid)));
      snap.docs.forEach((d) => docsToDelete.push(d.ref));
    }

    const propSnap = await getDocs(query(userCol(uid, 'proposals'), where('userId', '==', uid)));
    for (const pDoc of propSnap.docs) {
      const items = await getDocs(
        query(collection(db, 'users', uid, 'proposals', pDoc.id, 'items'), where('userId', '==', uid))
      );
      items.docs.forEach((it) => docsToDelete.push(it.ref));
      docsToDelete.push(pDoc.ref);
    }

    const invSnap = await getDocs(query(userCol(uid, 'invoices'), where('userId', '==', uid)));
    for (const iDoc of invSnap.docs) {
      const items = await getDocs(
        query(collection(db, 'users', uid, 'invoices', iDoc.id, 'items'), where('userId', '==', uid))
      );
      items.docs.forEach((it) => docsToDelete.push(it.ref));
      docsToDelete.push(iDoc.ref);
    }

    for (let i = 0; i < docsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      docsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      if (i + 400 >= docsToDelete.length) {
        batch.update(userDoc(uid), {
          sampleDataLoaded: false,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (docsToDelete.length === 0) {
      await updateDoc(userDoc(uid), {
        sampleDataLoaded: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function convertProposalToProject(uid: string, proposal: Proposal): Promise<string> {
  const id = generateDocId('prj');
  const today = getTodayISO();
  const path = `users/${uid}/projects/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'projects', id), {
      id,
      userId: uid,
      clientId: proposal.clientId,
      name: proposal.title,
      description: proposal.scopeOfWork,
      budget: proposal.totalAmount,
      currency: proposal.currency,
      startDate: today,
      deadline: addDaysISO(today, 30),
      priority: 'medium',
      status: 'planning',
      progress: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, 'created', 'project', id, `Converted proposal ${proposal.proposalNumber} into project`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function convertProposalToInvoice(
  uid: string,
  proposal: Proposal,
  items: ProposalItem[],
  profile: UserProfile
): Promise<string> {
  const today = getTodayISO();
  const invoiceNumber = `${profile.invoicePrefix || 'INV'}-${Math.floor(1000 + Math.random() * 9000)}`;
  const values: InvoiceFormValues = {
    clientId: proposal.clientId,
    projectId: '',
    invoiceNumber,
    issueDate: today,
    dueDate: addDaysISO(today, 14),
    currency: proposal.currency,
    taxRate: profile.defaultTaxRate || 0,
    notes: `Generated from proposal ${proposal.proposalNumber}: ${proposal.title}`,
    items:
      items.length > 0
        ? items.map((it) => ({
            description: it.description,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          }))
        : [{ description: proposal.title, quantity: 1, unitPrice: proposal.totalAmount }],
  };
  return saveInvoice(uid, values);
}

export type { ActivityItem, InvoiceItem, ProposalItem };
