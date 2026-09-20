// src/screens/CommissionScreen.tsx — العمولات (fix affichage données)
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, ActivityIndicator, Image, TextInput, Alert, Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    primary: '#3A63F5', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    green: '#00A362', red: '#E03030', orange: '#FF9800', teal: '#17C2C2',
    gold: '#F5A623',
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

const getLogo = (icon: string) => {
    const k = (icon ?? '').toLowerCase();
    if (k.includes('bankily') || k.includes('بنكيلي')) { return LOGOS.bankily; }
    if (k.includes('masrvi')  || k.includes('مصرفي'))  { return LOGOS.masrvi;  }
    if (k.includes('sedad')   || k.includes('سداد'))   { return LOGOS.sedad;   }
    if (k.includes('moov')    || k.includes('موف'))    { return LOGOS.moov;    }
    if (k.includes('bimbank') || k.includes('بيم'))    { return LOGOS.bimbank; }
    if (k.includes('amanty')  || k.includes('أمانتي')) { return LOGOS.amanty;  }
    if (k.includes('click')   || k.includes('كليك'))   { return LOGOS.click;   }
    return null;
};

interface AgencyStat {
    name: string; icon: string;
    withdrawal_commission: number;
    deposit_commission: number;
    total_commission: number;
    rate: number;
    id?: number;
    current_balance?: number; // ✅ solde de l'agence
}
interface BankTier {
    bank_name: string; icon: string;
    amount_from: number; amount_to: number;
    withdrawal_fee: number; deposit_commission: number;
}
interface RecentComm {
    type: string; amount: number; fee: number;
    agent_commission: number; rate: number;
    created_at: string; agency_name: string;
    icon?: string;
}
interface Data {
    totalAll: number; totalToday: number; totalMonth: number;
    totalWithdrawal: number; totalDeposit: number;
    agencyStats: AgencyStat[];
    recentCommissions: RecentComm[];
    bankTiers: BankTier[];
}

interface Props { navigation: { goBack: () => void; navigate: (s: string) => void }; }
type Tab = 'overview' | 'agencies' | 'tiers';

