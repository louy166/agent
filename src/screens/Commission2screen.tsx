// ============================================================
// src/screens/Commission2Screen.tsx
// ✅ Couleur orange | Carte solde total | Commissions par banque
// ✅ Modal : sélectionner une opération passée + ajouter commission
// ✅ Intégration de la navigation basse (Bottom Navigation)
// ============================================================
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Alert, ActivityIndicator, Image, Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';

// ── CONFIGURATION BACKEND ────────────────────────────────────
// Modifiez cette URL lors du passage en production ou en local
const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    orange: '#FFA826', white: '#FFFFFF', bg: '#F4F5FA',
    textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', green: '#18C96A', red: '#F05151',
    orangeLight: '#FFF8F0', orangeBorder: '#FFD580',
};

const LOGO_MAP: Record<string, ReturnType<typeof require>> = {
    bankily: require('../assets/logos/bankily.png'),
    masrvi:  require('../assets/logos/masrvi.png'),
    moov:    require('../assets/logos/moov.png'),
    sedad:   require('../assets/logos/sedad.png'),
    bimbank: require('../assets/logos/bimbank.png'),
    amanty:  require('../assets/logos/amanty.png'),
    click:   require('../assets/logos/click.png'),
};
const getLogo = (name: string) =>
    LOGO_MAP[Object.keys(LOGO_MAP).find(k => (name ?? '').toLowerCase().includes(k)) ?? ''] ?? null;

interface BankComm {
    id: number; name: string; icon: string;
    total: number; today: number; count: number;
}
interface RecentTx {
    id: number | string; reference: string;
    clientName: string; agencyName: string;
    amount: number; type: string; date: string;
    manualCommission?: number;
}
interface Props { navigation: { goBack: () => void; navigate: (screen: string) => void } }

