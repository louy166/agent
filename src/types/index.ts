// ============================================================
// src/types/index.ts — Types TypeScript globaux
// ============================================================

// ── Utilisateur ───────────────────────────────────────────────
export interface User {
    id: number;
    name: string;
    role: string;
    initials: string;
    phone?: string;
}

// ── Agence ───────────────────────────────────────────────────
export interface Agency {
    id: number;
    name: string;
    balance: number;
    todayChange: number;
    icon: string;
}

// ── Transaction ───────────────────────────────────────────────
export interface Transaction {
    id: number;
    name: string;
    amount: number;
    agency: string;
    date: string;
    type: 'deposit' | 'withdrawal' | 'transfer';
    status: 'completed' | 'pending' | 'cancelled';
}

// ── Statistiques ─────────────────────────────────────────────
export interface Stats {
    withdrawals: number;
    withdrawalCount: number;
    deposits: number;
    depositCount: number;
    pending: number;
    delegations: number;
}

// ── Dashboard complet ─────────────────────────────────────────
export interface DashboardData {
    user: User;
    totalBalance: number;
    todayDeposits: number;
    todayWithdrawals: number;
    transactionCount: number;
    agencies: Agency[];
    stats: Stats;
    recentTransactions: Transaction[];
}

// ── Auth ──────────────────────────────────────────────────────
export interface AuthResponse {
    token: string;
    type: string;
    agentId: number;
    name: string;
    role: string;
}

// ── Navigation ────────────────────────────────────────────────
export type RootStackParamList = {
    Login: undefined;
    MainTabs: undefined;
    TransactionDetail: { transactionId: number };
};

export type BottomTabParamList = {
    Dashboard: undefined;
    Transactions: undefined;
    Agencies: undefined;
    Profile: undefined;
};