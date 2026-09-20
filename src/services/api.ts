// ============================================================
// src/services/api.ts — Token toujours synchronisé
// ============================================================
import { getGlobalToken } from '../context/AuthContext';

const BASE_URL = 'http://infosoft-api.duckdns.org/api';

// ── Helpers ───────────────────────────────────────────────────
const headers = (): Record<string, string> => {
    const token = getGlobalToken();   // ← token toujours à jour
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

const fetchWithTimeout = async (
    url: string, options: RequestInit, ms = 6000
): Promise<Response> => {
    const ctrl = new AbortController();
    const t    = setTimeout(() => ctrl.abort(), ms);
    try {
        const res = await fetch(url, { ...options, signal: ctrl.signal });
        clearTimeout(t);
        return res;
    } catch (e) {
        clearTimeout(t);
        throw e;
    }
};

// Compatibilité avec AuthContext (setToken/clearToken appelés depuis d'autres endroits)
export const setToken   = (_t: string) => { /* géré par AuthContext */ };
export const clearToken = () => { /* géré par AuthContext */ };
export const getToken   = () => getGlobalToken();

// ── Auth ─────────────────────────────────────────────────────
export const loginByPhone = async (phone: string, pin: string) => {
    const res = await fetchWithTimeout(`${BASE_URL}/auth/login-phone`, {
        method: 'POST', headers: headers(),
        body: JSON.stringify({ phone, pin }),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'خطأ'); }
    return res.json();
};

export const register = async (data: object) => {
    const res = await fetchWithTimeout(`${BASE_URL}/auth/register`, {
        method: 'POST', headers: headers(), body: JSON.stringify(data),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'خطأ'); }
    return res.json();
};

// ── Dashboard ─────────────────────────────────────────────────
export const fetchDashboard = async () => {
    const token = getGlobalToken();
    if (!token) {
        console.warn('[API] fetchDashboard: No token!');
        throw new Error('لا يوجد token');
    }
    const res = await fetchWithTimeout(`${BASE_URL}/dashboard`, {
        headers: headers(),
    });
    if (!res.ok) {
        const txt = await res.text().catch(() => '?');
        console.error('[API] Dashboard HTTP', res.status, txt);
        throw new Error(`Dashboard ${res.status}: ${txt}`);
    }
    const data = await res.json();
    console.log('[API] Dashboard OK:', JSON.stringify(data).slice(0, 100));
    return data;
};

// ── Transactions ─────────────────────────────────────────────
export interface CreateTransactionData {
    clientName: string;
    amount: number;
    type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER';
    agencyId?: number | null;
    notes?: string;
}

export const createTransaction = async (data: CreateTransactionData) => {
    const token = getGlobalToken();
    console.log('[API] createTransaction token:', token ? '✅' : '❌ MISSING');
    const res = await fetchWithTimeout(`${BASE_URL}/transactions`, {
        method: 'POST', headers: headers(), body: JSON.stringify(data),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'خطأ'); }
    return res.json();
};

export const fetchTransactions = async () => {
    const res = await fetchWithTimeout(`${BASE_URL}/transactions`, { headers: headers() });
    if (!res.ok) throw new Error('خطأ في تحميل المعاملات');
    return res.json();
};

// ── Dépenses ─────────────────────────────────────────────────
export interface CreateExpenseData {
    category: string;
    amount: number;
    description: string;
}

export const createExpense = async (data: CreateExpenseData) => {
    const res = await fetchWithTimeout(`${BASE_URL}/expenses`, {
        method: 'POST', headers: headers(), body: JSON.stringify(data),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'خطأ'); }
    return res.json();
};

export const fetchExpenses = async () => {
    const res = await fetchWithTimeout(`${BASE_URL}/expenses`, { headers: headers() });
    if (!res.ok) throw new Error('خطأ في تحميل المصاريف');
    return res.json();
};

// ── Agences ──────────────────────────────────────────────────
export const fetchAgencies = async () => {
    const res = await fetchWithTimeout(`${BASE_URL}/agencies`, { headers: headers() });
    if (!res.ok) throw new Error('خطأ في تحميل الوكالات');
    return res.json();
};