export default function CommissionScreen({ navigation }: Props) {
    const [data, setData]             = useState<Data | null>(null);
    const [loading, setLoading]       = useState(true);
    const [error, setError]           = useState<string | null>(null);
    const [tab, setTab]               = useState<Tab>('overview');
    const [editModal, setEditModal]   = useState(false);
    const [editAgency, setEditAgency] = useState<AgencyStat | null>(null);
    const [newRate, setNewRate]       = useState('');
    const [saving, setSaving]         = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        const token = getGlobalToken();
        if (!token) { setLoading(false); setError('لا يوجد token'); return; }
        try {
            const res = await fetch('http://190.92.172.93:9999/api/commissions', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const text = await res.text();
            console.log('[Commission] Status:', res.status);
            console.log('[Commission] Body:', text.substring(0, 300));
            if (res.ok) {
                const json = JSON.parse(text);
                // ✅ Normaliser tous les champs pour éviter les undefined
                setData({
                    totalAll:          Number(json.totalAll          ?? 0),
                    totalToday:        Number(json.totalToday        ?? 0),
                    totalMonth:        Number(json.totalMonth        ?? 0),
                    totalWithdrawal:   Number(json.totalWithdrawal   ?? 0),
                    totalDeposit:      Number(json.totalDeposit      ?? 0),
                    agencyStats:       Array.isArray(json.agencyStats)       ? json.agencyStats       : [],
                    recentCommissions: Array.isArray(json.recentCommissions) ? json.recentCommissions : [],
                    bankTiers:         Array.isArray(json.bankTiers)         ? json.bankTiers         : [],
                });
            } else {
                setError(`خطأ ${res.status}: ${text.substring(0, 100)}`);
            }
        } catch (e) {
            console.warn('[Commission]', e);
            setError('خطأ في الاتصال بالخادم');
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(useCallback(() => {
        load().catch(console.warn);
    }, [load]));

    const handleEditRate = (ag: AgencyStat) => {
        setEditAgency(ag);
        setNewRate(String(ag.rate ?? 50));
        setEditModal(true);
    };

    const saveRate = async () => {
        if (!editAgency?.id) { return; }
        const r = parseFloat(newRate);
        if (isNaN(r) || r < 0 || r > 100) {
            Alert.alert('خطأ', 'النسبة يجب أن تكون بين 0 و 100'); return;
        }
        setSaving(true);
        const token = getGlobalToken();
        try {
            const res = await fetch(
                `http://190.92.172.93:9999/api/commissions/rate/${editAgency.id}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ rate: r }),
                }
            );
            if (res.ok) {
                Alert.alert('✅', 'تم تحديث النسبة');
                setEditModal(false);
                await load();
            } else {
                Alert.alert('خطأ', 'فشل في التحديث');
            }
        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
        finally { setSaving(false); }
    };

    const d = data;
    const TABS: { key: Tab; label: string; icon: string }[] = [
        { key: 'overview', label: 'ملخص',    icon: 'grid'     },
        { key: 'agencies', label: 'الوكالات', icon: 'business' },
        { key: 'tiers',    label: 'الشرائح',  icon: 'list'     },
    ];

    // ══ LOADING ════════════════════════════════════════════════
    if (loading) {
        return (
            <View style={s.root}>
                <StatusBar barStyle="light-content" backgroundColor={C.gold} />
                <View style={s.header}>
                    <Text style={s.headerTitle}>العمولات</Text>
                </View>
                <ActivityIndicator color={C.gold} size="large" style={s.loader} />
            </View>
        );
    }

    // ══ ERROR ══════════════════════════════════════════════════
    if (error) {
        return (
            <View style={s.root}>
                <StatusBar barStyle="light-content" backgroundColor={C.gold} />
                <View style={s.header}>
                    <Text style={s.headerTitle}>العمولات</Text>
                </View>
                <View style={s.errorWrap}>
                    <Icon name="wifi-outline" size={52} color={C.textGray} />
                    <Text style={s.errorTxt}>{error}</Text>
                    <TouchableOpacity style={s.retryBtn} onPress={load}>
                        <Text style={s.retryTxt}>إعادة المحاولة</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // ══ MAIN ══════════════════════════════════════════════════
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.gold} />

            {/* HEADER */}
            <View style={s.header}>
                <Text style={s.headerTitle}>العمولات</Text>
            </View>

            {/* TOTAL CARD */}
            <View style={s.totalCard}>
                <View style={s.totalLeft}>
                    <Text style={s.totalLbl}>إجمالي العمولات</Text>
                    <Text style={s.totalVal}>{(d?.totalAll ?? 0).toLocaleString('ar-MA')}</Text>
                    <Text style={s.totalUnit}>أوقية</Text>
                </View>
                <View style={s.totalRight}>
                    <View style={s.totalStat}>
                        <Text style={[s.tSVal, { color: '#7DFFB8' }]}>+{(d?.totalToday ?? 0).toLocaleString('ar-MA')}</Text>
                        <Text style={s.tSLbl}>اليوم</Text>
                    </View>
                    <View style={[s.totalStat, s.tsBorder]}>
                        <Text style={[s.tSVal, { color: '#FFD580' }]}>+{(d?.totalMonth ?? 0).toLocaleString('ar-MA')}</Text>
                        <Text style={s.tSLbl}>هذا الشهر</Text>
                    </View>
                </View>
            </View>

            {/* TABS */}
            <View style={s.tabsRow}>
                {TABS.map(t => (
                    <TouchableOpacity key={t.key}
                                      style={[s.tabBtn, tab === t.key && s.tabBtnSel]}
                                      onPress={() => setTab(t.key)}>
                        <Icon name={t.icon} size={14} color={tab === t.key ? C.white : C.textGray} />
                        <Text style={[s.tabTxt, tab === t.key && s.tabTxtSel]}>{t.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                {/* ══ OVERVIEW ══════════════════════════════════ */}
                {tab === 'overview' && (
                    <>
                        <View style={s.statsRow}>
                            <View style={s.statCard}>
                                <Icon name="arrow-up-circle" size={20} color={C.red} />
                                <Text style={[s.statVal, { color: C.red }]}>
                                    {(d?.totalWithdrawal ?? 0).toLocaleString('ar-MA')}
                                </Text>
                                <Text style={s.statLbl}>عمولة السحب</Text>
                            </View>
                            <View style={s.statCard}>
                                <Icon name="arrow-down-circle" size={20} color={C.green} />
                                <Text style={[s.statVal, { color: C.green }]}>
                                    {(d?.totalDeposit ?? 0).toLocaleString('ar-MA')}
                                </Text>
                                <Text style={s.statLbl}>عمولة الإيداع</Text>
                            </View>
                        </View>

                        <Text style={s.sectionTitle}>آخر العمولات</Text>

                        {(d?.recentCommissions ?? []).length === 0 ? (
                            <View style={s.empty}>
                                <Icon name="cash-outline" size={52} color={C.textGray} />
                                <Text style={s.emptyTxt}>لا توجد عمولات بعد</Text>
                                <Text style={s.emptyHint}>قم بعملية إيداع أو سحب لبدء تراكم العمولات</Text>
                            </View>
                        ) : (
                            <View style={s.card}>
                                {(d?.recentCommissions ?? []).map((c, i) => {
                                    const logo = getLogo(c.icon ?? c.agency_name ?? '');
                                    return (
                                        <View key={i}>
                                            {i > 0 && <View style={s.divider} />}
                                            <View style={s.commRow}>
                                                <View style={s.commRight}>
                                                    <Text style={[s.commAmt, { color: C.gold }]}>
                                                        +{Number(c.agent_commission).toLocaleString('ar-MA')}
                                                    </Text>
                                                    <Text style={s.commSuffix}>أوقية</Text>
                                                    <Text style={s.commDate}>{String(c.created_at).substring(0, 16)}</Text>
                                                </View>
                                                <View style={s.commMid}>
                                                    <Text style={s.commAgency}>{c.agency_name ?? '—'}</Text>
                                                    <Text style={s.commType}>
                                                        {c.type === 'WITHDRAWAL' ? 'سحب' : 'إيداع'} · {Number(c.amount).toLocaleString('ar-MA')} أوقية
                                                    </Text>
                                                    {c.type === 'WITHDRAWAL' && (
                                                        <Text style={s.commRate}>نسبتك: {Number(c.rate)}%</Text>
                                                    )}
                                                </View>
                                                <View style={[s.commIcon, { backgroundColor: c.type === 'WITHDRAWAL' ? '#FFF0F0' : '#E6FAF0' }]}>
                                                    {logo
                                                        ? <Image source={logo} style={{ width: 28, height: 18 }} resizeMode="contain" />
                                                        : <Icon name={c.type === 'WITHDRAWAL' ? 'arrow-up' : 'arrow-down'}
                                                                size={16} color={c.type === 'WITHDRAWAL' ? C.red : C.green} />}
                                                </View>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        )}
                    </>
                )}

                {/* ══ AGENCIES ══════════════════════════════════ */}
                {tab === 'agencies' && (
                    <>
                        <Text style={s.sectionTitle}>نسبة عمولة الوكالات</Text>
                        <Text style={s.sectionSubtitle}>تعديل نسبتك من عمولة السحب لكل وكالة</Text>

                        {(d?.agencyStats ?? []).length === 0 ? (
                            <View style={s.empty}>
                                <Icon name="business-outline" size={48} color={C.textGray} />
                                <Text style={s.emptyTxt}>لا توجد وكالات</Text>
                            </View>
                        ) : (
                            (d?.agencyStats ?? []).map((ag, i) => {
                                const logo = getLogo(ag.icon ?? ag.name ?? '');
                                return (
                                    <View key={i} style={s.agCard}>
                                        <View style={s.agHeader}>
                                            <TouchableOpacity style={s.editBtn} onPress={() => handleEditRate(ag)}>
                                                <Icon name="create-outline" size={16} color={C.primary} />
                                                <Text style={s.editTxt}>تعديل</Text>
                                            </TouchableOpacity>
                                            <View style={s.agInfo}>
                                                <Text style={s.agName}>{ag.name}</Text>
                                                <View style={s.rateBadge}>
                                                    <Text style={s.rateTxt}>نسبتك {Number(ag.rate ?? 50)}%</Text>
                                                </View>
                                                {/* ✅ رصيد الوكالة */}
                                                <View style={s.balBadge}>
                                                    <Icon name="wallet-outline" size={11} color={C.green} />
                                                    <Text style={s.balTxt}>
                                                        {Number(ag.current_balance ?? 0).toLocaleString('ar-MA')} أوقية
                                                    </Text>
                                                </View>
                                            </View>
                                            <View style={s.agLogoBox}>
                                                {logo
                                                    ? <Image source={logo} style={s.agLogo} resizeMode="contain" />
                                                    : <Icon name="business" size={24} color={C.primary} />}
                                            </View>
                                        </View>
                                        <View style={s.agStats}>
                                            <View style={s.agStat}>
                                                <Text style={[s.agStatVal, { color: C.green }]}>
                                                    {Number(ag.current_balance ?? 0).toLocaleString('ar-MA')}
                                                </Text>
                                                <Text style={s.agStatLbl}>الرصيد</Text>
                                            </View>
                                            <View style={[s.agStat, s.agStatBorder]}>
                                                <Text style={[s.agStatVal, { color: C.gold }]}>
                                                    {Number(ag.total_commission ?? 0).toLocaleString('ar-MA')}
                                                </Text>
                                                <Text style={s.agStatLbl}>العمولة</Text>
                                            </View>
                                            <View style={[s.agStat, s.agStatBorder]}>
                                                <Text style={[s.agStatVal, { color: C.green }]}>
                                                    {Number(ag.deposit_commission ?? 0).toLocaleString('ar-MA')}
                                                </Text>
                                                <Text style={s.agStatLbl}>إيداع</Text>
                                            </View>
                                            <View style={s.agStat}>
                                                <Text style={[s.agStatVal, { color: C.red }]}>
                                                    {Number(ag.withdrawal_commission ?? 0).toLocaleString('ar-MA')}
                                                </Text>
                                                <Text style={s.agStatLbl}>سحب</Text>
                                            </View>
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </>
                )}

                {/* ══ TIERS PAR BANQUE ══════════════════════════ */}
                {tab === 'tiers' && (() => {
                    const byBank: Record<string, BankTier[]> = {};
                    (d?.bankTiers ?? []).forEach((t: BankTier) => {
                        const key = t.bank_name ?? 'بنك';
                        if (!byBank[key]) { byBank[key] = []; }
                        byBank[key].push(t);
                    });

                    const entries = Object.entries(byBank);

                    if (entries.length === 0) {
                        return (
                            <View style={s.empty}>
                                <Icon name="list-outline" size={48} color={C.textGray} />
                                <Text style={s.emptyTxt}>لا توجد شرائح</Text>
                                <Text style={s.emptyHint}>تأكد من تشغيل DataInitializer في الخادم</Text>
                            </View>
                        );
                    }

                    return (
                        <>
                            {entries.map(([bankName, tiers]) => {
                                const logo = getLogo(tiers[0]?.icon ?? bankName);
                                return (
                                    <View key={bankName} style={s.bankBlock}>
                                        <View style={s.bankBlockHeader}>
                                            {logo
                                                ? <Image source={logo} style={s.bankBlockLogo} resizeMode="contain" />
                                                : <Icon name="business" size={20} color={C.primary} />}
                                            <Text style={s.bankBlockName}>{bankName}</Text>
                                        </View>
                                        <View style={s.tableCard}>
                                            <View style={s.tableHeader}>
                                                <Text style={[s.tableHdrCell, { color: C.green }]}>إيداع</Text>
                                                <Text style={[s.tableHdrCell, { color: C.red }]}>سحب</Text>
                                                <Text style={[s.tableHdrCell, s.flex2]}>المبلغ (MRU)</Text>
                                            </View>
                                            {tiers.map((t: BankTier, i: number) => (
                                                <View key={i} style={[s.tableRow, i % 2 === 0 && s.tableRowAlt]}>
                                                    <Text style={[s.tableCell, { color: C.green }]}>
                                                        {Number(t.deposit_commission ?? 0)} MRU
                                                    </Text>
                                                    <Text style={[s.tableCell, { color: C.red }]}>
                                                        {Number(t.withdrawal_fee ?? 0)} MRU
                                                    </Text>
                                                    <Text style={[s.tableCell, s.flex2]}>
                                                        {Number(t.amount_from).toLocaleString()} – {Number(t.amount_to).toLocaleString()}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                );
                            })}
                        </>
                    );
                })()}

                <View style={s.bottomSpacer} />
            </ScrollView>

            {/* BOTTOM NAV */}
            <View style={s.bottomNav}>
                {([
                    { icon: 'person-outline',    label: 'الملف',     active: false, sc: 'Profile'      },
                    { icon: 'bar-chart-outline', label: 'التقارير',  active: false, sc: 'Reports'       },
                    { icon: 'business-outline',  label: 'الوكالات',  active: false, sc: 'Agencies'      },
                    { icon: 'receipt-outline',   label: 'المعاملات', active: false, sc: 'Transactions'  },
                    { icon: 'wallet',            label: 'العمولات',  active: true,  sc: ''              },
                    { icon: 'home-outline',      label: 'الرئيسية',  active: false, sc: 'Dashboard'     },
                ] as { icon: string; label: string; active: boolean; sc: string }[]).map((tb, i) => (
                    <TouchableOpacity key={i} style={s.navTab}
                                      onPress={() => tb.sc ? navigation.navigate(tb.sc) : undefined}>
                        {tb.active && <View style={s.navIndicator} />}
                        <Icon name={tb.icon} size={18} color={tb.active ? C.gold : C.textGray} />
                        <Text style={[s.navLabel, tb.active && s.navActive]}>{tb.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* MODAL EDIT RATE */}
            <Modal visible={editModal} transparent animationType="slide">
                <View style={s.modalOverlay}>
                    <View style={s.modalCard}>
                        <Text style={s.modalTitle}>تعديل نسبة {editAgency?.name}</Text>
                        <Text style={s.modalSubtitle}>النسبة الحالية: {editAgency?.rate}%</Text>
                        <View style={s.rateInputWrap}>
                            <Text style={s.rateSymbol}>%</Text>
                            <TextInput
                                style={s.rateInput}
                                value={newRate}
                                onChangeText={setNewRate}
                                keyboardType="numeric"
                                placeholder="50"
                                placeholderTextColor={C.textGray}
                                textAlign="right"
                            />
                        </View>
                        <View style={s.presetRow}>
                            {[25, 50, 60, 75].map(p => (
                                <TouchableOpacity key={p}
                                                  style={[s.presetBtn, newRate === String(p) && s.presetBtnSel]}
                                                  onPress={() => setNewRate(String(p))}>
                                    <Text style={[s.presetTxt, newRate === String(p) && s.presetTxtSel]}>{p}%</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <View style={s.modalBtns}>
                            <TouchableOpacity style={s.modalBtnSec} onPress={() => setEditModal(false)}>
                                <Text style={s.modalBtnSecTxt}>إلغاء</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[s.modalBtnPri, saving && { opacity: 0.7 }]}
                                onPress={saveRate} disabled={saving}>
                                {saving
                                    ? <ActivityIndicator color={C.white} size="small" />
                                    : <Text style={s.modalBtnPriTxt}>حفظ</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    root:    { flex: 1, backgroundColor: C.bg },
    header:  { backgroundColor: C.gold, paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20, alignItems: 'center' },
    headerTitle: { color: C.white, fontSize: 20, fontWeight: '800' },
    loader:  { marginTop: 60 },
    errorWrap:{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
    errorTxt: { fontSize: 14, color: C.textGray, textAlign: 'center' },
    retryBtn: { backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
    retryTxt: { color: C.white, fontSize: 14, fontWeight: '700' },
    body:    { flex: 1 },
    scroll:  { padding: 16, paddingBottom: 120 },
    totalCard: { backgroundColor: C.gold, marginHorizontal: 16, marginTop: -8, borderRadius: 18, padding: 18, flexDirection: 'row', justifyContent: 'space-between', shadowColor: C.gold, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
    totalLeft: { flex: 1 },
    totalLbl:  { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginBottom: 4 },
    totalVal:  { color: C.white, fontSize: 28, fontWeight: '900' },
    totalUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
    totalRight:{ justifyContent: 'center', gap: 8 },
    totalStat: { alignItems: 'flex-end' },
    tsBorder:  { borderTopWidth: 0.7, borderTopColor: 'rgba(255,255,255,0.3)', paddingTop: 8 },
    tSVal:     { fontSize: 14, fontWeight: '700' },
    tSLbl:     { color: 'rgba(255,255,255,0.7)', fontSize: 10 },
    tabsRow: { flexDirection: 'row', margin: 16, backgroundColor: C.white, borderRadius: 14, padding: 4, borderWidth: 0.7, borderColor: C.border },
    tabBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
    tabBtnSel: { backgroundColor: C.gold },
    tabTxt:    { fontSize: 11, fontWeight: '700', color: C.textGray },
    tabTxtSel: { color: C.white },
    statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    statCard: { flex: 1, backgroundColor: C.white, borderRadius: 14, padding: 16, alignItems: 'flex-end', gap: 6, borderWidth: 0.7, borderColor: C.border },
    statVal:  { fontSize: 18, fontWeight: '800' },
    statLbl:  { fontSize: 11, color: C.textGray },
    sectionTitle:    { fontSize: 13, fontWeight: '700', color: C.textDark, textAlign: 'right', marginBottom: 6 },
    sectionSubtitle: { fontSize: 11, color: C.textGray, textAlign: 'right', marginBottom: 14 },
    empty:    { alignItems: 'center', paddingVertical: 40, gap: 10 },
    emptyTxt: { fontSize: 14, color: C.textGray, fontWeight: '600' },
    emptyHint:{ fontSize: 12, color: C.textGray, textAlign: 'center' },
    card:    { backgroundColor: C.white, borderRadius: 16, borderWidth: 0.7, borderColor: C.border, overflow: 'hidden' },
    commRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 8 },
    commIcon:{ width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    commMid: { flex: 1, alignItems: 'flex-end' },
    commAgency: { fontSize: 12, fontWeight: '700', color: C.textDark },
    commType:   { fontSize: 10, color: C.textGray, marginTop: 3 },
    commRate:   { fontSize: 10, color: C.primary, marginTop: 2 },
    commRight:  { alignItems: 'flex-start', minWidth: 64 },
    commAmt:    { fontSize: 14, fontWeight: '800' },
    commSuffix: { fontSize: 9, color: C.textGray },
    commDate:   { fontSize: 9, color: C.textGray, marginTop: 3 },
    divider:    { height: 0.7, backgroundColor: C.border, marginHorizontal: 14 },
    agCard:    { backgroundColor: C.white, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 0.7, borderColor: C.border },
    agHeader:  { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
    agLogoBox: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#F0F0FF', justifyContent: 'center', alignItems: 'center', padding: 6, marginLeft: 12 },
    agLogo:    { width: '100%', height: '100%' },
    agInfo:    { flex: 1, alignItems: 'flex-end' },
    agName:    { fontSize: 16, fontWeight: '800', color: C.textDark },
    rateBadge: { backgroundColor: '#FFF8F0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4, borderWidth: 1, borderColor: C.gold + '60' },
    rateTxt:   { fontSize: 12, color: C.gold, fontWeight: '700' },
    editBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EEF0FF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    editTxt:   { fontSize: 12, color: C.primary, fontWeight: '600' },
    agStats:   { flexDirection: 'row', borderTopWidth: 0.7, borderTopColor: C.border, paddingTop: 12 },
    agStat:    { flex: 1, alignItems: 'center' },
    agStatBorder: { borderLeftWidth: 0.7, borderRightWidth: 0.7, borderColor: C.border },
    agStatVal: { fontSize: 16, fontWeight: '800' },
    agStatLbl: { fontSize: 10, color: C.textGray, marginTop: 3 },
    tableCard:    { backgroundColor: C.white, borderRadius: 14, borderWidth: 0.7, borderColor: C.border, overflow: 'hidden', marginBottom: 8 },
    tableHeader:  { flexDirection: 'row', backgroundColor: '#F7F8FC', padding: 12, borderBottomWidth: 0.7, borderBottomColor: C.border },
    tableHdrCell: { flex: 1, fontSize: 11, fontWeight: '700', color: C.textGray, textAlign: 'center' },
    tableRow:     { flexDirection: 'row', padding: 12 },
    tableRowAlt:  { backgroundColor: '#FAFBFF' },
    tableCell:    { flex: 1, fontSize: 12, color: C.textDark, textAlign: 'center', fontWeight: '600' },
    flex2:        { flex: 2 },
    bankBlock:        { marginBottom: 20 },
    bankBlockHeader:  { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
    bankBlockLogo:    { width: 44, height: 28 },
    bankBlockName:    { fontSize: 14, fontWeight: '800', color: C.textDark },
    bottomSpacer: { height: 20 },
    bottomNav:    { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 0.7, borderTopColor: C.border, paddingBottom: 24, paddingTop: 10, elevation: 12 },
    navTab:       { flex: 1, alignItems: 'center', position: 'relative' },
    navIndicator: { width: 20, height: 2.5, borderRadius: 2, backgroundColor: C.gold, position: 'absolute', top: -10 },
    navLabel:     { fontSize: 8, color: C.textGray, marginTop: 2 },
    navActive:    { color: C.gold, fontWeight: '700' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalCard:    { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
    modalTitle:   { fontSize: 18, fontWeight: '800', color: C.textDark, textAlign: 'center', marginBottom: 6 },
    modalSubtitle:{ fontSize: 13, color: C.textGray, textAlign: 'center', marginBottom: 20 },
    rateInputWrap:{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7F8FC', borderRadius: 14, borderWidth: 1.5, borderColor: C.gold, paddingHorizontal: 16, marginBottom: 16 },
    rateInput:    { flex: 1, fontSize: 28, fontWeight: '800', color: C.gold, paddingVertical: 14, textAlign: 'right' },
    rateSymbol:   { fontSize: 24, color: C.gold, fontWeight: '700' },
    presetRow:    { flexDirection: 'row', gap: 10, marginBottom: 24 },
    presetBtn:    { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: '#F7F8FC', borderWidth: 1, borderColor: C.border },
    presetBtnSel: { backgroundColor: C.gold, borderColor: C.gold },
    presetTxt:    { fontSize: 14, fontWeight: '700', color: C.textGray },
    presetTxtSel: { color: C.white },
    modalBtns:    { flexDirection: 'row', gap: 12 },
    modalBtnSec:  { flex: 1, borderRadius: 14, paddingVertical: 16, alignItems: 'center', backgroundColor: '#F7F8FC', borderWidth: 1, borderColor: C.border },
    modalBtnSecTxt:{ color: C.textGray, fontSize: 15, fontWeight: '600' },
    modalBtnPri:  { flex: 1, borderRadius: 14, paddingVertical: 16, alignItems: 'center', backgroundColor: C.gold },
    modalBtnPriTxt:{ color: C.white, fontSize: 15, fontWeight: '700' },
    balBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E6FAF0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginTop: 6, borderWidth: 1, borderColor: '#BBF7D0' },
    balTxt:   { fontSize: 11, color: C.green, fontWeight: '700' },
});