export default function Commission2Screen({ navigation }: Props) {
    const { getToken } = useAuth();

    // ── Data ──────────────────────────────────────────────────
    const [banks,     setBanks]     = useState<BankComm[]>([]);
    const [totalComm, setTotalComm] = useState(0);
    const [loading,   setLoading]   = useState(true);

    // ── Modal ─────────────────────────────────────────────────
    const [modalVisible, setModal]       = useState(false);
    const [recentTx,     setRecentTx]    = useState<RecentTx[]>([]);
    const [loadingTx,    setLoadingTx]   = useState(false);
    const [selectedTx,   setSelectedTx]  = useState<RecentTx | null>(null);
    const [commission,   setCommission]  = useState('');
    const [saving,       setSaving]      = useState(false);
    const [searchTx,     setSearchTx]    = useState('');

    // ── Charger données ───────────────────────────────────────
    const load = useCallback(async () => {
        const token = getToken();
        setLoading(true);
        try {
            const res = await fetch(`${API}/commissions`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const stats: BankComm[] = (data.agencyStats ?? []).map((a: any) => ({
                    id:    a.id ?? 0,
                    name:  a.name ?? a.agency_name ?? '—',
                    icon:  a.icon ?? '',
                    total: Number(a.total_commission ?? 0),
                    today: Number(a.today_commission ?? 0),
                    count: Number(a.transaction_count ?? 0),
                }));
                setBanks(stats);
                setTotalComm(stats.reduce((s, b) => s + b.total, 0));
            }
        } catch { } finally { setLoading(false); }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    // ── Charger dernières opérations quand modal s'ouvre ──────
    const openModal = async () => {
        setModal(true);
        setSelectedTx(null);
        setCommission('');
        setSearchTx('');
        setLoadingTx(true);
        try {
            const token = getToken();
            const res = await fetch(`${API}/transactions`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const txList: RecentTx[] = (Array.isArray(data) ? data : [])
                    .filter((t: any) => t.type === 'DEPOSIT' || t.type === 'WITHDRAWAL')
                    .slice(0, 50)
                    .map((t: any) => ({
                        id:               t.id,
                        reference:        t.reference ?? '—',
                        clientName:       t.clientName ?? '—',
                        agencyName:       t.agencyName ?? '—',
                        amount:           Math.abs(Number(t.amount ?? 0)),
                        type:             t.type,
                        date:             t.date ?? '',
                        manualCommission: Number(t.manualCommission ?? 0),
                    }));
                setRecentTx(txList);
            }
        } catch { } finally { setLoadingTx(false); }
    };

    // ── Filtrer les opérations ────────────────────────────────
    const filteredTx = recentTx.filter(tx =>
        searchTx === '' ||
        tx.clientName.toLowerCase().includes(searchTx.toLowerCase()) ||
        tx.agencyName.toLowerCase().includes(searchTx.toLowerCase()) ||
        tx.reference.toLowerCase().includes(searchTx.toLowerCase())
    );

    // ── Sauvegarder commission sur l'opération sélectionnée ───
    const handleSave = async () => {
        if (!selectedTx)          { Alert.alert('تنبيه', 'اختر عملية من القائمة'); return; }
        if (!parseFloat(commission)) { Alert.alert('تنبيه', 'أدخل مبلغ العمولة');   return; }

        setSaving(true);
        try {
            const token = getToken();
            const res = await fetch(`${API}/transactions/${selectedTx.id}/commission`, {
                method:  'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ manualCommission: parseFloat(commission) }),
            });
            if (res.ok) {
                Alert.alert('✅ تم الحفظ',
                    `تم إضافة عمولة ${parseFloat(commission).toLocaleString('ar-MA')} أوقية\n` +
                    `للعملية: ${selectedTx.reference}`,
                    [{ text: 'حسناً' }]
                );
                setModal(false);
                load();
            } else {
                const res2 = await fetch(`${API}/commissions/manual`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({
                        transactionId:    selectedTx.id,
                        manualCommission: parseFloat(commission),
                    }),
                });
                if (res2.ok) {
                    Alert.alert('✅ تم الحفظ', `تم إضافة العمولة بنجاح`);
                    setModal(false);
                    load();
                } else {
                    Alert.alert('خطأ', 'تعذر حفظ العمولة');
                }
            }
        } catch { Alert.alert('خطأ', 'تعذر الاتصال'); }
        finally { setSaving(false); }
    };

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />

            {/* ══ HEADER ══ */}
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>عمولاتي</Text>
                    <Text style={s.headerSub}>إضافة وتتبع العمولات اليدوية</Text>
                </View>
            </View>

            {/* Conteneur principal flexible pour pousser le bottomNav vers le bas */}
            <View style={s.mainContent}>
                {/* ══ CARTE إجمالي العمولات ══ */}
                <View style={s.balCard}>
                    <View style={s.balLabelRow}>
                        <Icon name="cash-outline" size={15} color="rgba(255,255,255,0.75)" />
                        <Text style={s.balLabel}>  إجمالي العمولات</Text>
                    </View>
                    {loading ? <ActivityIndicator color={C.white} style={{ marginVertical: 12 }} /> : (
                        <Text style={s.balAmount}>
                            <Text style={s.balNum}>{totalComm.toLocaleString('ar-MA')}</Text>
                            {'  '}<Text style={s.balUnit}>أوقية</Text>
                        </Text>
                    )}
                    <View style={s.balDivider} />
                    <View style={s.balRow}>
                        <View style={s.balStat}>
                            <Text style={s.balStatLbl}>عدد الوكالات</Text>
                            <Text style={s.balStatVal}>{banks.length}</Text>
                        </View>
                        <View style={s.balStat}>
                            <Text style={s.balStatLbl}>إجمالي العمليات</Text>
                            <Text style={s.balStatVal}>{banks.reduce((s, b) => s + b.count, 0)}</Text>
                        </View>
                    </View>
                </View>

                {/* ══ قائمة العمولات بالبنك ══ */}
                <ScrollView style={s.flex1} contentContainerStyle={s.scroll}
                            showsVerticalScrollIndicator={false}>
                    <Text style={s.sectionTitle}>العمولات حسب الوكالة</Text>

                    {loading && <ActivityIndicator color={C.orange} style={{ marginTop: 40 }} />}

                    {!loading && banks.length === 0 && (
                        <View style={s.emptyWrap}>
                            <Icon name="cash-outline" size={52} color={C.textGray} />
                            <Text style={s.emptyTitle}>لا توجد عمولات بعد</Text>
                            <Text style={s.emptyTxt}>اضغط + لإضافة عمولة لعملية سابقة</Text>
                            <TouchableOpacity style={s.emptyBtn} onPress={openModal}>
                                <Icon name="add-circle-outline" size={18} color={C.white} />
                                <Text style={s.emptyBtnTxt}>إضافة عمولة</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {banks.map((bank, i) => {
                        const logo = getLogo(bank.icon || bank.name);
                        return (
                            <View key={bank.id ?? i} style={s.bankCard}>
                                <View style={s.bankLeft}>
                                    <View style={s.bankLogoWrap}>
                                        {logo
                                            ? <Image source={logo} style={s.bankLogo} resizeMode="contain" />
                                            : <Icon name="business" size={28} color={C.orange} />}
                                    </View>
                                    <View>
                                        <Text style={s.bankName}>{bank.name}</Text>
                                        <Text style={s.bankCount}>{bank.count} عملية</Text>
                                    </View>
                                </View>
                                <View style={s.bankRight}>
                                    <Text style={s.bankTotal}>{bank.total.toLocaleString('ar-MA')}</Text>
                                    <Text style={s.bankUnit}>أوقية</Text>
                                    {bank.today > 0 && (
                                        <View style={s.todayBadge}>
                                            <Text style={s.todayTxt}>+{bank.today.toLocaleString('ar-MA')} اليوم</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>
            </View>

            {/* FAB */}
            <TouchableOpacity style={s.fab} onPress={openModal}>
                <Icon name="add" size={30} color={C.white} />
            </TouchableOpacity>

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
                        <Icon name={tb.icon} size={18} color={tb.active ? C.orange : C.textGray} />
                        <Text style={[s.navLabel, tb.active && s.navActive]}>{tb.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* ══ MODAL ══ */}
            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <View style={s.modalBox}>

                        {/* Header modal */}
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => setModal(false)}>
                                <Icon name="close" size={24} color={C.textDark} />
                            </TouchableOpacity>
                            <Text style={s.modalTitle}>إضافة عمولة لعملية سابقة</Text>
                        </View>
                        <Text style={s.modalSub}>
                            اختر العملية التي نسيت إضافة عمولتها أو أدخلت عمولة خاطئة
                        </Text>

                        {/* ÉTAPE 1 : اختر العملية */}
                        {!selectedTx ? (
                            <>
                                {/* بحث */}
                                <View style={s.searchBox}>
                                    <Icon name="search-outline" size={16} color={C.textGray} />
                                    <TextInput
                                        style={s.searchInput}
                                        value={searchTx}
                                        onChangeText={setSearchTx}
                                        placeholder="بحث باسم العميل أو الوكالة..."
                                        textAlign="right"
                                        placeholderTextColor={C.textGray}
                                    />
                                </View>

                                {loadingTx ? (
                                    <ActivityIndicator color={C.orange} style={{ marginTop: 30 }} />
                                ) : (
                                    <ScrollView style={s.txList} showsVerticalScrollIndicator={false}>
                                        {filteredTx.length === 0 && (
                                            <Text style={s.noTx}>لا توجد عمليات مطابقة</Text>
                                        )}
                                        {filteredTx.map((tx, i) => {
                                            const logo = getLogo(tx.agencyName);
                                            const isDeposit = tx.type === 'DEPOSIT';
                                            return (
                                                <TouchableOpacity key={tx.id ?? i}
                                                                  style={s.txItem}
                                                                  onPress={() => {
                                                                      setSelectedTx(tx);
                                                                      setCommission(tx.manualCommission ? String(tx.manualCommission) : '');
                                                                  }}>
                                                    <View style={[s.txIcon, { backgroundColor: isDeposit ? '#E8FFF3' : '#FFF5F5' }]}>
                                                        <Icon
                                                            name={isDeposit ? 'arrow-down' : 'arrow-up'}
                                                            size={16}
                                                            color={isDeposit ? C.green : C.red}
                                                        />
                                                    </View>
                                                    <View style={s.txInfo}>
                                                        <Text style={s.txClient}>{tx.clientName}</Text>
                                                        <Text style={s.txMeta}>
                                                            {tx.agencyName} · {tx.date}
                                                        </Text>
                                                        {tx.manualCommission && tx.manualCommission > 0 ? (
                                                            <Text style={s.txHasComm}>
                                                                عمولة حالية: {tx.manualCommission.toLocaleString('ar-MA')} أوقية
                                                            </Text>
                                                        ) : (
                                                            <Text style={s.txNoComm}>بدون عمولة</Text>
                                                        )}
                                                    </View>
                                                    <View style={s.txAmountWrap}>
                                                        <Text style={[s.txAmount, { color: isDeposit ? C.green : C.red }]}>
                                                            {tx.amount.toLocaleString('ar-MA')}
                                                        </Text>
                                                        <Text style={s.txUnit}>أوقية</Text>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                )}
                            </>
                        ) : (
                            /* ÉTAPE 2 : أدخل العمولة للعملية المختارة */
                            <>
                                <TouchableOpacity style={s.selectedTxCard}
                                                  onPress={() => setSelectedTx(null)}>
                                    <View style={s.selectedTxLeft}>
                                        <View style={[s.txIcon, {
                                            backgroundColor: selectedTx.type === 'DEPOSIT' ? '#E8FFF3' : '#FFF5F5'
                                        }]}>
                                            <Icon
                                                name={selectedTx.type === 'DEPOSIT' ? 'arrow-down' : 'arrow-up'}
                                                size={16}
                                                color={selectedTx.type === 'DEPOSIT' ? C.green : C.red}
                                            />
                                        </View>
                                        <View>
                                            <Text style={s.selectedTxClient}>{selectedTx.clientName}</Text>
                                            <Text style={s.selectedTxMeta}>
                                                {selectedTx.agencyName} · {selectedTx.date}
                                            </Text>
                                            <Text style={s.selectedTxAmount}>
                                                {selectedTx.amount.toLocaleString('ar-MA')} أوقية
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={s.changeTxBtn}>
                                        <Text style={s.changeTxTxt}>تغيير</Text>
                                        <Icon name="swap-horizontal" size={14} color={C.orange} />
                                    </View>
                                </TouchableOpacity>

                                <Text style={s.mLabel}>
                                    {selectedTx.manualCommission && selectedTx.manualCommission > 0
                                        ? 'تعديل العمولة'
                                        : 'أدخل عمولتك لهذه العملية'}
                                </Text>
                                <View style={s.mCommBox}>
                                    <Icon name="cash" size={22} color={C.orange} />
                                    <TextInput
                                        style={s.mCommInput}
                                        value={commission}
                                        onChangeText={setCommission}
                                        placeholder="0"
                                        keyboardType="numeric"
                                        textAlign="right"
                                        placeholderTextColor={C.textGray}
                                        autoFocus
                                    />
                                    <Text style={s.mCommUnit}>أوقية</Text>
                                </View>

                                {parseFloat(commission) > 0 && (
                                    <View style={s.commSummary}>
                                        <Icon name="checkmark-circle" size={16} color={C.green} />
                                        <Text style={s.commSummaryTxt}>
                                            ستضيف {parseFloat(commission).toLocaleString('ar-MA')} أوقية
                                            {selectedTx.manualCommission && selectedTx.manualCommission > 0
                                                ? ` (كانت ${selectedTx.manualCommission.toLocaleString('ar-MA')})`
                                                : ' كعمولة جديدة'}
                                        </Text>
                                    </View>
                                )}

                                <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.7 }]}
                                                  onPress={handleSave} disabled={saving}>
                                    {saving ? <ActivityIndicator color={C.white} />
                                        : <Icon name="save-outline" size={20} color={C.white} />}
                                    <Text style={s.saveBtnTxt}>حفظ العمولة</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    // Le reste de vos styles demeure identique...
    flex1: { flex: 1 },
    root:  { flex: 1, backgroundColor: C.bg },
    mainContent: { flex: 1 },
    header: { backgroundColor: C.orange, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    back:   { padding: 4 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle:  { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub:    { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
    addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
    balCard:    { backgroundColor: C.orange, marginHorizontal: 16, marginTop: 12, borderRadius: 20, padding: 22, elevation: 8, shadowColor: C.orange, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16 },
    balLabelRow:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
    balLabel:   { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
    balAmount:  { textAlign: 'right', marginTop: 8 },
    balNum:     { color: C.white, fontSize: 34, fontWeight: '800' },
    balUnit:    { color: 'rgba(255,255,255,0.9)', fontSize: 20 },
    balDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 14 },
    balRow:     { flexDirection: 'row', justifyContent: 'space-around' },
    balStat:    { alignItems: 'center' },
    balStatLbl: { color: 'rgba(255,255,255,0.65)', fontSize: 11 },
    balStatVal: { color: C.white, fontSize: 18, fontWeight: '800', marginTop: 4 },
    scroll:       { padding: 16, paddingBottom: 100 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 14, marginTop: 4 },
    bankCard:     { flexDirection: 'row', backgroundColor: C.white, borderRadius: 16, padding: 16, marginBottom: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 },
    bankLeft:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    bankLogoWrap: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.orangeLight, justifyContent: 'center', alignItems: 'center', padding: 6 },
    bankLogo:     { width: '100%', height: '100%' },
    bankName:     { fontSize: 15, fontWeight: '700', color: C.textDark },
    bankCount:    { fontSize: 11, color: C.textGray, marginTop: 3 },
    bankRight:    { alignItems: 'flex-end' },
    bankTotal:    { fontSize: 20, fontWeight: '800', color: C.orange },
    bankUnit:     { fontSize: 11, color: C.textGray },
    todayBadge:   { backgroundColor: '#E8FFF3', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
    todayTxt:     { fontSize: 10, color: C.green, fontWeight: '700' },
    emptyWrap:    { alignItems: 'center', paddingTop: 50, gap: 12 },
    emptyTitle:   { fontSize: 18, fontWeight: '700', color: C.textDark },
    emptyTxt:     { fontSize: 13, color: C.textGray },
    emptyBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.orange, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
    emptyBtnTxt:  { color: C.white, fontSize: 14, fontWeight: '700' },
    fab: { position: 'absolute', bottom: 90, left: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: C.orange, justifyContent: 'center', alignItems: 'center', elevation: 10, shadowColor: C.orange, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.45, shadowRadius: 12, zIndex: 99 },
    bottomNav: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 24, paddingTop: 8, justifyContent: 'space-around', alignItems: 'center' },
    navTab: { alignItems: 'center', flex: 1, position: 'relative', paddingTop: 8 },
    navIndicator: { position: 'absolute', top: 0, width: 24, height: 3, backgroundColor: C.orange, borderRadius: 1.5 },
    navLabel: { fontSize: 10, color: C.textGray, marginTop: 4, fontWeight: '600' },
    navActive: { color: C.orange, fontWeight: '700' },
    modalOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    modalBox:      { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '92%' },
    modalHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    modalTitle:    { fontSize: 17, fontWeight: '800', color: C.textDark },
    modalSub:      { fontSize: 12, color: C.textGray, textAlign: 'right', marginBottom: 16 },
    searchBox:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8F9FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, marginBottom: 12 },
    searchInput:   { flex: 1, fontSize: 13, color: C.textDark, paddingVertical: 11 },
    txList:        { maxHeight: 380 },
    noTx:          { textAlign: 'center', color: C.textGray, marginTop: 30, fontSize: 14 },
    txItem:        { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.white, marginBottom: 8, gap: 10 },
    txIcon:        { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    txInfo:        { flex: 1, alignItems: 'flex-end' },
    txClient:      { fontSize: 14, fontWeight: '700', color: C.textDark },
    txMeta:        { fontSize: 11, color: C.textGray, marginTop: 2 },
    txHasComm:     { fontSize: 11, color: C.orange, fontWeight: '600', marginTop: 2 },
    txNoComm:      { fontSize: 11, color: C.textGray, marginTop: 2 },
    txAmountWrap:  { alignItems: 'flex-end' },
    txAmount:      { fontSize: 15, fontWeight: '800' },
    txUnit:        { fontSize: 10, color: C.textGray },
    selectedTxCard:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.orangeLight, borderRadius: 14, borderWidth: 1.5, borderColor: C.orangeBorder, padding: 14, marginBottom: 4 },
    selectedTxLeft:  { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    selectedTxClient:{ fontSize: 14, fontWeight: '700', color: C.textDark },
    selectedTxMeta:  { fontSize: 11, color: C.textGray, marginTop: 2 },
    selectedTxAmount:{ fontSize: 13, fontWeight: '700', color: C.orange, marginTop: 2 },
    changeTxBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
    changeTxTxt:     { fontSize: 12, color: C.orange, fontWeight: '700' },
    mLabel:          { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 8, marginTop: 16 },
    mCommBox:        { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.orange, borderRadius: 14, paddingHorizontal: 14, gap: 10, backgroundColor: C.orangeLight },
    mCommInput:      { flex: 1, fontSize: 28, fontWeight: '800', color: C.orange, paddingVertical: 14, textAlign: 'right' },
    mCommUnit:       { fontSize: 14, color: C.orange, fontWeight: '600' },
    commSummary:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 4 },
    commSummaryTxt:  { fontSize: 12, color: C.green, fontWeight: '600', flex: 1, textAlign: 'right' },
    saveBtn:         { backgroundColor: C.orange, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 24, marginBottom: 8, elevation: 4 },
    saveBtnTxt:      { color: C.white, fontSize: 16, fontWeight: '700' },
});