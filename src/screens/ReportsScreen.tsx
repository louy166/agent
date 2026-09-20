// src/screens/ReportsScreen.tsx — Version complète corrigée
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, ActivityIndicator,
    Modal, Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';

// ✅ Imports Excel sécurisés — pas de crash si module absent
let XLSX: any  = null;
let RNFS: any  = null;
let Share: any = null;
try { XLSX  = require('xlsx'); }             catch { XLSX  = null; }
try { RNFS  = require('react-native-fs'); }  catch { RNFS  = null; }
try { Share = require('react-native-share').default; } catch { Share = null; }

const C = {
    orange: '#FF9800', orangeLight: '#FFF8F0',
    primary: '#3A63F5', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    green: '#00A362', red: '#E03030', teal: '#17C2C2',
};

type Period = 'اليوم' | 'الأسبوع' | 'الشهر' | 'السنة' | 'مخصص';

interface ChartPoint  { label: string; deposits: number; withdrawals: number; }
interface AgencyShare { name: string; percent: number; count: number; }
interface ReportData  {
    totalDeposits: number; totalWithdrawals: number; totalTransfers: number;
    depositCount: number; withdrawalCount: number; transferCount: number;
    chartData: ChartPoint[]; agencyBreakdown: AgencyShare[];
}

interface Balances {
    cash?: number; apps?: number; commissions?: number; debts?: number;
    deposits?: number; profits?: number; expenses?: number;
    totalBalance?: number; total?: number;
}

const API_URL = 'http://infosoft-api.duckdns.org';
const AGENCY_COLORS = ['#3A63F5','#17C2C2','#FF9800','#00A362','#E03030','#9B59B6','#E91E63'];
const BAR_MAX_H = 90;
const PERIODS: Period[] = ['اليوم','الأسبوع','الشهر','السنة','مخصص'];

const fmt = (d: Date): string => {
    const y   = d.getFullYear();
    const m   = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};
const fmtDisplay = (iso: string): string => {
    if (!iso) { return '—'; }
    const parts = iso.split('-');
    if (parts.length < 3) return iso;
    const [y, m, dd] = parts;
    return `${dd}/${m}/${y}`;
};
const today    = (): string => fmt(new Date());
const daysAgo  = (n: number): string => { const d = new Date(); d.setDate(d.getDate() - n); return fmt(d); };
const monthAgo = (): string => { const d = new Date(); d.setMonth(d.getMonth() - 1); return fmt(d); };
const yearAgo  = (): string => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return fmt(d); };

const periodRange = (p: Period): { from: string; to: string } => {
    switch (p) {
        case 'اليوم':   return { from: today(),    to: today()    };
        case 'الأسبوع': return { from: daysAgo(7), to: today()    };
        case 'الشهر':   return { from: monthAgo(), to: today()    };
        case 'السنة':   return { from: yearAgo(),  to: today()    };
        default:        return { from: monthAgo(), to: today()    };
    }
};

const DAYS_AR   = ['ح','ن','ث','ر','خ','ج','س'];
const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

// ══ Calendar Component ══════════════════════════════════════
interface CalendarProps {
    visible: boolean; title: string; selected: string;
    onSelect: (d: string) => void; onClose: () => void;
}

