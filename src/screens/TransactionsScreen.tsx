// src/screens/TransactionsScreen.tsx — مع كشف الحساب Excel ونوافذ تفاصيل العمليات المكتملة
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, TextInput, Image,
    ActivityIndicator, Modal, Alert, Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';

let XLSX: any  = null;
let RNFS: any  = null;
let Share: any = null;
try { XLSX  = require('xlsx'); }             catch { XLSX  = null; }
try { RNFS  = require('react-native-fs'); }  catch { RNFS  = null; }
try { Share = require('react-native-share').default; } catch { Share = null; }

const API = 'http://infosoft-api.duckdns.org';

const C = {
    primary: '#3A63F5', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    green: '#00A362', red: '#E03030', orange: '#F5A623', teal: '#17C2C2',
    purple: '#3A63F5',
};

const LOGOS: Record<string, ReturnType<typeof require>> = {
    bankily: require('../assets/logos/bankily.png'),
    sedad:   require('../assets/logos/sedad.png'),
    moov:    require('../assets/logos/moov.png'),
    masrvi:  require('../assets/logos/masrvi.png'),
    bimbank: require('../assets/logos/bimbank.png'),
    amanty:  require('../assets/logos/amanty.png'),
    click:   require('../assets/logos/click.png'),
};

const getLogo = (agency: string | null | undefined) => {
    if (!agency || agency === '—') { return null; }
    const a = agency.toLowerCase();
    if (agency.includes('بنكيلي') || a.includes('bankily')) { return LOGOS.bankily; }
    if (agency.includes('مصرفي')  || a.includes('masrvi'))  { return LOGOS.masrvi;  }
    if (agency.includes('سداد')   || a.includes('sedad'))   { return LOGOS.sedad;   }
    if (agency.includes('موف')    || a.includes('moov'))    { return LOGOS.moov;    }
    if (agency.includes('بيم')    || a.includes('bimbank')) { return LOGOS.bimbank; }
    if (agency.includes('أمانتي') || a.includes('amanty'))  { return LOGOS.amanty;  }
    if (agency.includes('كليك')   || a.includes('click'))   { return LOGOS.click;   }
    return null;
};

const fmtISO = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};
const fmtDisplay = (iso: string): string => {
    if (!iso) { return '—'; }
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
};
const todayISO = (): string => fmtISO(new Date());

const dayAgo = (): string => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return fmtISO(d);
};

