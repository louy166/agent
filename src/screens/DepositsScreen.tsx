// ============================================================
// src/screens/DepositsScreen.tsx — ودائع العملاء (مجمعة حسب رقم الهاتف)
// ============================================================
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, ActivityIndicator, TextInput, Alert, Modal, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';

// ── CONFIGURATION BACKEND ────────────────────────────────────
// Modifiez cette URL lors du passage en production ou en local
const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    teal:    '#17C2C2', tealLight: '#E8FFFE', white: '#FFFFFF',
    bg:      '#F7F8FC', textDark: '#1E2A45', textGray: '#9AA3BE',
    border:  '#E8ECF5', green: '#00A362', red: '#E03030',
    orange:  '#FF9800', blue: '#4D7FFF', blueLight: '#EEF3FF'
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

interface Deposit {
    id: number; clientPhone: string;
    amount: number; type: 'CASH' | 'BANK'; bankName: string;
    bankAccount: string; status: 'ACTIVE' | 'WITHDRAWN';
    reference: string; notes: string; createdAt: string;
    withdrawnAt?: string;
}

interface ClientGroup {
    phone: string;
    totalAmount: number;
    activeCount: number;
    allDeposits: Deposit[];
}

interface Props {
    navigation: { navigate: (s: string) => void; goBack: () => void };
}

