import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { toast } from 'sonner';
import { auth, googleAuthProvider, testConnection } from '@/lib/firebase';
import {
  ensureUserProfile,
  subscribeUserCollection,
  subscribeUserProfile,
  syncDeadlineAndOverdueAlerts,
} from '@/lib/firestore-service';
import type {
  ActivityItem,
  AppSection,
  Client,
  Invoice,
  NotificationItem,
  Payment,
  Project,
  Proposal,
  Task,
  UserProfile,
} from '@/types';

interface WorkspaceContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  dataLoading: boolean;
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  proposals: Proposal[];
  invoices: Invoice[];
  payments: Payment[];
  notifications: NotificationItem[];
  activities: ActivityItem[];
  activeSection: AppSection;
  setActiveSection: (section: AppSection) => void;
  selectedClientId: string | null;
  setSelectedClientId: (clientId: string | null) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  signingIn: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const syncedRef = useRef(false);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        setClients([]);
        setProjects([]);
        setTasks([]);
        setProposals([]);
        setInvoices([]);
        setPayments([]);
        setNotifications([]);
        setActivities([]);
        setDataLoading(false);
        syncedRef.current = false;
        return;
      }

      setDataLoading(true);
      try {
        const ensured = await ensureUserProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        });
        setProfile(ensured);
      } catch (error) {
        console.error('Failed to ensure profile:', error);
        toast.error('Could not load your user profile.');
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount++;
      if (loadedCount >= 8) {
        setDataLoading(false);
      }
    };

    const unsubs = [
      subscribeUserProfile(uid, (p) => {
        if (p) setProfile(p);
      }),
      subscribeUserCollection<Client>(uid, 'clients', (data) => {
        setClients(data.sort((a, b) => a.name.localeCompare(b.name)));
        markLoaded();
      }),
      subscribeUserCollection<Project>(uid, 'projects', (data) => {
        setProjects(data.sort((a, b) => a.deadline.localeCompare(b.deadline)));
        markLoaded();
      }),
      subscribeUserCollection<Task>(uid, 'tasks', (data) => {
        setTasks(data.sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
        markLoaded();
      }),
      subscribeUserCollection<Proposal>(uid, 'proposals', (data) => {
        setProposals(data.sort((a, b) => b.proposalNumber.localeCompare(a.proposalNumber)));
        markLoaded();
      }),
      subscribeUserCollection<Invoice>(uid, 'invoices', (data) => {
        setInvoices(data.sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
        markLoaded();
      }),
      subscribeUserCollection<Payment>(uid, 'payments', (data) => {
        setPayments(data.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)));
        markLoaded();
      }),
      subscribeUserCollection<NotificationItem>(uid, 'notifications', (data) => {
        setNotifications(
          data.sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
            return tb - ta;
          })
        );
        markLoaded();
      }),
      subscribeUserCollection<ActivityItem>(uid, 'activities', (data) => {
        setActivities(
          data
            .sort((a, b) => {
              const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
              const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
              return tb - ta;
            })
            .slice(0, 30)
        );
        markLoaded();
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user]);

  useEffect(() => {
    if (!user || dataLoading || syncedRef.current) return;
    if (invoices.length === 0 && tasks.length === 0 && proposals.length === 0) return;
    syncedRef.current = true;
    void syncDeadlineAndOverdueAlerts(user.uid, invoices, tasks, proposals, notifications);
  }, [user, dataLoading, invoices, tasks, proposals, notifications]);

  const signInWithGoogle = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      toast.success('Signed in to FreelanceHub');
    } catch (error) {
      console.error('Sign in failed:', error);
      toast.error('Google Sign-In was cancelled or failed. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setActiveSection('dashboard');
      setSelectedClientId(null);
      toast.success('Signed out');
    } catch {
      toast.error('Failed to sign out.');
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        authReady,
        user,
        profile,
        dataLoading,
        clients,
        projects,
        tasks,
        proposals,
        invoices,
        payments,
        notifications,
        activities,
        activeSection,
        setActiveSection,
        selectedClientId,
        setSelectedClientId,
        signInWithGoogle,
        logout,
        signingIn,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