const DAYS_AR   = ['ح','ن','ث','ر','خ','ج','س'];
const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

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

    const prevMonth = () => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else { setViewMonth(m => m - 1); } };
    const nextMonth = () => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else { setViewMonth(m => m + 1); } };

    return (
        <Modal visible={visible} transparent animationType="fade">
            <TouchableOpacity style={cal.overlay} onPress={onClose} activeOpacity={1}>
                <TouchableOpacity style={cal.box} activeOpacity={1}>
                    <Text style={cal.title}>{title}</Text>
                    <View style={cal.navRow}>
                        <TouchableOpacity onPress={nextMonth} style={cal.navBtn}><Icon name="chevron-forward" size={18} color={C.primary} /></TouchableOpacity>
                        <Text style={cal.monthLabel}>{MONTHS_AR[viewMonth]} {viewYear}</Text>
                        <TouchableOpacity onPress={prevMonth} style={cal.navBtn}><Icon name="chevron-back" size={18} color={C.primary} /></TouchableOpacity>
                    </View>
                    <View style={cal.weekRow}>{DAYS_AR.map(d => <Text key={d} style={cal.dayHead}>{d}</Text>)}</View>
                    <View style={cal.grid}>
                        {cells.map((day, i) => {
                            if (!day) { return <View key={i} style={cal.cell} />; }
                            const iso = fmtISO(new Date(viewYear, viewMonth, day));
                            const isSel = iso === selected;
                            const isTod = iso === todayISO();
                            return (
                                <TouchableOpacity key={i} style={cal.cell} onPress={() => { onSelect(iso); onClose(); }}>
                                    <View style={[cal.dayCircle, isSel && cal.daySelected, isTod && !isSel && cal.dayToday]}>
                                        <Text style={[cal.dayNum, isSel && cal.dayNumSel, isTod && !isSel && cal.dayNumToday]}>{day}</Text>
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

interface AgencyRow { name: string; balance: number; commission: number; }

const buildStatementExcel = (agencies: AgencyRow[], xlsxLib: any) => {
    const wb = xlsxLib.utils.book_new();
    const ws: Record<string, any> = {};
    ws['!merges'] = [];

    const brd = () => ({
        top:    { style: 'thin', color: { rgb: 'D0D7E8' } },
        bottom: { style: 'thin', color: { rgb: 'D0D7E8' } },
        left:   { style: 'thin', color: { rgb: 'D0D7E8' } },
        right:  { style: 'thin', color: { rgb: 'D0D7E8' } },
    });

    const setCell = (c: number, r: number, v: any, st?: any) => {
        const addr = xlsxLib.utils.encode_cell({ c, r: r - 1 });
        ws[addr] = { v, t: typeof v === 'number' ? 'n' : 's', ...(st ? { s: st } : {}) };
    };

    const sTitle = { font: { bold: true, sz: 14, color: { rgb: 'FFFFFF' }, name: 'Arial' }, fill: { patternType: 'solid', fgColor: { rgb: '1E2A45' } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd() };
    const sHdr   = { font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' }, name: 'Arial' }, fill: { patternType: 'solid', fgColor: { rgb: '3A63F5' } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd() };
    const sBase  = (bg: string) => ({ font: { sz: 11, name: 'Arial', color: { rgb: '1E2A45' } }, fill: { patternType: 'solid', fgColor: { rgb: bg } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd() });
    const sGreen = (bg: string) => ({ font: { bold: true, sz: 11, name: 'Arial', color: { rgb: '00A362' } }, fill: { patternType: 'solid', fgColor: { rgb: bg } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd(), numFmt: '#,##0' });
    const sRed   = (bg: string) => ({ font: { bold: true, sz: 11, name: 'Arial', color: { rgb: 'E03030' } }, fill: { patternType: 'solid', fgColor: { rgb: bg } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd(), numFmt: '#,##0' });
    const sFinal = (ok: boolean) => ({ font: { bold: true, sz: 13, name: 'Arial', color: { rgb: 'FFFFFF' } }, fill: { patternType: 'solid', fgColor: { rgb: ok ? '00A362' : 'E03030' } }, alignment: { horizontal: 'center', vertical: 'center' }, border: brd(), numFmt: '#,##0' });

    let row = 1;

    setCell(0, row, 'كشف الحساب — وكيلي', sTitle);
    ws['!merges'].push({ s: { r: row - 1, c: 0 }, e: { r: row - 1, c: 3 } });
    row += 2;

    ['الوكالة', 'البيان', 'المبلغ (أوقية)', 'الإشارة'].forEach((h, c) => setCell(c, row, h, sHdr));
    row++;

    let total = 0;
    agencies.forEach((ag, i) => {
        const bg = i % 2 === 0 ? 'FFFFFF' : 'F0F4FF';
        setCell(0, row, ag.name,       sBase(bg));
        setCell(1, row, 'الرصيد',      sBase(bg));
        setCell(2, row, ag.balance,    sGreen(bg));
        setCell(3, row, '+',           sGreen(bg));
        row++;
        setCell(0, row, ag.name,       sBase(bg));
        setCell(1, row, 'العمولات',    sBase(bg));
        setCell(2, row, ag.commission, sRed(bg));
        setCell(3, row, '-',           sRed(bg));
        row++;
        total += ag.balance - ag.commission;
    });

    row++;

    const ok = total >= 0;
    setCell(0, row, '', sFinal(ok));
    setCell(1, row, '', sFinal(ok));
    ws['!merges'].push({ s: { r: row - 1, c: 0 }, e: { r: row - 1, c: 1 } });
    setCell(2, row, total,           { ...sFinal(ok), font: { bold: true, sz: 14, name: 'Arial', color: { rgb: 'FFFFFF' } } });
    setCell(3, row, '= الرصيد الأولي', sFinal(ok));

    ws['!ref']  = xlsxLib.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: row - 1, c: 3 } });
    ws['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 20 }, { wch: 16 }];

    xlsxLib.utils.book_append_sheet(wb, ws, 'كشف الحساب');
    return wb;
};

interface TxItem {
    id: number | string; name: string; amount: number;
    agency: string; date: string; type: string;
    commission?: number; reference?: string;
    phone?: string;
}
type FilterType = 'الكل' | 'إيداع' | 'سحب' | 'إضافة' | 'مصاريف';
interface Props { navigation: { goBack: () => void; navigate: (s: string) => void }; }

export default function TransactionsScreen({ navigation }: Props) {
    const [transactions, setTransactions] = useState<TxItem[]>([]);
    const [loading,    setLoading]    = useState(true);
    const [exporting,  setExporting]  = useState(false);
    const [search,     setSearch]     = useState('');
    const [filter,     setFilter]     = useState<FilterType>('الكل');
    const [fromDate,   setFromDate]   = useState(dayAgo());
    const [toDate,     setToDate]     = useState(todayISO());
    const [showFrom,   setShowFrom]   = useState(false);
    const [showTo,     setShowTo]     = useState(false);
    const [dateActive, setDateActive] = useState(false);
    const [selectedTx, setSelectedTx] = useState<TxItem | null>(null);

    const loadTransactions = useCallback(async (from?: string, to?: string) => {
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        try {
            let txUrl = `${API}/api/transactions`;
            if (from && to) { txUrl += `?from=${from}&to=${to}`; }
            const resTx = await fetch(txUrl, { headers: { Authorization: `Bearer ${token}` } });

            const rawTx: any[] = resTx.ok ? await resTx.json() : [];

            const txData: TxItem[] = rawTx.map((t: any) => {
                const rawPhone = t.clientPhone || t.phone || t.clientName || t.name;
                const clientNameOrPhone = (rawPhone && rawPhone !== 'null') ? String(rawPhone) : '—';
                const commValue = Number(
                    t.manualCommission ??
                    t.commission ??
                    t.agentCommission ??
                    t.commissionAmount ??
                    0
                );

                return {
                    id: t.id,
                    name: clientNameOrPhone,
                    amount: Number(t.amount ?? 0),
                    agency: t.agency ?? t.agencyName ?? '',
                    date: t.date ?? '',
                    type: t.type ?? 'DEPOSIT',
                    commission: commValue,
                    reference: t.reference ?? `TX-${t.id}`,
                    phone: clientNameOrPhone,
                };
            });

            const resExp = await fetch(`${API}/api/expenses`, { headers: { Authorization: `Bearer ${token}` } });
            const expData = resExp.ok ? await resExp.json() : [];
            const expenses: TxItem[] = (expData as any[]).map(e => ({
                id: `EXP-${e.id}`,
                name: e.description || e.category,
                amount: Number(e.amount ?? 0),
                agency: e.category,
                date: e.date,
                type: 'EXPENSE',
                commission: 0,
                reference: e.reference ?? `EXP-${e.id}`,
                phone: '—'
            }));

            const all = [...txData, ...expenses].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            setTransactions(all);
        } catch (err) {
            console.warn('[Transactions]', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(useCallback(() => {
        setLoading(true);
        loadTransactions().catch(console.warn);
    }, [loadTransactions]));

    const applyDateFilter = () => {
        const start = new Date(fromDate);
        const end   = new Date(toDate);

        if (start > end) {
            Alert.alert('تنبيه', 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية');
            return;
        }

        const diffInTime = end.getTime() - start.getTime();
        const diffInDays = diffInTime / (1000 * 3600 * 24);

        if (diffInDays > 7) {
            Alert.alert('تنبيه', 'أقصى مدة للفلترة هي أسبوع واحد (7 أيام)');
            return;
        }

        setDateActive(true);
        setLoading(true);
        loadTransactions(fromDate, toDate).catch(console.warn);
    };

    const clearDateFilter = () => {
        setDateActive(false);
        setFromDate(dayAgo());
        setToDate(todayISO());
        setLoading(true);
        loadTransactions().catch(console.warn);
    };

    const handleExport = async (mode: 'share' | 'download') => {
        if (!XLSX || !RNFS) {
            Alert.alert('تنبيه', 'المكتبات غير متوفرة\nيجب تشغيل: npm install xlsx react-native-fs react-native-share');
            return;
        }
        setExporting(true);
        const token = getGlobalToken();
        try {
            const resAg = await fetch(`${API}/api/agencies`, { headers: { Authorization: `Bearer ${token}` } });
            const agData: any[] = resAg.ok ? await resAg.json() : [];

            const resCo = await fetch(`${API}/api/commissions`, { headers: { Authorization: `Bearer ${token}` } });
            const coData: any = resCo.ok ? await resCo.json() : {};
            const agencyStats: any[] = coData.agencyStats ?? [];

            const agencies: AgencyRow[] = agData.map((ag: any) => {
                const stat = agencyStats.find((s: any) => s.name === ag.name || s.id === ag.id);
                return {
                    name:       ag.name ?? '—',
                    balance:    Number(ag.currentBalance ?? ag.balance ?? 0),
                    commission: Number(stat?.total_commission ?? 0),
                };
            });

            if (agencies.length === 0) {
                Alert.alert('تنبيه', 'لا توجد وكالات مسجلة');
                return;
            }

            const wb       = buildStatementExcel(agencies, XLSX);
            const wbout    = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
            const fileName = 'wekily-kashf-alhissab.xlsx';

            if (mode === 'download') {
                const filePath = Platform.OS === 'android'
                    ? `${RNFS.DownloadDirectoryPath}/${fileName}`
                    : `${RNFS.DocumentDirectoryPath}/${fileName}`;
                await RNFS.writeFile(filePath, wbout, 'base64');
                Alert.alert('تم التنزيل', 'تم حفظ كشف الحساب في مجلد التنزيلات');
            } else {
                const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;
                await RNFS.writeFile(filePath, wbout, 'base64');
                await Share.open({
                    url:   Platform.OS === 'android' ? `file://${filePath}` : filePath,
                    type:  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    title: 'كشف الحساب — وكيلي',
                });
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            if (!msg.toLowerCase().includes('cancel') && !msg.toLowerCase().includes('dismiss')) {
                Alert.alert('خطأ', msg);
            }
        } finally {
            setExporting(false);
        }
    };

    const filtered = transactions.filter(t => {
        const matchSearch = search === '' ||
            (t.name ?? '').toLowerCase().includes(search.toLowerCase()) ||
            (t.agency ?? '').toLowerCase().includes(search.toLowerCase());
        const matchFilter =
            filter === 'الكل'   ? true :
                filter === 'إيداع'  ? t.type === 'DEPOSIT' :
                    filter === 'سحب'    ? t.type === 'WITHDRAWAL' :
                        filter === 'إضافة'  ? t.type === 'TRANSFER' :
                            filter === 'مصاريف' ? t.type === 'EXPENSE' : true;
        return matchSearch && matchFilter;
    });

    const totalDeposits    = transactions.filter(t => t.type === 'DEPOSIT').reduce((s, t) => s + t.amount, 0);
    const totalWithdrawals = transactions.filter(t => t.type === 'WITHDRAWAL').reduce((s, t) => s + Math.abs(t.amount), 0);

    const getAmountColor = (type: string, amount: number): string => {
        if (type === 'EXPENSE')  { return C.teal; }
        if (type === 'TRANSFER') { return C.orange; }
        return amount > 0 ? C.green : C.red;
    };
    const getIconName = (type: string, amount: number): string => {
        if (type === 'EXPENSE')  { return 'cart-outline'; }
        if (type === 'TRANSFER') { return 'swap-horizontal-outline'; }
        return amount > 0 ? 'arrow-down' : 'arrow-up';
    };
    const getTypeLabel = (type: string, agency: string | null | undefined): string => {
        const m: Record<string, string> = { DEPOSIT: 'إيداع', WITHDRAWAL: 'سحب', TRANSFER: 'إضافة', EXPENSE: 'مصاريف' };
        const lbl = m[type] ?? type;
        return agency && agency !== '—' && agency !== 'null' ? `${lbl} · ${agency}` : lbl;
    };

    const FILTERS: FilterType[] = ['الكل', 'إيداع', 'سحب', 'إضافة', 'مصاريف'];
    const todayDate = new Date();

    const getDisplayPhone = (tx: TxItem) => {
        if (tx.phone && tx.phone !== '—' && tx.phone !== 'null') return tx.phone;
        if (tx.name && tx.name !== '—' && tx.name !== 'null') return tx.name;
        return '—';
    };

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.header}>
                <Text style={s.headerTitle}>المعاملات</Text>
                <Text style={s.headerSub}>جميع عملياتك في مكان واحد</Text>
            </View>

            <ScrollView style={s.body} showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

                {/* إحصائيات */}
                <View style={s.statsRow}>
                    <View style={s.statBox}>
                        <Text style={s.statLbl}>الإيداعات</Text>
                        <Text style={[s.statVal, { color: C.green }]}>+{totalDeposits.toLocaleString('ar-MA')}</Text>
                    </View>
                    <View style={[s.statBox, s.statBorder]}>
                        <Text style={s.statLbl}>السحوبات</Text>
                        <Text style={[s.statVal, { color: C.red }]}>-{totalWithdrawals.toLocaleString('ar-MA')}</Text>
                    </View>
                    <View style={s.statBox}>
                        <Text style={s.statLbl}>العمليات</Text>
                        <Text style={[s.statVal, { color: C.primary }]}>{transactions.length}</Text>
                    </View>
                </View>

                {/* كشف الحساب */}
                <View style={s.exportRow}>
                    <TouchableOpacity
                        style={[s.exportBtnFill, exporting && s.exportOff]}
                        onPress={() => handleExport('download')}
                        disabled={exporting}
                    >
                        {exporting
                            ? <ActivityIndicator size="small" color={C.white} />
                            : <><Icon name="cloud-download-outline" size={16} color={C.white} /><Text style={s.exportTxtFill}>كشف الحساب</Text></>}
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[s.exportBtnOut, exporting && s.exportOff]}
                        onPress={() => handleExport('share')}
                        disabled={exporting}
                    >
                        {exporting
                            ? <ActivityIndicator size="small" color={C.primary} />
                            : <><Icon name="share-outline" size={16} color={C.primary} /><Text style={s.exportTxtOut}>مشاركة</Text></>}
                    </TouchableOpacity>
                </View>

                {/* بحث */}
                <View style={s.searchBox}>
                    <Icon name="search-outline" size={16} color={C.textGray} style={s.searchIcon} />
                    <TextInput style={s.searchInput} value={search} onChangeText={setSearch}
                               placeholder="ابحث عن معاملة..." placeholderTextColor={C.textGray} textAlign="right" />
                </View>

                {/* فلتر النوع */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll}>
                    {FILTERS.map(f => (
                        <TouchableOpacity key={f} style={[s.filterChip, filter === f && s.filterChipSel]} onPress={() => setFilter(f)}>
                            <Text style={[s.filterTxt, filter === f && s.filterTxtSel]}>{f}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* فلتر التاريخ (محدد بأسبوع كحد أقصى) */}
                <View style={s.dateCard}>
                    <View style={s.dateRow}>
                        <TouchableOpacity style={s.datePicker} onPress={() => setShowTo(true)}>
                            <Icon name="calendar-outline" size={13} color={C.primary} />
                            <View style={s.datePickerText}>
                                <Text style={s.datePickerLabel}>إلى</Text>
                                <Text style={s.datePickerVal}>{fmtDisplay(toDate)}</Text>
                            </View>
                        </TouchableOpacity>
                        <Icon name="arrow-back" size={14} color={C.textGray} />
                        <TouchableOpacity style={s.datePicker} onPress={() => setShowFrom(true)}>
                            <Icon name="calendar-outline" size={13} color={C.primary} />
                            <View style={s.datePickerText}>
                                <Text style={s.datePickerLabel}>من</Text>
                                <Text style={s.datePickerVal}>{fmtDisplay(fromDate)}</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                    <View style={s.dateBtns}>
                        {dateActive && (
                            <TouchableOpacity style={s.clearBtn} onPress={clearDateFilter}>
                                <Icon name="close-circle-outline" size={14} color={C.red} />
                                <Text style={s.clearTxt}>إلغاء الفلتر</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity style={s.applyBtn} onPress={applyDateFilter}>
                            <Icon name="search-outline" size={14} color={C.white} />
                            <Text style={s.applyTxt}>تطبيق</Text>
                        </TouchableOpacity>
                    </View>
                    {dateActive && (
                        <View style={s.rangeInfo}>
                            <Icon name="time-outline" size={11} color={C.primary} />
                            <Text style={s.rangeInfoTxt}>{fmtDisplay(fromDate)} — {fmtDisplay(toDate)}</Text>
                        </View>
                    )}
                </View>

                {filtered.length > 0 && (
                    <Text style={s.dateHeader}>
                        اليوم — {todayDate.getDate()} {MONTHS_AR[todayDate.getMonth()]} {todayDate.getFullYear()}
                    </Text>
                )}

                {/* قائمة المعاملات */}
                {loading ? (
                    <ActivityIndicator color={C.primary} style={s.loader} />
                ) : filtered.length === 0 ? (
                    <View style={s.emptyWrap}>
                        <Icon name="receipt-outline" size={52} color={C.textGray} />
                        <Text style={s.emptyTxt}>لا توجد معاملات</Text>
                    </View>
                ) : (
                    filtered.map(tx => {
                        const logo      = getLogo(tx.agency);
                        const amtColor  = getAmountColor(tx.type, tx.amount);
                        const iconName  = getIconName(tx.type, tx.amount);
                        const typeLabel = getTypeLabel(tx.type, tx.agency);
                        const timeStr   = tx.date ? tx.date.split(' · ')[0] : '';
                        const isPos     = tx.type === 'DEPOSIT' || tx.type === 'TRANSFER';
                        const isNeg     = tx.type === 'WITHDRAWAL' || tx.type === 'EXPENSE';
                        const iconStyle = tx.type === 'DEPOSIT'    ? s.txIconDeposit
                            : tx.type === 'WITHDRAWAL' ? s.txIconWithdraw
                                : tx.type === 'TRANSFER'   ? s.txIconTransfer
                                    : s.txIconExpense;
                        return (
                            <TouchableOpacity key={String(tx.id)} style={s.txItem} onPress={() => setSelectedTx(tx)} activeOpacity={0.7}>
                                <View style={[s.signBadge, isPos ? s.signPlus : isNeg ? s.signMinus : s.signNeutral]}>
                                    <Text style={[s.signTxt, { color: isPos ? C.green : isNeg ? C.red : C.orange }]}>
                                        {isPos ? '+' : isNeg ? '−' : '↔'}
                                    </Text>
                                </View>
                                <View style={[s.txTypeIcon, iconStyle]}>
                                    <Icon name={iconName} size={16} color={amtColor} />
                                </View>
                                <View style={s.txLogoBox}>
                                    {logo
                                        ? <Image source={logo} style={s.txLogoImg} resizeMode="contain" />
                                        : <Icon name={iconName} size={14} color={amtColor} />}
                                </View>
                                <View style={s.txInfo}>
                                    <Text style={s.txName}>{tx.name}</Text>
                                    <Text style={s.txMeta}>{typeLabel}</Text>
                                </View>
                                <View style={s.txRight}>
                                    <Text style={[s.txAmount, { color: amtColor }]}>
                                        {isPos ? '+' : isNeg ? '-' : ''}{Math.abs(tx.amount).toLocaleString('ar-MA')}
                                    </Text>
                                    <Text style={s.txTime}>{timeStr}</Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })
                )}
                <View style={s.bottomSpacer} />
            </ScrollView>

            {/* BOTTOM NAV */}
            <View style={s.bottomNav}>
                {([
                    { icon: 'person-outline',    label: 'الملف',     active: false, sc: 'Profile'       },
                    { icon: 'bar-chart-outline', label: 'التقارير',  active: false, sc: 'Reports'        },
                    { icon: 'business',          label: 'الوكالات',  active: false, sc: 'Agencies'       },
                    { icon: 'receipt-outline',   label: 'المعاملات', active: true,  sc: 'Transactions'   },
                    { icon: 'wallet-outline',    label: 'العمولات',  active: false, sc: 'commission'    },
                    { icon: 'home-outline',       label: 'الرئيسية', active: false, sc: 'Dashboard'      },
                ] as { icon: string; label: string; active: boolean; sc: string }[]).map((tab, i) => (
                    <TouchableOpacity key={i} style={s.navTab}
                                      onPress={() => tab.sc ? navigation.navigate(tab.sc) : undefined}>
                        {tab.active && <View style={s.navIndicator} />}
                        <Icon name={tab.icon} size={20} color={tab.active ? C.purple : C.textGray} />
                        <Text style={[s.navLabel, tab.active && s.navActive]}>{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* واجهة تفاصيل العملية المكتملة Modal */}
            <Modal visible={selectedTx !== null} transparent animationType="slide">
                <View style={det.overlay}>
                    <View style={det.container}>
                        <View style={det.indicator} />
                        <View style={det.header}>
                            <TouchableOpacity style={det.closeBtn} onPress={() => setSelectedTx(null)}>
                                <Icon name="close" size={22} color={C.textDark} />
                            </TouchableOpacity>
                            <Text style={det.headerTitle}>تفاصيل العملية</Text>
                        </View>

                        {selectedTx && (
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={det.content}>
                                <View style={[det.iconWrap, { backgroundColor: getAmountColor(selectedTx.type, selectedTx.amount) + '1A' }]}>
                                    <Icon name={getIconName(selectedTx.type, selectedTx.amount)} size={32} color={getAmountColor(selectedTx.type, selectedTx.amount)} />
                                </View>

                                <Text style={det.mainAmount}>
                                    {selectedTx.amount > 0 ? '+' : '-'}{Math.abs(selectedTx.amount).toLocaleString('ar-MA')} أوقية
                                </Text>
                                <Text style={[det.statusBadge, { color: getAmountColor(selectedTx.type, selectedTx.amount) }]}>مكتملة</Text>

                                <View style={det.divider} />

                                <View style={det.infoCard}>
                                    <View style={det.infoRow}>
                                        <Text style={det.infoVal}>{getDisplayPhone(selectedTx)}</Text>
                                        <Text style={det.infoLbl}>
                                            {(selectedTx.type === 'DEPOSIT' || selectedTx.type === 'WITHDRAWAL') ? 'رقم الهاتف' : 'الاسم / الوصف'}
                                        </Text>
                                    </View>
                                    <View style={det.infoRow}>
                                        <Text style={det.infoVal}>{getTypeLabel(selectedTx.type, selectedTx.agency)}</Text>
                                        <Text style={det.infoLbl}>نوع العملية</Text>
                                    </View>
                                    <View style={det.infoRow}>
                                        <Text style={det.infoVal}>{selectedTx.agency || '—'}</Text>
                                        <Text style={det.infoLbl}>الحساب / الوكالة</Text>
                                    </View>
                                    <View style={det.infoRow}>
                                        <Text style={det.infoVal}>{selectedTx.date}</Text>
                                        <Text style={det.infoLbl}>التاريخ والوقت</Text>
                                    </View>
                                    <View style={det.infoRow}>
                                        <Text style={[det.infoVal, { color: C.orange, fontWeight: '700' }]}>
                                            {(selectedTx.commission ?? 0).toLocaleString('ar-MA')} أوقية
                                        </Text>
                                        <Text style={det.infoLbl}>العمولة</Text>
                                    </View>
                                    <View style={[det.infoRow, { borderBottomWidth: 0 }]}>
                                        <Text style={[det.infoVal, { color: C.primary }]}>{selectedTx.reference ?? `TX-${selectedTx.id}`}</Text>
                                        <Text style={det.infoLbl}>رقم المرجع</Text>
                                    </View>
                                </View>

                                <TouchableOpacity style={det.btnBack} onPress={() => setSelectedTx(null)}>
                                    <Text style={det.btnBackTxt}>إغلاق النافذة</Text>
                                </TouchableOpacity>
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>

            <Calendar visible={showFrom} title="اختر تاريخ البداية" selected={fromDate} onSelect={setFromDate} onClose={() => setShowFrom(false)} />
            <Calendar visible={showTo} title="اختر تاريخ النهاية" selected={toDate} onSelect={setToDate} onClose={() => setShowTo(false)} />
        </View>
    );
}

// @ts-ignore
// @ts-ignore
const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.primary, paddingTop: 50, paddingBottom: 20, paddingHorizontal: 20 },
    headerTitle: { fontSize: 22, fontWeight: 'bold', color: C.white, textAlign: 'right' },
    headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', textAlign: 'right', marginTop: 4 },
    body: { flex: 1, paddingHorizontal: 16 },
    scroll: { paddingTop: 16, paddingBottom: 20 },
    statsRow: { flexDirection: 'row-reverse', backgroundColor: C.white, borderRadius: 12, padding: 12, marginBottom: 14, elevation: 1 },
    statBox: { flex: 1, alignItems: 'center' },
    statBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: C.border },
    statLbl: { fontSize: 11, color: C.textGray, marginBottom: 4 },
    statVal: { fontSize: 14, fontWeight: 'bold' },
    exportRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 14 },
    exportBtnFill: { flex: 1, backgroundColor: C.primary, borderRadius: 10, paddingVertical: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
    exportBtnOut: { flex: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.primary, borderRadius: 10, paddingVertical: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
    exportTxtFill: { color: C.white, fontWeight: 'bold', fontSize: 13 },
    exportTxtOut: { color: C.primary, fontWeight: 'bold', fontSize: 13 },
    exportOff: { opacity: 0.6 },
    searchBox: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 12, height: 42, marginBottom: 12, borderWidth: 1, borderColor: C.border },
    searchIcon: { marginLeft: 8 },
    searchInput: { flex: 1, color: C.textDark, fontSize: 13, height: '100%' },
    filterScroll: { marginBottom: 12 },
    filterChip: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: C.white, marginLeft: 8, borderWidth: 1, borderColor: C.border },
    filterChipSel: { backgroundColor: C.primary, borderColor: C.primary },
    filterTxt: { fontSize: 12, color: C.textGray },
    filterTxtSel: { color: C.white, fontWeight: 'bold' },
    dateCard: { backgroundColor: C.white, borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: C.border },
    dateRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
    datePicker: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: C.bg, padding: 8, borderRadius: 8, flex: 1, justifyContent: 'center' },
    datePickerText: { alignItems: 'flex-end' },
    datePickerLabel: { fontSize: 10, color: C.textGray },
    datePickerVal: { fontSize: 12, color: C.textDark, fontWeight: '600' },
    dateBtns: { flexDirection: 'row-reverse', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
    applyBtn: { backgroundColor: C.primary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6, flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
    applyTxt: { color: C.white, fontSize: 12, fontWeight: 'bold' },
    clearBtn: { backgroundColor: C.white, borderWidth: 1, borderColor: C.red, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
    clearTxt: { color: C.red, fontSize: 12 },
    rangeInfo: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 8, justifyContent: 'center' },
    rangeInfoTxt: { fontSize: 11, color: C.primary },
    dateHeader: { fontSize: 12, color: C.textGray, textAlign: 'right', marginBottom: 8, marginTop: 4 },
    loader: { marginTop: 30 },
    emptyWrap: { alignItems: 'center', marginTop: 40 },
    emptyTxt: { color: C.textGray, marginTop: 10, fontSize: 14 },
    txItem: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: C.white, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.border },
    signBadge: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
    signPlus: { backgroundColor: '#E6F6EC' },
    signMinus: { backgroundColor: '#FDE8E8' },
    signNeutral: { backgroundColor: '#FEF3D6' },
    signTxt: { fontSize: 13, fontWeight: 'bold' },
    txTypeIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
    txIconDeposit: { backgroundColor: '#E6F6EC' },
    txIconWithdraw: { backgroundColor: '#FDE8E8' },
    txIconTransfer: { backgroundColor: '#FEF3D6' },
    txIconExpense: { backgroundColor: '#E0F7F7' },
    txLogoBox: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
    txLogoImg: { width: 20, height: 20 },
    txInfo: { flex: 1, alignItems: 'flex-end' },
    txName: { fontSize: 14, fontWeight: '600', color: C.textDark },
    txMeta: { fontSize: 11, color: C.textGray, marginTop: 2 },
    txRight: { alignItems: 'flex-start' },
    txAmount: { fontSize: 14, fontWeight: 'bold' },
    txTime: { fontSize: 11, color: C.textGray, marginTop: 2 },
    bottomSpacer: { height: 20 },

    /* BOTTOM NAV STYLES */
    bottomNav: {
        flexDirection: 'row',
        backgroundColor: C.white,
        borderTopWidth: 1,
        borderTopColor: C.border,
        paddingVertical: 8,
        paddingHorizontal: 4,
        justify: 'space-around',
        alignItems: 'center',
    },
    navTab: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        paddingVertical: 4,
    },
    navIndicator: {
        position: 'absolute',
        top: -8,
        width: 20,
        height: 3,
        borderRadius: 2,
        backgroundColor: C.purple,
    },
    navLabel: {
        fontSize: 10,
        color: C.textGray,
        marginTop: 2,
    },
    navActive: {
        color: C.purple,
        fontWeight: 'bold',
    },
});

const cal = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    box: { backgroundColor: C.white, borderRadius: 16, padding: 16, width: '100%', maxWidth: 340 },
    title: { fontSize: 16, fontWeight: 'bold', color: C.textDark, textAlign: 'center', marginBottom: 12 },
    navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    navBtn: { padding: 6, borderRadius: 8, backgroundColor: C.bg },
    monthLabel: { fontSize: 14, fontWeight: 'bold', color: C.textDark },
    weekRow: { flexDirection: 'row-reverse', justifyContent: 'space-around', marginBottom: 8 },
    dayHead: { fontSize: 12, color: C.textGray, width: 36, textAlign: 'center', fontWeight: 'bold' },
    grid: { flexDirection: 'row-reverse', flexWrap: 'wrap' },
    cell: { width: '14.28%', height: 38, alignItems: 'center', justifyContent: 'center' },
    dayCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    daySelected: { backgroundColor: C.primary },
    dayToday: { borderWidth: 1, borderColor: C.primary },
    dayNum: { fontSize: 13, color: C.textDark },
    dayNumSel: { color: C.white, fontWeight: 'bold' },
    dayNumToday: { color: C.primary, fontWeight: 'bold' },
    cancelBtn: { marginTop: 12, paddingVertical: 10, alignItems: 'center' },
    cancelTxt: { color: C.textGray, fontSize: 13, fontWeight: '600' },
});

const det = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    container: { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
    indicator: { width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginBottom: 15 },
    header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    headerTitle: { fontSize: 16, fontWeight: 'bold', color: C.textDark },
    closeBtn: { padding: 4 },
    content: { alignItems: 'center', paddingBottom: 20 },
    iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    mainAmount: { fontSize: 24, fontWeight: 'bold', color: C.textDark, marginBottom: 4 },
    statusBadge: { fontSize: 12, fontWeight: 'bold', marginBottom: 16 },
    divider: { height: 1, backgroundColor: C.border, width: '100%', marginBottom: 16 },
    infoCard: { backgroundColor: C.bg, borderRadius: 12, padding: 14, width: '100%', marginBottom: 20 },
    infoRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
    infoLbl: { fontSize: 12, color: C.textGray },
    infoVal: { fontSize: 13, color: C.textDark, fontWeight: '600' },
    btnBack: { backgroundColor: C.primary, width: '100%', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
    btnBackTxt: { color: C.white, fontSize: 14, fontWeight: 'bold' },
});