export default function DepositsScreen({ navigation }: Props) {
    const [deposits,    setDeposits]    = useState<Deposit[]>([]);
    const [totalActive, setTotalActive] = useState(0);
    const [countActive, setCountActive] = useState(0);
    const [loading,     setLoading]     = useState(true);
    const [addModal,    setAddModal]    = useState(false);
    const [tab,         setTab]         = useState<'ACTIVE' | 'ALL'>('ACTIVE');
    const [saving,      setSaving]      = useState(false);

    // Navigation interne : Client sélectionné pour voir ses détails
    const [selectedClient, setSelectedClient] = useState<ClientGroup | null>(null);

    // Form state
    const [form, setForm] = useState({
        clientPhone: '', amount: '',
        type: 'CASH' as 'CASH' | 'BANK',
        bankKey: '', bankAccount: '', notes: '',
    });

    const load = useCallback(async () => {
        setLoading(true);
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        try {
            const res = await fetch(`${API}/deposits`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                const allDeps: Deposit[] = data.deposits ?? [];
                setDeposits(allDeps);
                setTotalActive(Number(data.totalActive ?? 0));
                setCountActive(Number(data.countActive ?? 0));

                if (selectedClient) {
                    const updatedDeps = allDeps.filter(d => d.clientPhone === selectedClient.phone);
                    if (updatedDeps.length > 0) {
                        const actCount = updatedDeps.filter(d => d.status === 'ACTIVE').length;
                        const totAmt = updatedDeps.filter(d => d.status === 'ACTIVE').reduce((sum, d) => sum + Number(d.amount), 0);
                        setSelectedClient({
                            phone: selectedClient.phone,
                            totalAmount: totAmt,
                            activeCount: actCount,
                            allDeposits: updatedDeps
                        });
                    } else {
                        setSelectedClient(null);
                    }
                }
            }
        } catch (e) { console.warn('[Deposits]', e); }
        finally { setLoading(false); }
    }, [selectedClient]);

    useFocusEffect(useCallback(() => { load(); }, []));

    // ── Regroupement des dépôts par numéro de téléphone unique ───────────────────
    const getGroupedClients = (): ClientGroup[] => {
        const groups: Record<string, Deposit[]> = {};

        deposits.forEach(d => {
            if (!groups[d.clientPhone]) {
                groups[d.clientPhone] = [];
            }
            groups[d.clientPhone].push(d);
        });

        const clientGroups: ClientGroup[] = Object.keys(groups).map(phone => {
            const clientDeps = groups[phone];
            const activeDeps = clientDeps.filter(d => d.status === 'ACTIVE');
            const totalAmt = activeDeps.reduce((sum, d) => sum + Number(d.amount), 0);

            return {
                phone,
                totalAmount: totalAmt,
                activeCount: activeDeps.length,
                allDeposits: clientDeps
            };
        });

        if (tab === 'ACTIVE') {
            return clientGroups.filter(c => c.activeCount > 0);
        }
        return clientGroups;
    };

    // ── إضافة وديعة ────────────────────────────────────────────
    const handleAdd = async () => {
        const cleanPhone = form.clientPhone.trim();
        if (!cleanPhone) { Alert.alert('تنبيه', 'أدخل رقم هاتف العميل'); return; }
        if (cleanPhone.length !== 8 || !/^\d+$/.test(cleanPhone)) {
            Alert.alert('تنبيه', 'رقم الهاتف يجب أن يتكون من 8 أرقام تماماً'); return;
        }
        if (!['2', '3', '4'].includes(cleanPhone.charAt(0))) {
            Alert.alert('تنبيه', 'يجب أن يبدأ رقم الهاتف بـ 2 أو 3 أو 4'); return;
        }
        if (!form.amount || parseFloat(form.amount) <= 0) {
            Alert.alert('تنبيه', 'أدخل مبلغ صحيح'); return;
        }
        if (form.type === 'BANK' && !form.bankKey) {
            Alert.alert('تنبيه', 'اختر البنك'); return;
        }

        setSaving(true);
        const token = getGlobalToken();
        try {
            const bankInfo = BANKS.find(b => b.key === form.bankKey);
            const res = await fetch(`${API}/deposits`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    clientPhone: cleanPhone,
                    amount:      parseFloat(form.amount),
                    type:        form.type,
                    bankName:    bankInfo?.name ?? '',
                    bankAccount: form.bankAccount.trim(),
                    notes:       form.notes.trim(),
                }),
            });
            if (res.ok) {
                Alert.alert('✅', 'تم تسجيل الوديعة بنجاح');
                setAddModal(false);
                setForm({ clientPhone:'', amount:'', type:'CASH', bankKey:'', bankAccount:'', notes:'' });
                await load();
            } else {
                const err = await res.text();
                Alert.alert('خطأ', err);
            }
        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
        finally { setSaving(false); }
    };

    // ── سحب وديعة ──────────────────────────────────────────────
    const handleWithdraw = (deposit: Deposit) => {
        Alert.alert(
            'سحب الوديعة',
            `هل تريد سحب هذه الوديعة؟\nالمبلغ: ${Number(deposit.amount).toLocaleString('ar-MA')} أوقية`,
            [
                { text: 'إلغاء', style: 'cancel' },
                {
                    text: 'سحب', style: 'destructive',
                    onPress: async () => {
                        const token = getGlobalToken();
                        try {
                            const res = await fetch(`${API}/deposits/${deposit.id}/withdraw`, {
                                method: 'PUT', headers: { Authorization: `Bearer ${token}` },
                            });
                            if (res.ok) { Alert.alert('✅', 'تم سحب الوديعة'); await load(); }
                            else { Alert.alert('خطأ', 'فشل السحب'); }
                        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
                    },
                },
            ]
        );
    };

    const groupedClients = getGroupedClients();

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.teal} />

            {/* HEADER */}
            <View style={s.header}>
                <TouchableOpacity
                    style={s.backBtnHeader}
                    onPress={() => selectedClient ? setSelectedClient(null) : navigation.goBack()}
                >
                    <Icon name="arrow-back" size={24} color={C.white} />
                </TouchableOpacity>
                <View style={s.headerTitleContainer}>
                    <Text style={s.headerTitle}>
                        {selectedClient ? `العميل: ${selectedClient.phone}` : 'ودائع العملاء'}
                    </Text>
                    <Text style={s.headerSub}>
                        {selectedClient ? 'تاريخ كامل عمليات الإيداع للرقم' : 'حفظ أموال العملاء بدون عمولة'}
                    </Text>
                </View>
            </View>

            {/* STATS CARD */}
            {!selectedClient && (
                <View style={s.statCard}>
                    <View style={s.statItem}>
                        <Text style={s.statVal}>{totalActive.toLocaleString('ar-MA')}</Text>
                        <Text style={s.statLbl}>إجمالي الودائع النشطة</Text>
                    </View>
                    <View style={s.statDivider} />
                    <View style={s.statItem}>
                        <Text style={s.statVal}>{countActive}</Text>
                        <Text style={s.statLbl}>الودائع النشطة</Text>
                    </View>
                    <View style={s.statDivider} />
                    <View style={s.statItem}>
                        <Text style={s.statVal}>{groupedClients.length}</Text>
                        <Text style={s.statLbl}>عدد العملاء</Text>
                    </View>
                </View>
            )}

            {/* ACTIONS ROW */}
            {!selectedClient && (
                <View style={s.toolsRow}>
                    <TouchableOpacity style={s.addBtn} onPress={() => setAddModal(true)}>
                        <Icon name="add" size={18} color={C.white} />
                        <Text style={s.addBtnTxt}>وديعة جديدة</Text>
                    </TouchableOpacity>
                    <View style={s.tabs}>
                        <TouchableOpacity
                            style={[s.tabBtn, tab === 'ACTIVE' && s.tabBtnSel]}
                            onPress={() => setTab('ACTIVE')}>
                            <Text style={[s.tabTxt, tab === 'ACTIVE' && s.tabTxtSel]}>النشطين</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[s.tabBtn, tab === 'ALL' && s.tabBtnSel]}
                            onPress={() => setTab('ALL')}>
                            <Text style={[s.tabTxt, tab === 'ALL' && s.tabTxtSel]}>الكل</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* VUE PRINCIPALE */}
            {loading ? (
                <ActivityIndicator color={C.teal} size="large" style={s.loader} />
            ) : (
                <ScrollView style={s.list} contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>

                    {/* ── 1. HISTORIQUE DU CLIENT COMPLET ── */}
                    {selectedClient ? (
                        <View style={{ paddingTop: 10 }}>
                            <TouchableOpacity style={s.returnBtn} onPress={() => setSelectedClient(null)}>
                                <Icon name="chevron-forward" size={16} color={C.teal} />
                                <Text style={s.returnBtnTxt}>العودة لقائمة العملاء</Text>
                            </TouchableOpacity>

                            {selectedClient.allDeposits.map(d => (
                                <View key={d.id} style={[s.card, d.status === 'WITHDRAWN' && s.cardWithdrawn]}>
                                    <View style={s.cardHeader}>
                                        <View style={[s.typeIcon, { backgroundColor: d.type === 'CASH' ? '#E6FAF0' : C.tealLight }]}>
                                            <Icon name={d.type === 'CASH' ? 'cash' : 'card'} size={18}
                                                  color={d.type === 'CASH' ? C.green : C.teal} />
                                        </View>
                                        <View style={s.cardInfo}>
                                            <Text style={s.clientName}>{d.reference}</Text>
                                            <Text style={s.clientPhone}>
                                                {d.type === 'CASH' ? 'نقداً' : d.bankName} {d.bankAccount ? `(${d.bankAccount})` : ''}
                                            </Text>
                                        </View>
                                        <View style={[s.statusBadge, d.status === 'ACTIVE' ? s.badgeActive : s.badgeWithdrawn]}>
                                            <Text style={[s.statusTxt, d.status === 'ACTIVE' ? { color: C.green } : { color: C.textGray }]}>
                                                {d.status === 'ACTIVE' ? 'نشطة' : 'مسحوبة'}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={s.amountRow}>
                                        <Text style={s.amountUnit}>أوقية</Text>
                                        <Text style={[s.amount, d.status === 'WITHDRAWN' && { color: C.textGray }]}>
                                            {Number(d.amount).toLocaleString('ar-MA')}
                                        </Text>
                                    </View>

                                    {d.notes ? <Text style={s.notesTxt}>📝 {d.notes}</Text> : null}

                                    <Text style={s.dateStr}>
                                        {d.status === 'WITHDRAWN' && d.withdrawnAt
                                            ? `مسحوبة في ${d.withdrawnAt.substring(0, 10)}`
                                            : `تاريخ الإيداع: ${d.createdAt?.substring(0, 10) ?? '—'}`}
                                    </Text>

                                    {d.status === 'ACTIVE' && (
                                        <TouchableOpacity style={s.withdrawBtn} onPress={() => handleWithdraw(d)}>
                                            <Icon name="arrow-up-circle-outline" size={16} color={C.red} />
                                            <Text style={s.withdrawTxt}>سحب هذه الوديعة</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ))}
                        </View>
                    ) : (

                        /* ── 2. VUE LISTE DES CLIENTS ── */
                        <View>
                            {groupedClients.length === 0 ? (
                                <View style={s.empty}>
                                    <Icon name="person-outline" size={52} color={C.textGray} />
                                    <Text style={s.emptyTxt}>لا يوجد أرقام مسجلة</Text>
                                    <Text style={s.emptyHint}>اضغط "وديعة جديدة" لتسجيل أول رقم هاتف عميل</Text>
                                </View>
                            ) : (
                                groupedClients.map(client => (
                                    <TouchableOpacity
                                        key={client.phone}
                                        style={s.clientRowCard}
                                        onPress={() => setSelectedClient(client)}
                                        activeOpacity={0.8}
                                    >
                                        <Icon name="chevron-back" size={18} color={C.textGray} />

                                        <View style={s.clientRowLeft}>
                                            <View style={s.clientRowBalBox}>
                                                <Text style={s.clientRowUnit}>أوقية نشطة</Text>
                                                <Text style={s.clientRowAmount}>{client.totalAmount.toLocaleString('ar-MA')}</Text>
                                            </View>
                                            <View style={s.badgeCount}>
                                                <Text style={s.badgeCountTxt}>{client.allDeposits.length} عمليات</Text>
                                            </View>
                                        </View>

                                        <View style={s.clientRowRight}>
                                            <Text style={s.clientRowPhone}>📱 {client.phone}</Text>
                                        </View>

                                        {/* ✅ Remplacement par l'icône "person" en couleur bleue */}
                                        <View style={s.clientAvatarBox}>
                                            <Icon name="person" size={18} color={C.blue} />
                                        </View>
                                    </TouchableOpacity>
                                ))
                            )}
                        </View>
                    )}
                    <View style={{ height: 40 }} />
                </ScrollView>
            )}

            {/* MODAL إضافة وديعة */}
            <Modal visible={addModal} transparent animationType="slide">
                <View style={s.modalOverlay}>
                    <View style={s.modalCard}>
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => setAddModal(false)}>
                                <Icon name="close" size={22} color={C.textGray} />
                            </TouchableOpacity>
                            <Text style={s.modalTitle}>وديعة جديدة</Text>
                            <View style={{ width: 22 }} />
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={s.formLabel}>رقم هاتف العميل</Text>
                            <TextInput style={s.input} value={form.clientPhone}
                                       onChangeText={v => setForm(p => ({ ...p, clientPhone: v }))}
                                       placeholder="32123456" placeholderTextColor={C.textGray}
                                       keyboardType="phone-pad" textAlign="right" maxLength={8} />

                            <Text style={s.formLabel}>المبلغ (أوقية)</Text>
                            <View style={s.amountInputBox}>
                                <Text style={s.amountInputUnit}>أوقية</Text>
                                <TextInput style={s.amountInputField} value={form.amount}
                                           onChangeText={v => setForm(p => ({ ...p, amount: v }))}
                                           placeholder="0" placeholderTextColor={C.textGray}
                                           keyboardType="numeric" textAlign="right" />
                            </View>

                            <Text style={s.formLabel}>نوع الوديعة</Text>
                            <View style={s.typeRow}>
                                <TouchableOpacity
                                    style={[s.typeBtn, form.type === 'CASH' && s.typeBtnSel]}
                                    onPress={() => setForm(p => ({ ...p, type: 'CASH', bankKey: '' }))}>
                                    <Icon name="cash" size={18} color={form.type === 'CASH' ? C.white : C.textGray} />
                                    <Text style={[s.typeBtnTxt, form.type === 'CASH' && { color: C.white }]}>نقداً</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[s.typeBtn, form.type === 'BANK' && s.typeBtnSel]}
                                    onPress={() => setForm(p => ({ ...p, type: 'BANK' }))}>
                                    <Icon name="card" size={18} color={form.type === 'BANK' ? C.white : C.textGray} />
                                    <Text style={[s.typeBtnTxt, form.type === 'BANK' && { color: C.white }]}>عبر البنك</Text>
                                </TouchableOpacity>
                            </View>

                            {form.type === 'BANK' && (
                                <>
                                    <Text style={s.formLabel}>اختر البنك</Text>
                                    <View style={s.banksGrid}>
                                        {BANKS.map(bank => {
                                            const sel = form.bankKey === bank.key;
                                            return (
                                                <TouchableOpacity key={bank.key}
                                                                  style={[s.bankChip, sel && s.bankChipSel]}
                                                                  onPress={() => setForm(p => ({ ...p, bankKey: bank.key }))}>
                                                    <Image source={LOGOS[bank.key]} style={s.bankLogo} resizeMode="contain" />
                                                    <Text style={[s.bankName, sel && { color: C.teal, fontWeight: '700' }]}>
                                                        {bank.name}
                                                    </Text>
                                                    {sel && <Icon name="checkmark-circle" size={14} color={C.teal} />}
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>

                                    <Text style={s.formLabel}>رقم الحساب (اختياري)</Text>
                                    <TextInput style={s.input} value={form.bankAccount}
                                               onChangeText={v => setForm(p => ({ ...p, bankAccount: v }))}
                                               placeholder="أدخل رقم الحساب..." placeholderTextColor={C.textGray}
                                               textAlign="right" />
                                </>
                            )}

                            <Text style={s.formLabel}>ملاحظة (اختيارية)</Text>
                            <TextInput style={[s.input, s.inputMulti]} value={form.notes}
                                       onChangeText={v => setForm(p => ({ ...p, notes: v }))}
                                       placeholder="أضف ملاحظة..." placeholderTextColor={C.textGray}
                                       textAlign="right" multiline />

                            <TouchableOpacity
                                style={[s.saveBtn, saving && { opacity: 0.7 }]}
                                onPress={handleAdd} disabled={saving}>
                                {saving
                                    ? <ActivityIndicator color={C.white} />
                                    : <><Icon name="save-outline" size={18} color={C.white} />
                                        <Text style={s.saveBtnTxt}>حفظ الوديعة</Text></>}
                            </TouchableOpacity>
                            <View style={{ height: 20 }} />
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.teal, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtnHeader: { padding: 4 },
    headerTitleContainer: { flex: 1 },
    headerTitle: { color: C.white, fontSize: 20, fontWeight: '800', textAlign: 'right' },
    headerSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 11, textAlign: 'right', marginTop: 4 },
    loader: { marginTop: 60 },

    statCard:    { flexDirection: 'row', backgroundColor: C.white, marginHorizontal: 16, marginTop: -16, borderRadius: 16, padding: 16, borderWidth: 0.7, borderColor: C.border, shadowColor: C.teal, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
    statItem:    { flex: 1, alignItems: 'center' },
    statVal:     { fontSize: 16, fontWeight: '900', color: C.teal },
    statLbl:     { fontSize: 10, color: C.textGray, textAlign: 'center', marginTop: 4 },
    statDivider: { width: 1, backgroundColor: C.border },

    toolsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 10, marginTop: 8 },
    addBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.teal, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
    addBtnTxt: { color: C.white, fontSize: 13, fontWeight: '700' },
    tabs:      { flex: 1, flexDirection: 'row', backgroundColor: C.white, borderRadius: 10, padding: 3, borderWidth: 0.7, borderColor: C.border },
    tabBtn:    { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 8 },
    tabBtnSel: { backgroundColor: C.teal },
    tabTxt:    { fontSize: 12, fontWeight: '700', color: C.textGray },
    tabTxtSel: { color: C.white },

    list:        { flex: 1, paddingHorizontal: 16 },
    listContent: { paddingTop: 4 },
    empty:       { alignItems: 'center', paddingTop: 60, gap: 12 },
    emptyTxt:    { fontSize: 16, color: C.textDark, fontWeight: '600' },
    emptyHint:   { fontSize: 12, color: C.textGray, textAlign: 'center' },

    // Client Row Design
    clientRowCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 0.7, borderColor: C.border },

    // ✅ Cercle d'avatar ajusté avec fond bleu très clair transparent
    clientAvatarBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.blueLight, justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
    clientRowRight: { flex: 1, alignItems: 'flex-end' },
    clientRowPhone: { fontSize: 16, fontWeight: '900', color: C.textDark },
    clientRowLeft: { alignItems: 'flex-start', marginRight: 8 },
    clientRowBalBox: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
    clientRowAmount: { fontSize: 16, fontWeight: '900', color: C.teal },
    clientRowUnit: { fontSize: 10, color: C.textGray },
    badgeCount: { backgroundColor: '#F0F3FA', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginTop: 4 },
    badgeCountTxt: { fontSize: 10, color: C.textDark, fontWeight: '700' },

    returnBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingVertical: 10, marginBottom: 8, gap: 4 },
    returnBtnTxt: { fontSize: 13, fontWeight: '700', color: C.teal },

    card:            { backgroundColor: C.white, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 0.7, borderColor: C.border },
    cardWithdrawn:   { opacity: 0.7, backgroundColor: '#FAFAFA' },
    cardHeader:      { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
    typeIcon:        { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    cardInfo:        { flex: 1, alignItems: 'flex-end' },
    clientName:      { fontSize: 14, fontWeight: '800', color: C.textDark },
    clientPhone:     { fontSize: 12, color: C.textGray, marginTop: 2 },
    statusBadge:     { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
    badgeActive:     { backgroundColor: '#E6FAF0', borderColor: '#BBF7D0' },
    badgeWithdrawn:  { backgroundColor: '#F5F5F5', borderColor: C.border },
    statusTxt:       { fontSize: 11, fontWeight: '700' },
    amountRow:       { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 6, marginBottom: 12 },
    amount:          { fontSize: 24, fontWeight: '900', color: C.teal },
    amountUnit:      { fontSize: 12, color: C.textGray },
    notesTxt:        { fontSize: 12, color: C.textDark, backgroundColor: '#F4F7FC', padding: 10, borderRadius: 8, textAlign: 'right', marginBottom: 10 },
    dateStr:         { fontSize: 11, color: C.textGray, textAlign: 'right', marginBottom: 10 },
    withdrawBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFF0F0', borderRadius: 10, paddingVertical: 10, borderWidth: 1, borderColor: '#FFD5D8' },
    withdrawTxt:     { fontSize: 13, color: C.red, fontWeight: '700' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalCard:    { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '90%' },
    modalHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle:   { fontSize: 18, fontWeight: '800', color: C.textDark },
    formLabel:    { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 8, marginTop: 16 },
    input:        { backgroundColor: '#F8F9FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: C.textDark, textAlign: 'right' },
    inputMulti:   { minHeight: 70, textAlignVertical: 'top' },
    amountInputBox:   { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.teal, borderRadius: 14, paddingHorizontal: 14 },
    amountInputUnit:  { fontSize: 14, color: C.teal, fontWeight: '600' },
    amountInputField: { flex: 1, fontSize: 24, fontWeight: '800', color: C.teal, paddingVertical: 12, textAlign: 'right' },
    typeRow:    { flexDirection: 'row', gap: 10 },
    typeBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 2, borderColor: C.border, paddingVertical: 12, backgroundColor: C.white },
    typeBtnSel: { backgroundColor: C.teal, borderColor: C.teal },
    typeBtnTxt: { fontSize: 14, fontWeight: '700', color: C.textGray },
    banksGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
    bankChip:   { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, padding: 10 },
    bankChipSel:{ borderColor: C.teal, backgroundColor: C.tealLight },
    bankLogo:   { width: 36, height: 22 },
    bankName:   { flex: 1, fontSize: 12, color: C.textDark, textAlign: 'right' },
    saveBtn:    { backgroundColor: C.teal, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 20, shadowColor: C.teal, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
    saveBtnTxt: { color: C.white, fontSize: 16, fontWeight: '700' },
});