// ============================================================
// src/screens/ExpensesScreen.tsx — مصاريف مع خيار الدفع (كاش أو بنك)
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, TextInput,
    Alert, ActivityIndicator, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import { createExpense, fetchExpenses } from '../services/api';

const C = {
    teal: '#17C2C2', tealLight: '#F0FDFD',
    white: '#FFFFFF', bg: '#F5F6FA',
    textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', red: '#F05151', green: '#18C96A',
    blueLight: '#EEF3FF',
};

type ExpenseCategory = 'إيجار' | 'فواتير' | 'مواصلات' | 'مكتبية' | 'صيانة' | 'أخرى';

const CATEGORY_COLORS: Record<string, string> = {
    'إيجار': '#FFB347', 'فواتير': '#87CEEB', 'مواصلات': '#98FB98',
    'مكتبية': '#DDA0DD', 'صيانة': '#F08080', 'أخرى': '#D3D3D3',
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

const BANKS = [
    { key: 'bankily', name: 'بنكيلي' },
    { key: 'masrvi',  name: 'مصرفي'  },
    { key: 'sedad',   name: 'السداد' },
    { key: 'moov',    name: 'موف موني' },
    { key: 'bimbank', name: 'بيم بنك' },
    { key: 'amanty',  name: 'أمانتي' },
    { key: 'click',   name: 'كليك'   },
];

interface ExpenseItem {
    id: number; category: string; description: string;
    amount: number; date: string; fundingType?: 'CASH' | 'BANK'; bankName?: string;
}

interface Props {
    navigation: { goBack: () => void; navigate: (s: string) => void };
}

export default function ExpensesScreen({ navigation }: Props) {
    useAuth();
    const [view, setView]               = useState<'list' | 'form' | 'success'>('list');
    const [expenses, setExpenses]       = useState<ExpenseItem[]>([]);
    const [loadingList, setLoadingList] = useState(true);
    const [filterCat, setFilterCat]     = useState<string>('الكل');
    const [category, setCategory]       = useState<ExpenseCategory>('إيجار');
    const [amount, setAmount]           = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading]         = useState(false);
    const [savedExpense, setSavedExpense] = useState<{ reference: string; amount: number } | null>(null);

    const [fundingType, setFundingType] = useState<'CASH' | 'BANK'>('CASH');
    const [bankKey, setBankKey]         = useState('');

    const loadExpenses = useCallback(async () => {
        setLoadingList(true);
        try {
            const data = await fetchExpenses();
            setExpenses(Array.isArray(data) ? data : []);
        } catch {
            setExpenses([
                { id: 1, category: 'إيجار',   description: 'إيجار المكتب',    amount: -5000, date: '01/05', fundingType: 'CASH' },
                { id: 2, category: 'فواتير',  description: 'فاتورة الكهرباء', amount: -1200, date: '05/05', fundingType: 'BANK', bankName: 'بنكيلي' },
            ]);
        } finally { setLoadingList(false); }
    }, []);

    useEffect(() => { loadExpenses(); }, [loadExpenses]);

    const numAmount = parseFloat(amount) || 0;
    const totalMonth = expenses.reduce((s, e) => s + Math.abs(e.amount), 0);
    const totalWeek  = expenses.slice(0, 3).reduce((s, e) => s + Math.abs(e.amount), 0);
    const totalToday = expenses.length > 0 ? Math.abs(expenses[0].amount) : 0;

    const filtered = filterCat === 'الكل' ? expenses : expenses.filter(e => e.category === filterCat);

    // ── Enregistrer dépense (Corrigé pour ne plus masquer les erreurs) ───────────────────
    const handleSave = async (): Promise<void> => {
        if (numAmount <= 0)       { Alert.alert('تنبيه', 'أدخل المبلغ');        return; }
        if (fundingType === 'BANK' && !bankKey) { Alert.alert('تنبيه', 'اختر الحساب البنكي للمصروف'); return; }
        if (!description.trim())  { Alert.alert('تنبيه', 'أدخل وصف المصروف');  return; }

        setLoading(true);
        const selectedBank = BANKS.find(b => b.key === bankKey);

        try {
            const result = await createExpense({
                category,
                amount: numAmount,
                description,
                fundingType,
                bankName: fundingType === 'BANK' ? selectedBank?.name : null
            });
            setSavedExpense({ reference: result.reference, amount: numAmount });
            await loadExpenses();
            setView('success');
        } catch (error: any) {
            // Affichage correct de l'erreur renvoyée par le backend
            const errorMessage = error.response?.data?.message || error.message || 'حدث خطأ أثناء حفظ المصروف';
            Alert.alert('خطأ في العملية', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const now     = new Date();
    const dateStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')} · ${now.getDate()}/${now.getMonth()+1}/${now.getFullYear()}`;

    // ════════════════ VUE LISTE ════════════════════════════════
    if (view === 'list') return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.teal} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>المصاريف</Text>
                    <Text style={s.headerSub}>تتبع وتسجيل مصاريف الوكالة</Text>
                </View>
                <View style={s.spacer} />
            </View>

            <View style={s.statsRow}>
                <View style={s.statBox}>
                    <Text style={s.statLbl}>اليوم</Text>
                    <Text style={s.statVal}>- {totalToday.toLocaleString('ar-MA')}</Text>
                    <Text style={s.statCount}>1 عملية</Text>
                </View>
                <View style={[s.statBox, s.statMid]}>
                    <Text style={s.statLbl}>هذا الأسبوع</Text>
                    <Text style={s.statVal}>- {totalWeek.toLocaleString('ar-MA')}</Text>
                    <Text style={s.statCount}>{Math.min(expenses.length, 3)} عمليات</Text>
                </View>
                <View style={s.statBox}>
                    <Text style={s.statLbl}>هذا الشهر</Text>
                    <Text style={s.statVal}>- {totalMonth.toLocaleString('ar-MA')}</Text>
                    <Text style={s.statCount}>{expenses.length} عملية</Text>
                </View>
            </View>

            <View style={s.listBody}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll}>
                    {['الكل', 'إيجار', 'فواتير', 'مواصلات', 'مكتبية', 'صيانة', 'أخرى'].map(cat => (
                        <TouchableOpacity key={cat} style={[s.chip, filterCat === cat && s.chipSel]} onPress={() => setFilterCat(cat)}>
                            <Text style={[s.chipTxt, filterCat === cat && s.chipTxtSel]}>{cat}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.listScroll}>
                    {loadingList ? (
                        <ActivityIndicator color={C.teal} style={s.loader} />
                    ) : (
                        <>
                            <Text style={s.dateSection}>المصاريف المسجلة</Text>
                            {filtered.length === 0 ? (
                                <View style={s.empty}>
                                    <Icon name="receipt-outline" size={48} color={C.textGray} />
                                    <Text style={s.emptyTxt}>لا توجد مصاريف بعد</Text>
                                </View>
                            ) : (
                                filtered.map(e => (
                                    <View key={e.id} style={s.expRow}>
                                        <View style={s.expRight}>
                                            <Text style={s.expAmount}>- {Math.abs(e.amount).toLocaleString('ar-MA')}</Text>
                                            <Text style={s.expDate}>{e.date}</Text>
                                        </View>
                                        <View style={s.expMid}>
                                            <Text style={s.expName}>{e.description}</Text>
                                            <Text style={s.expCat}>
                                                {e.category} · {e.fundingType === 'BANK' ? `💳 ${e.bankName}` : '💰 نقداً'}
                                            </Text>
                                        </View>
                                        <View style={[s.expDot, { backgroundColor: CATEGORY_COLORS[e.category] ?? '#D3D3D3' }]} />
                                    </View>
                                ))
                            )}

                            <TouchableOpacity style={s.newBtn} onPress={() => setView('form')}>
                                <Icon name="add-circle-outline" size={20} color={C.teal} />
                                <Text style={s.newBtnTxt}>تسجيل مصروف جديد</Text>
                            </TouchableOpacity>
                        </>
                    )}
                    <View style={s.spacerBottom} />
                </ScrollView>
            </View>
        </View>
    );

    // ════════════════ VUE FORMULAIRE ═══════════════════════════
    if (view === 'form') return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.teal} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => setView('list')} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>مصروف جديد</Text>
                    <Text style={s.headerSub}>سجّل مصروفاً جديداً</Text>
                </View>
                <View style={s.spacer} />
            </View>
            <ScrollView style={s.formBody} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                <Text style={s.label}>نوع المصروف</Text>
                <View style={s.catGrid}>
                    {(['إيجار', 'فواتير', 'مواصلات', 'مكتبية', 'صيانة', 'أخرى'] as ExpenseCategory[]).map(cat => {
                        const sel = category === cat;
                        return (
                            <TouchableOpacity key={cat} style={[s.catBtn, sel && s.catBtnSel]} onPress={() => setCategory(cat)}>
                                <View style={[s.catDot, { backgroundColor: CATEGORY_COLORS[cat] }]} />
                                <Text style={[s.catTxt, sel && s.catTxtSel]}>{cat}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text style={s.label}>خصم المصروف من</Text>
                <View style={s.typeRow}>
                    <TouchableOpacity
                        style={[s.typeBtn, fundingType === 'CASH' && s.typeBtnSel]}
                        onPress={() => { setFundingType('CASH'); setBankKey(''); }}>
                        <Icon name="cash" size={18} color={fundingType === 'CASH' ? C.white : C.textGray} />
                        <Text style={[s.typeBtnTxt, fundingType === 'CASH' && { color: C.white }]}>الصندوق (نقداً)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[s.typeBtn, fundingType === 'BANK' && s.typeBtnSel]}
                        onPress={() => setFundingType('BANK')}>
                        <Icon name="card" size={18} color={fundingType === 'BANK' ? C.white : C.textGray} />
                        <Text style={[s.typeBtnTxt, fundingType === 'BANK' && { color: C.white }]}>الحساب البنكي</Text>
                    </TouchableOpacity>
                </View>

                {fundingType === 'BANK' && (
                    <>
                        <Text style={s.label}>اختر الحساب البنكي</Text>
                        <View style={s.banksGrid}>
                            {BANKS.map(bank => {
                                const sel = bankKey === bank.key;
                                return (
                                    <TouchableOpacity key={bank.key}
                                                      style={[s.bankChip, sel && s.bankChipSel]}
                                                      onPress={() => setBankKey(bank.key)}>
                                        <Image source={LOGOS[bank.key]} style={s.bankLogo} resizeMode="contain" />
                                        <Text style={[s.bankName, sel && { color: C.teal, fontWeight: '700' }]}>
                                            {bank.name}
                                        </Text>
                                        {sel && <Icon name="checkmark-circle" size={14} color={C.teal} />}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </>
                )}

                <Text style={s.label}>المبلغ (أوقية)</Text>
                <TextInput style={s.input} value={amount} onChangeText={setAmount}
                           placeholder="0" placeholderTextColor={C.textGray} keyboardType="numeric" textAlign="right" />

                <Text style={s.label}>وصف المصروف</Text>
                <TextInput style={[s.input, s.inputMulti]} value={description} onChangeText={setDescription}
                           placeholder="وصف مختصر للمصروف..." placeholderTextColor={C.textGray} textAlign="right" multiline />

                <TouchableOpacity style={[s.btnTeal, loading && s.btnOff, { marginTop: 24 }]} onPress={handleSave} disabled={loading}>
                    {loading ? <ActivityIndicator color={C.white} /> : <Text style={s.btnTxt}>حفظ المصروف</Text>}
                </TouchableOpacity>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );

    // ════════════════ VUE SUCCÈS ════════════════════════════════
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.teal} />
            <View style={[s.header, s.headerSuccess]}>
                <View style={s.successIcon}><Icon name="checkmark" size={36} color={C.white} /></View>
                <Text style={s.successTitle}>تم حفظ المصروف!</Text>
                <Text style={s.successSub}>تم تسجيل المصروف وخصمه بنجاح</Text>
            </View>
            <ScrollView style={s.formBody} contentContainerStyle={s.scroll}>
                <View style={s.txCard}>
                    <View style={s.txTop}>
                        <View style={[s.catIcon, { backgroundColor: CATEGORY_COLORS[category] + '33' }]}>
                            <Icon name="receipt" size={24} color={CATEGORY_COLORS[category]} />
                        </View>
                        <View style={{ alignItems: 'flex-end', flex: 1 }}>
                            <Text style={s.txTitle}>مصروف · {category}</Text>
                            <Text style={[s.txAmount, { color: C.red }]}>- {(savedExpense?.amount ?? numAmount).toLocaleString('ar-MA')} أوقية</Text>
                        </View>
                    </View>
                    <View style={s.badge}><View style={s.badgeDot} /><Text style={s.badgeTxt}>مكتملة</Text></View>
                </View>

                <Text style={s.label}>تفاصيل العملية</Text>
                <View style={s.detailCard}>
                    {[
                        { label: 'الفئة',         value: category              },
                        { label: 'خصم من',       value: fundingType === 'BANK' ? `بنك (${BANKS.find(b => b.key === bankKey)?.name})` : 'الصندوق (نقداً)' },
                        { label: 'الوصف',         value: description            },
                        { label: 'الوقت',         value: dateStr                },
                        { label: 'رقم المرجع',    value: savedExpense?.reference ?? '', hi: true },
                    ].map((r, i) => (
                        <View key={i} style={[s.detailRow, i > 0 && s.detailDiv]}>
                            <Text style={[s.detailVal, (r.hi ?? false) && { color: C.teal, fontWeight: '700' as const }]}>{r.value}</Text>
                            <Text style={s.detailLbl}>{r.label}</Text>
                        </View>
                    ))}
                </View>

                <Text style={s.timestamp}>
                    تمت العملية {String(now.getHours()).padStart(2,'0')}:{String(now.getMinutes()).padStart(2,'0')}:{String(now.getSeconds()).padStart(2,'0')}
                </Text>

                <View style={s.bottomBtns}>
                    <TouchableOpacity style={[s.btnTeal, s.flex1]} onPress={() => { setAmount(''); setDescription(''); setFundingType('CASH'); setBankKey(''); setView('form'); }}>
                        <Text style={s.btnTxt}>إضافة مصروف</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.btnWhite, s.flex1]} onPress={() => navigation.navigate('Dashboard')}>
                        <Text style={s.btnWhiteTxt}>الرئيسية</Text>
                    </TouchableOpacity>
                </View>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#F5F6FA' },
    formBody: { flex: 1, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    listBody: { flex: 1, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },
    header: { backgroundColor: C.teal, paddingTop: 52, paddingBottom: 24, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    headerSuccess: { alignItems: 'center', flexDirection: 'column', paddingBottom: 32 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 70 },
    backTxt: { color: C.white, fontSize: 14 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle: { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 3 },
    spacer: { width: 70 },
    spacerBottom: { height: 40 },
    flex1: { flex: 1 },
    statsRow: { backgroundColor: C.teal, flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 20 },
    statBox: { flex: 1, alignItems: 'center' },
    statMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
    statLbl: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginBottom: 4 },
    statVal: { fontSize: 19, fontWeight: '800', color: C.white },
    statCount: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2 },
    filterScroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, maxHeight: 60 },
    chip: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#F5F6FA', marginRight: 8, borderWidth: 1, borderColor: '#EBEBF0' },
    chipSel: { backgroundColor: C.teal, borderColor: C.teal },
    chipTxt: { fontSize: 13, color: '#9A9AB0', fontWeight: '500' },
    chipTxtSel: { color: C.white, fontWeight: '700' },
    listScroll: { padding: 16, paddingBottom: 100 },
    dateSection: { fontSize: 14, fontWeight: '700', color: '#1A1A2E', textAlign: 'right', marginBottom: 12, marginTop: 8 },
    expRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EBEBF0' },
    expDot: { width: 12, height: 12, borderRadius: 6, marginLeft: 10 },
    expMid: { flex: 1, alignItems: 'flex-end', marginRight: 10 },
    expName: { fontSize: 14, fontWeight: '600', color: '#1A1A2E' },
    expCat: { fontSize: 11, color: '#9A9AB0', marginTop: 2 },
    expRight: { alignItems: 'flex-end' },
    expAmount: { fontSize: 14, fontWeight: '700', color: C.red },
    expDate: { fontSize: 10, color: '#9A9AB0', marginTop: 2 },
    empty: { alignItems: 'center', paddingTop: 40, gap: 12 },
    emptyTxt: { fontSize: 15, color: '#9A9AB0' },
    newBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.tealLight, borderRadius: 14, paddingVertical: 14, marginTop: 20, borderWidth: 1, borderColor: C.teal },
    newBtnTxt: { fontSize: 15, fontWeight: '700', color: C.teal },
    label: { fontSize: 13, fontWeight: '700', color: '#9A9AB0', textAlign: 'right', marginBottom: 10, marginTop: 18 },
    catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    catBtn: { width: '31.3%', borderRadius: 12, borderWidth: 2, borderColor: '#EBEBF0', backgroundColor: C.white, paddingVertical: 12, alignItems: 'center', gap: 6 },
    catBtnSel: { borderColor: C.teal, backgroundColor: C.tealLight },
    catDot: { width: 10, height: 10, borderRadius: 5 },
    catTxt: { fontSize: 13, fontWeight: '600', color: '#9A9AB0' },
    catTxtSel: { color: C.teal },
    input: { backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: '#EBEBF0', paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#1A1A2E', textAlign: 'right' },
    inputMulti: { minHeight: 80, textAlignVertical: 'top', marginTop: 4 },
    successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)' },
    successTitle: { color: C.white, fontSize: 24, fontWeight: '800', marginBottom: 6 },
    successSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
    txCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: '#EBEBF0', padding: 16, marginBottom: 4 },
    txTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    catIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    txTitle: { fontSize: 14, fontWeight: '600', color: '#9A9AB0' },
    txAmount: { fontSize: 22, fontWeight: '800' },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E8FFF3', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
    badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
    badgeTxt: { fontSize: 12, color: C.green, fontWeight: '600' },
    detailCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: '#EBEBF0', overflow: 'hidden', marginBottom: 12 },
    detailRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
    detailDiv: { borderTopWidth: 1, borderTopColor: '#EBEBF0' },
    detailLbl: { fontSize: 12, color: '#9A9AB0' },
    detailVal: { fontSize: 14, fontWeight: '600', color: '#1A1A2E' },
    timestamp: { fontSize: 11, color: '#9A9AB0', textAlign: 'center', marginBottom: 16 },
    btnTeal: { backgroundColor: C.teal, borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: C.teal, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginBottom: 12 },
    btnOff: { opacity: 0.7 },
    btnTxt: { color: C.white, fontSize: 16, fontWeight: '700' },
    bottomBtns: { flexDirection: 'row', gap: 12 },
    btnWhite: { backgroundColor: C.white, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: '#EBEBF0' },
    btnWhiteTxt: { color: '#1A1A2E', fontSize: 15, fontWeight: '700' },
    loader: { marginTop: 40 },
    typeRow: { flexDirection: 'row', gap: 10 },
    typeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 2, borderColor: C.border, paddingVertical: 12, backgroundColor: C.white },
    typeBtnSel: { backgroundColor: C.teal, borderColor: C.teal },
    typeBtnTxt: { fontSize: 14, fontWeight: '700', color: C.textGray },
    banksGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
    bankChip: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, padding: 10 },
    bankChipSel: { borderColor: C.teal, backgroundColor: C.tealLight },
    bankLogo: { width: 36, height: 22 },
    bankName: { flex: 1, fontSize: 12, color: C.textDark, textAlign: 'right' },
});