const Calendar: React.FC<CalendarProps> = ({ visible, title, selected, onSelect, onClose }) => {
    const initDate = selected ? new Date(selected) : new Date();
    const [viewYear,  setViewYear]  = useState(initDate.getFullYear());
    const [viewMonth, setViewMonth] = useState(initDate.getMonth());

    const firstDay    = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) { cells.push(null); }
    for (let i = 1; i <= daysInMonth; i++) { cells.push(i); }

    const prevMonth = () => {
        if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
        else { setViewMonth(m => m - 1); }
    };
    const nextMonth = () => {
        if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
        else { setViewMonth(m => m + 1); }
    };

    return (
        <Modal visible={visible} transparent animationType="fade">
            <TouchableOpacity style={cal.overlay} onPress={onClose} activeOpacity={1}>
                <TouchableOpacity style={cal.box} activeOpacity={1}>
                    <Text style={cal.title}>{title}</Text>
                    <View style={cal.navRow}>
                        <TouchableOpacity onPress={nextMonth} style={cal.navBtn}>
                            <Icon name="chevron-forward" size={18} color={C.orange} />
                        </TouchableOpacity>
                        <Text style={cal.monthLabel}>{MONTHS_AR[viewMonth]} {viewYear}</Text>
                        <TouchableOpacity onPress={prevMonth} style={cal.navBtn}>
                            <Icon name="chevron-back" size={18} color={C.orange} />
                        </TouchableOpacity>
                    </View>
                    <View style={cal.weekRow}>
                        {DAYS_AR.map(d => <Text key={d} style={cal.dayHead}>{d}</Text>)}
                    </View>
                    <View style={cal.grid}>
                        {cells.map((day, i) => {
                            if (!day) { return <View key={i} style={cal.cell} />; }
                            const iso   = fmt(new Date(viewYear, viewMonth, day));
                            const isSel = iso === selected;
                            const isTod = iso === today();
                            return (
                                <TouchableOpacity key={i} style={cal.cell}
                                                  onPress={() => { onSelect(iso); onClose(); }}>
                                    <View style={[cal.dayCircle, isSel && cal.daySelected, isTod && !isSel && cal.dayToday]}>
                                        <Text style={[cal.dayNum, isSel && cal.dayNumSel, isTod && !isSel && cal.dayNumToday]}>
                                            {day}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    <TouchableOpacity style={cal.cancelBtn} onPress={onClose}>
                        <Text style={cal.cancelTxt}>إلغاء</Text>
                    </TouchableOpacity>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );
};

// ══ Excel Generator ═════════════════════════════════════════
const generateExcel = (
    d: ReportData,
    balances: Balances | null,
    fromDate: string,
    toDate: string,
    XLSX: any,
) => {
    const wb = XLSX.utils.book_new();

    if (balances) {
        const grandBalance = (balances.totalBalance ?? balances.total) ?? 0;
        const balanceData = [
            ['الأرصدة الحالية', ''],
            [`بتاريخ ${fmtDisplay(today())}`, ''],
            ['', ''],
            ['البيان', 'المبلغ (أوقية)'],
            ['النقد',            balances.cash        ?? 0],
            ['التطبيقات',        balances.apps        ?? 0],
            ['العمولات',         balances.commissions ?? 0],
            ['الديون',           balances.debts       ?? 0],
            ['الودائع',          balances.deposits    ?? 0],
            ['الأرباح',          balances.profits     ?? 0],
            ['المصاريف',         balances.expenses    ?? 0],
            ['', ''],
            ['الرصيد الإجمالي',  grandBalance],
        ];
        const wsB = XLSX.utils.aoa_to_sheet(balanceData);
        wsB['!cols'] = [{ wch: 22 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsB, 'الأرصدة الحالية');
    }

    const summaryData = [
        ['تقرير وكيلي', '', ''],
        [`من ${fmtDisplay(fromDate)} إلى ${fmtDisplay(toDate)}`, '', ''],
        ['', '', ''],
        ['البيان', 'المبلغ (أوقية)', 'عدد العمليات'],
        ['الإيداعات',  d.totalDeposits,    d.depositCount],
        ['السحوبات',   d.totalWithdrawals, d.withdrawalCount],
        ['المفوضات',   d.totalTransfers,   d.transferCount],
        ['', '', ''],
        ['الإجمالي', d.totalDeposits - d.totalWithdrawals, d.depositCount + d.withdrawalCount],
    ];
    const ws1 = XLSX.utils.aoa_to_sheet(summaryData);
    ws1['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 15 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'الملخص');

    if (d.chartData.length > 0) {
        const chartRows = [
            ['التاريخ', 'الإيداعات', 'السحوبات', 'الصافي'],
            ...d.chartData.map(c => [
                c.label,
                c.deposits,
                c.withdrawals,
                c.deposits - c.withdrawals,
            ]),
        ];
        const ws2 = XLSX.utils.aoa_to_sheet(chartRows);
        ws2['!cols'] = [{ wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(wb, ws2, 'البيانات اليومية');
    }

    if (d.agencyBreakdown.length > 0) {
        const grandTotal = d.totalDeposits + d.totalWithdrawals + d.totalTransfers;
        const agencyRows = [
            ['الوكالة', 'النسبة %', 'عدد العمليات', 'إجمالي المبلغ (أوقية)'],
            ...d.agencyBreakdown.map(a => {
                const agencyTotal = Math.round((Number(a.percent) / 100) * grandTotal);
                return [a.name, a.percent, a.count, agencyTotal];
            }),
        ];
        const ws3 = XLSX.utils.aoa_to_sheet(agencyRows);
        ws3['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 15 }, { wch: 22 }];
        XLSX.utils.book_append_sheet(wb, ws3, 'توزيع الوكالات');
    }

    return wb;
};

// ══ Main Component ═══════════════════════════════════════════
interface Props { navigation: { navigate: (s: string) => void }; }

export default function ReportsScreen({ navigation }: Props) {
    const [period,     setPeriod]     = useState<Period>('الشهر');
    const [fromDate,   setFromDate]   = useState(monthAgo());
    const [toDate,     setToDate]     = useState(today());
    const [data,       setData]       = useState<ReportData | null>(null);
    const [loading,    setLoading]    = useState(true);
    const [exporting,  setExporting]  = useState(false);
    const [resetting,  setResetting]  = useState(false);
    const [showFrom,   setShowFrom]   = useState(false);
    const [balances,   setBalances]   = useState<Balances | null>(null);
    const [showTo,     setShowTo]     = useState(false);

    const load = useCallback(async (from: string, to: string) => {
        setLoading(true);
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        try {
            const url = `${API_URL}/api/reports?from=${from}&to=${to}`;
            const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) {
                const json = await res.json();
                setData({
                    totalDeposits:    Number(json.totalDeposits    ?? 0),
                    totalWithdrawals: Number(json.totalWithdrawals ?? 0),
                    totalTransfers:   Number(json.totalTransfers   ?? 0),
                    depositCount:     Number(json.depositCount     ?? 0),
                    withdrawalCount:  Number(json.withdrawalCount  ?? 0),
                    transferCount:    Number(json.transferCount    ?? 0),
                    chartData: (json.chartData ?? []).map((c: { label: string; deposits: unknown; withdrawals: unknown }) => ({
                        label: c.label,
                        deposits:    Number(c.deposits    ?? 0),
                        withdrawals: Number(c.withdrawals ?? 0),
                    })),
                    agencyBreakdown: (json.agencyBreakdown ?? []).map((a: { name: string; percent: unknown; count: unknown }) => ({
                        name: a.name,
                        percent: Number(a.percent ?? 0),
                        count:   Number(a.count   ?? 0),
                    })),
                });
            }

            const urlBal = `${API_URL}/api/reports/balances`;
            const resBal = await fetch(urlBal, { headers: { Authorization: `Bearer ${token}` } });
            if (resBal.ok) {
                const balJson = await resBal.json();
                setBalances(balJson);
            }
        } catch (e) { console.warn('[Reports]', e); }
        finally { setLoading(false); }
    }, []);

    useFocusEffect(useCallback(() => {
        load(fromDate, toDate).catch(console.warn);
    }, [load, fromDate, toDate]));

    const changePeriod = (p: Period) => {
        setPeriod(p);
        if (p !== 'مخصص') {
            const { from, to } = periodRange(p);
            setFromDate(from);
            setToDate(to);
            load(from, to).catch(console.warn);
        }
    };

    const handleExportExcel = async () => {
        if (!data) { Alert.alert('تنبيه', 'لا توجد بيانات للتصدير'); return; }

        if (!XLSX || !Share) {
            Alert.alert(
                'تنبيه',
                'يجب تثبيت المكتبات أولاً:\n\nnpm install xlsx react-native-share'
            );
            return;
        }

        setExporting(true);
        const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        try {
            const wb       = generateExcel(data, balances, fromDate, toDate, XLSX);
            const wbout    = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
            const fileName = `wekily-report-${fromDate}-${toDate}.xlsx`;

            await Share.open({
                url:          `data:${MIME};base64,${wbout}`,
                filename:     fileName,
                type:         MIME,
                title:        `تقرير وكيلي — ${fmtDisplay(fromDate)} إلى ${fmtDisplay(toDate)}`,
                failOnCancel: false,
                useInternalStorage: true,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            if (!msg.includes('cancel') && !msg.includes('dismiss')) {
                Alert.alert('خطأ', `فشل تصدير Excel: ${msg}`);
            }
        } finally {
            setExporting(false);
        }
    };

    const handleResetAccounts = () => {
        Alert.alert(
            'تأكيد الإعادة وتصدير التقرير',
            'هل أنت متأكد من رغبتك في تصدير التقرير الحالي أولاً ثم تهيئة وتصفير أرصدة العمولات، المصاريف والأرباح؟',
            [
                { text: 'إلغاء', style: 'cancel' },
                {
                    text: 'تأكيد وتصدير',
                    style: 'destructive',
                    onPress: async () => {
                        // 1. Générer et télécharger l'Excel avec les soldes actuels AVANT la réinitialisation
                        if (data && XLSX && Share) {
                            try {
                                const wb = generateExcel(data, balances, fromDate, toDate, XLSX);
                                const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
                                const fileName = `wekily-report-avant-reset-${fromDate}-${toDate}.xlsx`;
                                const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

                                await Share.open({
                                    url: `data:${MIME};base64,${wbout}`,
                                    filename: fileName,
                                    type: MIME,
                                    title: `تقرير وكيلي (قبل تصفير) — ${fmtDisplay(fromDate)} إلى ${fmtDisplay(toDate)}`,
                                    failOnCancel: false,
                                    useInternalStorage: true,
                                });
                            } catch (err) {
                                console.warn('[Excel Export Error]', err);
                            }
                        }

                        // 2. Envoyer la requête au serveur pour réinitialiser les soldes
                        const token = getGlobalToken();
                        if (!token) return;
                        setResetting(true);
                        try {
                            const res = await fetch(`${API_URL}/api/reports/reset-accounts`, {
                                method: 'POST',
                                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                            });
                            if (res.ok) {
                                Alert.alert('نجاح', 'تم تصدير التقرير وتصفير العمولات والمصاريف والأرباح بنجاح');
                                load(fromDate, toDate).catch(console.warn);
                            } else {
                                Alert.alert('خطأ', 'فشل في عملية تصفير من الخادم');
                            }
                        } catch (e) {
                            Alert.alert('خطأ', 'حدث خطأ في الاتصال بالشبكة');
                        } finally {
                            setResetting(false);
                        }
                    },
                },
            ]
        );
    };

    const d      = data;
    const maxVal = d ? Math.max(...d.chartData.map(c => Math.max(c.deposits, c.withdrawals)), 1) : 1;

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />
            <View style={s.header}>
                <Text style={s.headerTitle}>التقارير</Text>
                <Text style={s.headerSub}>تحليل شامل لعملياتك المالية</Text>
            </View>

            <ScrollView style={s.body} showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

                {/* 💳 كارت ملخص الأرصدة الحقيقية */}
                <View style={bs.card}>
                    <View style={bs.header}>
                        <Icon name="card-outline" size={20} color={C.orange} />
                        <Text style={bs.title}>الرصيد الحالي</Text>
                    </View>

                    <View style={bs.totalRow}>
                        <Text style={bs.totalVal}>
                            {((balances?.totalBalance ?? balances?.total) ?? 0).toLocaleString('ar-MA')} أوقية
                        </Text>
                        <Text style={bs.totalLabel}>الرصيد الإجمالي</Text>
                    </View>

                    <View style={bs.grid}>
                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: C.orangeLight }]}>
                                <Icon name="cash-outline" size={18} color={C.orange} />
                            </View>
                            <Text style={bs.itemLabel}>النقد</Text>
                            <Text style={[bs.itemVal, { color: C.textDark }]}>
                                {(balances?.cash ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: '#E8EDFF' }]}>
                                <Icon name="phone-portrait-outline" size={18} color={C.primary} />
                            </View>
                            <Text style={bs.itemLabel}>التطبيقات</Text>
                            <Text style={[bs.itemVal, { color: C.primary }]}>
                                {(balances?.apps ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: '#E6F9F0' }]}>
                                <Icon name="ribbon-outline" size={18} color={C.green} />
                            </View>
                            <Text style={bs.itemLabel}>العمولات</Text>
                            <Text style={[bs.itemVal, { color: C.green }]}>
                                {(balances?.commissions ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: '#FFEDED' }]}>
                                <Icon name="alert-circle-outline" size={18} color={C.red} />
                            </View>
                            <Text style={bs.itemLabel}>الديون</Text>
                            <Text style={[bs.itemVal, { color: C.red }]}>
                                {(balances?.debts ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: '#E8F8F8' }]}>
                                <Icon name="cube-outline" size={18} color={C.teal} />
                            </View>
                            <Text style={bs.itemLabel}>الودائع</Text>
                            <Text style={[bs.itemVal, { color: C.teal }]}>
                                {(balances?.deposits ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={bs.item}>
                            <View style={[bs.icon, { backgroundColor: '#F0EEFF' }]}>
                                <Icon name="trending-up-outline" size={18} color="#8E44AD" />
                            </View>
                            <Text style={bs.itemLabel}>الأرباح</Text>
                            <Text style={[bs.itemVal, { color: '#8E44AD' }]}>
                                {(balances?.profits ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>

                        <View style={[bs.item, { width: '100%' }]}>
                            <View style={[bs.icon, { backgroundColor: '#FFF3CD' }]}>
                                <Icon name="cart-outline" size={18} color="#D35400" />
                            </View>
                            <Text style={bs.itemLabel}>المصاريف</Text>
                            <Text style={[bs.itemVal, { color: '#D35400' }]}>
                                {(balances?.expenses ?? 0).toLocaleString('ar-MA')}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* فلتر الفترة */}
                <View style={s.periodRow}>
                    {PERIODS.map(p => (
                        <TouchableOpacity key={p}
                                          style={[s.periodBtn, period === p && s.periodBtnSel]}
                                          onPress={() => changePeriod(p)}>
                            <Text style={[s.periodTxt, period === p && s.periodTxtSel]}>{p}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* فلتر التاريخ */}
                <View style={s.dateFilterCard}>
                    <View style={s.dateFilterRow}>
                        <TouchableOpacity style={s.datePicker}
                                          onPress={() => { setPeriod('مخصص'); setShowTo(true); }}>
                            <Icon name="calendar-outline" size={14} color={C.orange} />
                            <View style={s.datePickerText}>
                                <Text style={s.datePickerLabel}>إلى</Text>
                                <Text style={s.datePickerVal}>{fmtDisplay(toDate)}</Text>
                            </View>
                        </TouchableOpacity>
                        <View style={s.dateSeparator}>
                            <Icon name="arrow-back" size={16} color={C.textGray} />
                        </View>
                        <TouchableOpacity style={s.datePicker}
                                          onPress={() => { setPeriod('مخصص'); setShowFrom(true); }}>
                            <Icon name="calendar-outline" size={14} color={C.orange} />
                            <View style={s.datePickerText}>
                                <Text style={s.datePickerLabel}>من</Text>
                                <Text style={s.datePickerVal}>{fmtDisplay(fromDate)}</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={s.applyBtn}
                                      onPress={() => { setPeriod('مخصص'); load(fromDate, toDate).catch(console.warn); }}>
                        <Icon name="search-outline" size={14} color={C.white} />
                        <Text style={s.applyTxt}>تطبيق الفلتر</Text>
                    </TouchableOpacity>
                </View>

                <View style={s.rangeInfo}>
                    <Icon name="time-outline" size={12} color={C.textGray} />
                    <Text style={s.rangeInfoTxt}>{fmtDisplay(fromDate)} — {fmtDisplay(toDate)}</Text>
                </View>

                {loading ? (
                    <ActivityIndicator color={C.orange} style={s.loader} size="large" />
                ) : !d ? null : (
                    <>
                        {/* Stats */}
                        <View style={s.statsRow}>
                            <View style={s.statCard}>
                                <Text style={s.statLbl}>الإيداعات</Text>
                                <Text style={[s.statVal, { color: C.green }]}>+{d.totalDeposits.toLocaleString('ar-MA')}</Text>
                                <Text style={s.statCount}>{d.depositCount} عملية</Text>
                                <View style={[s.statBar, { backgroundColor: C.green }]} />
                            </View>
                            <View style={s.statCard}>
                                <Text style={s.statLbl}>السحوبات</Text>
                                <Text style={[s.statVal, { color: C.red }]}>-{d.totalWithdrawals.toLocaleString('ar-MA')}</Text>
                                <Text style={s.statCount}>{d.withdrawalCount} عملية</Text>
                                <View style={[s.statBar, { backgroundColor: C.red }]} />
                            </View>
                            <View style={s.statCard}>
                                <Text style={s.statLbl}>المفوضات</Text>
                                <Text style={[s.statVal, { color: C.orange }]}>{d.totalTransfers.toLocaleString('ar-MA')}</Text>
                                <Text style={s.statCount}>{d.transferCount} عملية</Text>
                                <View style={[s.statBar, { backgroundColor: C.orange }]} />
                            </View>
                        </View>

                        {/* Graphique */}
                        <View style={s.chartCard}>
                            <Text style={s.chartTitle}>الإيداعات مقابل السحوبات</Text>
                            <View style={s.legend}>
                                <View style={s.legendItem}><View style={[s.legendDot,{backgroundColor:C.green}]}/><Text style={s.legendTxt}>إيداعات</Text></View>
                                <View style={s.legendItem}><View style={[s.legendDot,{backgroundColor:C.red}]}/><Text style={s.legendTxt}>سحوبات</Text></View>
                            </View>
                            {d.chartData.length === 0 ? (
                                <View style={s.noData}><Text style={s.noDataTxt}>لا توجد بيانات</Text></View>
                            ) : (
                                <View style={s.barChart}>
                                    {d.chartData.map((item, i) => (
                                        <View key={i} style={s.barGroup}>
                                            <View style={s.barsWrap}>
                                                <View style={[s.bar,s.barDep,{height:Math.max(4,Math.round(item.deposits/maxVal*BAR_MAX_H))}]}/>
                                                <View style={[s.bar,s.barWit,{height:Math.max(4,Math.round(item.withdrawals/maxVal*BAR_MAX_H))}]}/>
                                            </View>
                                            <Text style={s.barLabel}>{item.label}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>

                        {/* Agences */}
                        {d.agencyBreakdown.length > 0 && (
                            <View style={s.chartCard}>
                                <Text style={s.chartTitle}>توزيع العمليات حسب الوكالة</Text>
                                <View style={s.agencyList}>
                                    {d.agencyBreakdown.map((ag, i) => (
                                        <View key={i} style={s.agencyItem}>
                                            <View style={s.agencyBarWrap}>
                                                <View style={[s.agencyBarFill,{width:`${ag.percent}%`,backgroundColor:AGENCY_COLORS[i%AGENCY_COLORS.length]}]}/>
                                            </View>
                                            <Text style={s.agencyPct}>{ag.percent}%</Text>
                                            <View style={[s.agencyDot,{backgroundColor:AGENCY_COLORS[i%AGENCY_COLORS.length]}]}/>
                                            <Text style={s.agencyName}>{ag.name}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* Bouton Export Excel */}
                        <TouchableOpacity
                            style={[s.exportBtn, exporting && s.exportBtnOff]}
                            onPress={handleExportExcel}
                            disabled={exporting}
                        >
                            {exporting ? (
                                <>
                                    <ActivityIndicator size="small" color={C.orange} />
                                    <Text style={s.exportTxt}>جارٍ التصدير...</Text>
                                </>
                            ) : (
                                <>
                                    <Icon name="download-outline" size={18} color={C.orange} />
                                    <Text style={s.exportTxt}>تصدير التقرير Excel</Text>
                                </>
                            )}
                        </TouchableOpacity>

                        {/* Bouton Réinitialisation */}
                        <TouchableOpacity
                            style={[s.resetBtn, resetting && s.exportBtnOff]}
                            onPress={handleResetAccounts}
                            disabled={resetting}
                        >
                            {resetting ? (
                                <>
                                    <ActivityIndicator size="small" color={C.red} />
                                    <Text style={s.resetTxt}>جارٍ التهيئة وتصدير التقرير...</Text>
                                </>
                            ) : (
                                <>
                                    <Icon name="refresh-outline" size={18} color={C.red} />
                                    <Text style={s.resetTxt}>تهيئة العمولات، المصاريف والأرباح (مع تصدير Excel)</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </>
                )}
                <View style={s.bottomSpacer} />
            </ScrollView>

            {/* Modales Calendrier */}
            <Calendar visible={showFrom} title="اختر تاريخ البداية" selected={fromDate}
                      onSelect={(date) => { setFromDate(date); load(date, toDate).catch(console.warn); }}
                      onClose={() => setShowFrom(false)} />
            <Calendar visible={showTo} title="اختر تاريخ النهاية" selected={toDate}
                      onSelect={(date) => { setToDate(date); load(fromDate, date).catch(console.warn); }}
                      onClose={() => setShowTo(false)} />

            {/* Bottom Nav */}
            <View style={s.bottomNav}>
                {([
                    { icon: 'person-outline',   label: 'الملف',     active: false, sc: 'Profile'     },
                    { icon: 'bar-chart',        label: 'التقارير',  active: true,  sc: ''             },
                    { icon: 'business-outline', label: 'الوكالات',  active: false, sc: 'Agencies'     },
                    { icon: 'receipt-outline',  label: 'المعاملات', active: false, sc: 'Transactions' },
                    { icon: 'wallet-outline',   label: 'العمولات',  active: false, sc: 'commission'   },
                    { icon: 'home-outline',     label: 'الرئيسية',  active: false, sc: 'Dashboard'    },
                ] as { icon: string; label: string; active: boolean; sc: string }[]).map((tab, i) => (
                    <TouchableOpacity key={i} style={s.navTab}
                                      onPress={() => tab.sc ? navigation.navigate(tab.sc) : undefined}>
                        {tab.active && <View style={s.navIndicator} />}
                        <Icon name={tab.icon} size={20} color={tab.active ? C.orange : C.textGray} />
                        <Text style={[s.navLabel, tab.active && s.navActive]}>{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

// ══ Styles ══════════════════════════════════════════════════
const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.orange, paddingTop: 16, paddingBottom: 20, paddingHorizontal: 20 },
    headerTitle: { fontSize: 22, fontWeight: 'bold', color: C.white, textAlign: 'right' },
    headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', textAlign: 'right', marginTop: 2 },
    body: { flex: 1 },
    scroll: { padding: 16, paddingBottom: 40 },
    periodRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 12 },
    periodBtn: { flex: 1, paddingVertical: 8, marginHorizontal: 2, borderRadius: 8, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
    periodBtnSel: { backgroundColor: C.orange, borderColor: C.orange },
    periodTxt: { fontSize: 12, color: C.textDark, fontWeight: '600' },
    periodTxtSel: { color: C.white },
    dateFilterCard: { backgroundColor: C.white, borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
    dateFilterRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    datePicker: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: C.bg, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: C.border },
    datePickerText: { marginRight: 6, alignItems: 'flex-end' },
    datePickerLabel: { fontSize: 10, color: C.textGray },
    datePickerVal: { fontSize: 12, fontWeight: 'bold', color: C.textDark },
    dateSeparator: { paddingHorizontal: 8 },
    applyBtn: { backgroundColor: C.primary, flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
    applyTxt: { color: C.white, fontSize: 12, fontWeight: 'bold', marginRight: 6 },
    rangeInfo: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 14, paddingHorizontal: 4 },
    rangeInfoTxt: { fontSize: 11, color: C.textGray, marginRight: 4 },
    loader: { marginTop: 40 },
    statsRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 14 },
    statCard: { flex: 1, backgroundColor: C.white, borderRadius: 10, padding: 10, marginHorizontal: 3, borderWidth: 1, borderColor: C.border, alignItems: 'flex-end' },
    statLbl: { fontSize: 11, color: C.textGray, marginBottom: 2 },
    statVal: { fontSize: 13, fontWeight: 'bold', marginBottom: 2 },
    statCount: { fontSize: 10, color: C.textGray, marginBottom: 6 },
    statBar: { height: 3, width: '100%', borderRadius: 2 },
    chartCard: { backgroundColor: C.white, borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: C.border },
    chartTitle: { fontSize: 14, fontWeight: 'bold', color: C.textDark, textAlign: 'right', marginBottom: 10 },
    legend: { flexDirection: 'row-reverse', justifyContent: 'flex-start', marginBottom: 10 },
    legendItem: { flexDirection: 'row-reverse', alignItems: 'center', marginLeft: 15 },
    legendDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 4 },
    legendTxt: { fontSize: 11, color: C.textGray },
    noData: { padding: 20, alignItems: 'center' },
    noDataTxt: { fontSize: 12, color: C.textGray },
    barChart: { flexDirection: 'row-reverse', justifyContent: 'space-around', alignItems: 'flex-end', height: 110, paddingTop: 10 },
    barGroup: { alignItems: 'center', flex: 1 },
    barsWrap: { flexDirection: 'row-reverse', alignItems: 'flex-end', height: BAR_MAX_H },
    bar: { width: 6, borderRadius: 3, marginHorizontal: 2 },
    barDep: { backgroundColor: C.green },
    barWit: { backgroundColor: C.red },
    barLabel: { fontSize: 9, color: C.textGray, marginTop: 4 },
    agencyList: { marginTop: 4 },
    agencyItem: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 8 },
    agencyBarWrap: { flex: 1, height: 6, backgroundColor: C.bg, borderRadius: 3, marginHorizontal: 8, overflow: 'hidden' },
    agencyBarFill: { height: '100%', borderRadius: 3 },
    agencyPct: { fontSize: 11, fontWeight: 'bold', color: C.textDark, width: 35, textAlign: 'left' },
    agencyDot: { width: 6, height: 6, borderRadius: 3, marginLeft: 4 },
    agencyName: { fontSize: 11, color: C.textDark, width: 70, textAlign: 'right' },
    exportBtn: { backgroundColor: C.orangeLight, borderWidth: 1, borderColor: C.orange, flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 10, marginBottom: 10 },
    exportTxt: { color: C.orange, fontSize: 13, fontWeight: 'bold', marginRight: 8 },
    resetBtn: { backgroundColor: '#FFEDED', borderWidth: 1, borderColor: C.red, flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 10, marginBottom: 20 },
    resetTxt: { color: C.red, fontSize: 13, fontWeight: 'bold', marginRight: 8 },
    exportBtnOff: { opacity: 0.6 },
    bottomSpacer: { height: 20 },
    bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border, flexDirection: 'row-reverse', justifyContent: 'space-around', alignItems: 'center', elevation: 10 },
    navTab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%', position: 'relative' },
    navIndicator: { position: 'absolute', top: 0, height: 3, width: '60%', backgroundColor: C.orange, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
    navLabel: { fontSize: 10, color: C.textGray, marginTop: 2 },
    navActive: { color: C.orange, fontWeight: 'bold' },

    // Styles spécifiques de la carte de soldes (anciennement `bs`)
    card: { backgroundColor: C.white, borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: C.border },
    title: { fontSize: 14, fontWeight: 'bold', color: C.textDark, textAlign: 'right', marginRight: 6 },
    totalRow: { backgroundColor: C.orangeLight, padding: 12, borderRadius: 10, alignItems: 'center', marginVertical: 10, borderWidth: 1, borderColor: 'rgba(255,152,0,0.2)' },
    totalVal: { fontSize: 20, fontWeight: 'bold', color: C.orange },
    totalLabel: { fontSize: 11, color: C.textGray, marginTop: 2 },
    grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between' },
    item: { width: '48%', backgroundColor: C.bg, borderRadius: 10, padding: 10, marginBottom: 8, alignItems: 'flex-end', borderWidth: 1, borderColor: C.border },
    icon: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    itemLabel: { fontSize: 11, color: C.textGray, marginBottom: 2 },
    itemVal: { fontSize: 13, fontWeight: 'bold' },
});

const bs = s; // Résout les erreurs de référence 'bs'

const cal = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
    box: { width: '85%', backgroundColor: C.white, borderRadius: 16, padding: 20, elevation: 5 },
    title: { fontSize: 16, fontWeight: 'bold', color: C.textDark, textAlign: 'center', marginBottom: 15 },
    navRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    navBtn: { padding: 6, borderRadius: 8, backgroundColor: C.orangeLight },
    monthLabel: { fontSize: 14, fontWeight: 'bold', color: C.textDark },
    weekRow: { flexDirection: 'row-reverse', justifyContent: 'space-around', marginBottom: 8 },
    dayHead: { width: 32, textAlign: 'center', fontSize: 12, fontWeight: 'bold', color: C.textGray },
    grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'flex-start' },
    cell: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
    dayCircle: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
    daySelected: { backgroundColor: C.orange },
    dayToday: { borderWidth: 1, borderColor: C.orange },
    dayNum: { fontSize: 13, color: C.textDark },
    dayNumSel: { color: C.white, fontWeight: 'bold' },
    dayNumToday: { color: C.orange, fontWeight: 'bold' },
    cancelBtn: { marginTop: 15, paddingVertical: 10, alignItems: 'center', backgroundColor: C.bg, borderRadius: 8 },
    cancelTxt: { color: C.textGray, fontSize: 13, fontWeight: 'bold' },
});