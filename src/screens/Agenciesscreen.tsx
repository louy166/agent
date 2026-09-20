// src/screens/AgenciesScreen.tsx — avec ajout/suppression d'agences (Nettoyé)
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, Image, ActivityIndicator,
    Modal, Alert, TextInput,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';

// ── CONFIGURATION BACKEND ────────────────────────────────────
// Modifiez cette URL lors du passage en production ou en local
const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    purple: '#7B3FD4', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    green: '#00A362', red: '#E03030', greenBg: '#E6FAF0', redBg: '#FFF0F0',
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

const getLogo = (icon: string) => LOGOS[icon] ?? null;
const getBg   = (icon: string): string => ({
    bankily:'#EEF0FF', masrvi:'#E6FBF7', sedad:'#FDF6E3',
    moov:'#FFF0E8', bimbank:'#FFE8EE', amanty:'#FFF1EC', click:'#E8F8FC',
}[icon] ?? '#F0F0FF');

const STATUS_COLORS = ['#00C97A','#17C2C2','#FF9800','#F05151','#3A63F5','#9B59B6','#E91E63'];

const AVAILABLE_BANKS = [
    { name: 'بنكيلي',   icon: 'bankily' },
    { name: 'مصرفي',    icon: 'masrvi'  },
    { name: 'السداد',   icon: 'sedad'   },
    { name: 'موف موني', icon: 'moov'    },
    { name: 'بيم بنك',  icon: 'bimbank' },
    { name: 'أمانتي',   icon: 'amanty'  },
    { name: 'كليك',     icon: 'click'   },
];

interface Agency {
    id: number; name: string; icon: string; color: string;
    balance: number;
}
interface Props { navigation: { navigate: (s: string, p?: object) => void }; }

export default function AgenciesScreen({ navigation }: Props) {
    const [agencies, setAgencies]     = useState<Agency[]>([]);
    const [loading, setLoading]       = useState(true);
    const [addModal, setAddModal]     = useState(false);
    const [saving, setSaving]         = useState(false);
    const [selectedBank, setSelBank]  = useState<{ name: string; icon: string } | null>(null);
    const [initialBalance, setInitBal]= useState('');

    const load = useCallback(async () => {
        setLoading(true);
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        try {
            // Utilisation de la constante centralisée API
            const res = await fetch(`${API}/agencies`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setAgencies((data as any[]).map(a => ({
                    id:               a.id,
                    name:             a.name,
                    icon:             a.icon ?? '',
                    color:            a.color ?? '#EEF0FF',
                    balance:          Number(a.balance ?? 0),
                })));
            }
        } catch (e) { console.warn('[Agencies]', e); }
        finally { setLoading(false); }
    }, []);

    useFocusEffect(useCallback(() => {
        load().catch(console.warn);
    }, [load]));

    const handleAdd = async () => {
        if (!selectedBank) { Alert.alert('تنبيه', 'اختر البنك'); return; }
        if (agencies.some(a => a.icon === selectedBank.icon)) {
            Alert.alert('تنبيه', `${selectedBank.name} مضافة بالفعل`);
            return;
        }
        setSaving(true);
        const token = getGlobalToken();
        try {
            // Utilisation de la constante centralisée API
            const res = await fetch(`${API}/agencies`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    name:    selectedBank.name,
                    icon:    selectedBank.icon,
                    balance: parseFloat(initialBalance) || 0,
                }),
            });
            if (res.ok) {
                Alert.alert('✅', `تمت إضافة وكالة ${selectedBank.name}`);
                setAddModal(false);
                setSelBank(null);
                setInitBal('');
                await load();
            } else {
                const err = await res.text();
                Alert.alert('خطأ', err);
            }
        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
        finally { setSaving(false); }
    };

    const handleDelete = (agency: Agency) => {
        Alert.alert(
            `حذف وكالة ${agency.name}`,
            'هل أنت متأكد؟ سيتم حذف الوكالة وجميع بياناتها.',
            [
                { text: 'إلغاء', style: 'cancel' },
                {
                    text: 'حذف', style: 'destructive',
                    onPress: async () => {
                        const token = getGlobalToken();
                        try {
                            // Utilisation de la constante centralisée API
                            const res = await fetch(
                                `${API}/agencies/${agency.id}`,
                                { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
                            );
                            if (res.ok) {
                                Alert.alert('✅', `تم حذف وكالة ${agency.name}`);
                                await load();
                            } else {
                                Alert.alert('خطأ', 'فشل في الحذف');
                            }
                        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
                    },
                },
            ]
        );
    };

    const totalBalance = agencies.reduce((s, a) => s + a.balance, 0);

    const availableBanks = AVAILABLE_BANKS.filter(
        b => !agencies.some(a => a.icon === b.icon)
    );

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.purple} />
            <View style={s.header}>
                <TouchableOpacity style={s.addBtn} onPress={() => setAddModal(true)}>
                    <Icon name="add" size={20} color={C.white} />
                    <Text style={s.addBtnTxt}>إضافة</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>وكالاتي</Text>
                    <Text style={s.headerSub}>{agencies.length} وكالات مرتبطة</Text>
                </View>
                <View style={{ width: 70 }} />
            </View>

            <ScrollView style={s.body} showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

                {/* BALANCE CARD */}
                <View style={s.balCard}>
                    <View style={s.balTop}>
                        <Text style={s.balLbl}>إجمالي الرصيد</Text>
                        <Icon name="wallet-outline" size={16} color="rgba(255,255,255,0.7)" />
                    </View>
                    <Text style={s.balAmount}>{totalBalance.toLocaleString('ar-MA')}
                        <Text style={s.balUnit}> أوقية</Text>
                    </Text>
                    <View style={s.balDiv} />
                    <View style={s.balStats}>
                        <View style={s.balStat}>
                            <Text style={s.bsVal}>{agencies.length}</Text>
                            <Text style={s.bsLbl}>وكالات نشطة</Text>
                        </View>
                    </View>
                </View>

                {loading ? (
                    <ActivityIndicator color={C.purple} size="large" style={s.loader} />
                ) : agencies.length === 0 ? (
                    <View style={s.empty}>
                        <Icon name="business-outline" size={52} color={C.textGray} />
                        <Text style={s.emptyTxt}>لا توجد وكالات بعد</Text>
                        <TouchableOpacity style={s.emptyAddBtn} onPress={() => setAddModal(true)}>
                            <Icon name="add-circle" size={18} color={C.purple} />
                            <Text style={s.emptyAddTxt}>أضف أول وكالة</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    agencies.map((agency, idx) => {
                        const logo   = getLogo(agency.icon);
                        const logoBg = getBg(agency.icon);
                        const status = STATUS_COLORS[idx % STATUS_COLORS.length];
                        return (
                            <View key={agency.id} style={s.agCard}>
                                {/* Header */}
                                <View style={s.agHeader}>
                                    <View style={s.agInfo}>
                                        <Text style={s.agBalance}>
                                            {agency.balance.toLocaleString('ar-MA')}
                                            <Text style={s.agBalUnit}> أوقية</Text>
                                        </Text>
                                        <View style={s.agNameRow}>
                                            <View style={[s.statusDot, { backgroundColor: status }]} />
                                            <Text style={s.agName}>{agency.name}</Text>
                                        </View>
                                    </View>
                                    <View style={[s.agLogoBox, { backgroundColor: logoBg }]}>
                                        {logo
                                            ? <Image source={logo} style={s.agLogo} resizeMode="contain" />
                                            : <Icon name="business" size={28} color={C.purple} />}
                                    </View>
                                </View>

                                {/* Actions */}
                                <View style={s.actionRow}>
                                    <TouchableOpacity
                                        style={[s.actionBtn, s.actionDel]}
                                        onPress={() => handleDelete(agency)}
                                    >
                                        <Icon name="trash-outline" size={15} color={C.red} />
                                        <Text style={[s.actionTxt, { color: C.red }]}>حذف</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[s.actionBtn, s.actionRed]}
                                        onPress={() => navigation.navigate('Withdraw', { agencyId: agency.id, agencyName: agency.name })}
                                    >
                                        <Icon name="arrow-up-circle-outline" size={15} color={C.red} />
                                        <Text style={[s.actionTxt, { color: C.red }]}>سحب</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[s.actionBtn, s.actionGreen]}
                                        onPress={() => navigation.navigate('Deposit', { agencyId: agency.id, agencyName: agency.name })}
                                    >
                                        <Icon name="arrow-down-circle-outline" size={15} color={C.green} />
                                        <Text style={[s.actionTxt, { color: C.green }]}>إيداع</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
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
                    { icon: 'business',          label: 'الوكالات',  active: true,  sc: ''               },
                    { icon: 'receipt-outline',   label: 'المعاملات', active: false, sc: 'Transactions'   },
                    { icon: 'wallet-outline',    label: 'العمولات',  active: false, sc: 'commission'   },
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

            {/* MODAL AJOUTER */}
            <Modal visible={addModal} transparent animationType="slide">
                <View style={s.modalOverlay}>
                    <View style={s.modalCard}>
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => { setAddModal(false); setSelBank(null); setInitBal(''); }}>
                                <Icon name="close" size={22} color={C.textGray} />
                            </TouchableOpacity>
                            <Text style={s.modalTitle}>إضافة وكالة جديدة</Text>
                            <View style={{ width: 22 }} />
                        </View>

                        {availableBanks.length === 0 ? (
                            <View style={s.allAdded}>
                                <Icon name="checkmark-circle" size={48} color={C.green} />
                                <Text style={s.allAddedTxt}>جميع البنوك مضافة بالفعل!</Text>
                            </View>
                        ) : (
                            <>
                                <Text style={s.modalLabel}>اختر البنك</Text>
                                <View style={s.bankGrid}>
                                    {availableBanks.map(bank => {
                                        const sel  = selectedBank?.icon === bank.icon;
                                        const logo = getLogo(bank.icon);
                                        const bg   = getBg(bank.icon);
                                        return (
                                            <TouchableOpacity
                                                key={bank.icon}
                                                style={[s.bankChip, sel && s.bankChipSel]}
                                                onPress={() => setSelBank(bank)}
                                            >
                                                <View style={[s.bankLogoBox, { backgroundColor: bg }]}>
                                                    {logo
                                                        ? <Image source={logo} style={s.bankLogo} resizeMode="contain" />
                                                        : <Icon name="business" size={20} color={C.purple} />}
                                                </View>
                                                <Text style={[s.bankName, sel && { color: C.purple, fontWeight: '700' }]}>
                                                    {bank.name}
                                                </Text>
                                                {sel && <Icon name="checkmark-circle" size={16} color={C.purple} />}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                <Text style={s.modalLabel}>الرصيد الابتدائي (اختياري)</Text>
                                <View style={s.balInputWrap}>
                                    <Text style={s.balInputUnit}>أوقية</Text>
                                    <TextInput
                                        style={s.balInput}
                                        value={initialBalance}
                                        onChangeText={setInitBal}
                                        placeholder="0"
                                        placeholderTextColor={C.textGray}
                                        keyboardType="numeric"
                                        textAlign="right"
                                    />
                                </View>

                                <TouchableOpacity
                                    style={[s.addConfirmBtn, (!selectedBank || saving) && s.addConfirmBtnOff]}
                                    onPress={handleAdd}
                                    disabled={!selectedBank || saving}
                                >
                                    {saving
                                        ? <ActivityIndicator color={C.white} />
                                        : <>
                                            <Icon name="add-circle" size={18} color={C.white} />
                                            <Text style={s.addConfirmTxt}>
                                                {selectedBank ? `إضافة ${selectedBank.name}` : 'اختر البنك أولاً'}
                                            </Text>
                                        </>
                                    }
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
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.purple, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle:  { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub:    { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 3 },
    addBtn:    { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, width: 70 },
    addBtnTxt: { color: C.white, fontSize: 13, fontWeight: '700' },
    body:   { flex: 1 },
    scroll: { padding: 16, paddingBottom: 100 },
    loader: { marginTop: 60 },
    balCard:   { backgroundColor: C.purple, borderRadius: 20, padding: 20, marginBottom: 20, shadowColor: C.purple, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 10 },
    balTop:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    balLbl:    { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
    balAmount: { color: C.white, fontSize: 28, fontWeight: '800', textAlign: 'right' },
    balUnit:   { fontSize: 14 },
    balDiv:    { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 14 },
    balStats:  { flexDirection: 'row', justifyContent: 'center' },
    balStat:   { alignItems: 'center', flex: 1 },
    bsVal:     { color: C.white, fontSize: 16, fontWeight: '700' },
    bsLbl:     { color: 'rgba(255,255,255,0.65)', fontSize: 11, marginTop: 4 },
    empty:      { alignItems: 'center', paddingTop: 50, gap: 14 },
    emptyTxt:   { fontSize: 15, color: C.textDark, fontWeight: '600' },
    emptyAddBtn:{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0E8FF', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
    emptyAddTxt:{ color: C.purple, fontSize: 14, fontWeight: '700' },
    agCard:    { backgroundColor: C.white, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 0.7, borderColor: C.border, elevation: 2 },
    agHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
    agLogoBox: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', padding: 8 },
    agLogo:    { width: '100%', height: '100%' },
    agInfo:    { flex: 1, alignItems: 'flex-end' },
    agNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    agName:    { fontSize: 16, fontWeight: '800', color: C.textDark },
    agBalance: { fontSize: 22, fontWeight: '800', color: C.textDark },
    agBalUnit: { fontSize: 13, color: C.textGray },
    actionRow:  { flexDirection: 'row', gap: 8, borderTopWidth: 0.7, borderTopColor: C.border, paddingTop: 14 },
    actionBtn:  { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 },
    actionGreen:{ backgroundColor: '#E6FAF0' },
    actionRed:  { backgroundColor: '#FFF0F0' },
    actionDel:  { backgroundColor: '#FFF0F0', flex: 0.7 },
    actionTxt:  { fontSize: 12, fontWeight: '700' },
    bottomSpacer: { height: 20 },
    bottomNav:    { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 0.7, borderTopColor: C.border, paddingBottom: 24, paddingTop: 10, elevation: 12 },
    navTab:       { flex: 1, alignItems: 'center', position: 'relative' },
    navIndicator: { width: 20, height: 2.5, borderRadius: 2, backgroundColor: C.purple, position: 'absolute', top: -10 },
    navLabel:     { fontSize: 9, color: C.textGray, marginTop: 2 },
    navActive:    { color: C.purple, fontWeight: '700' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalCard:    { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, maxHeight: '85%' },
    modalHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle:   { fontSize: 18, fontWeight: '800', color: C.textDark },
    modalLabel:   { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 12 },
    bankGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
    bankChip:    { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, padding: 12 },
    bankChipSel: { borderColor: C.purple, backgroundColor: '#F5EFFF' },
    bankLogoBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', padding: 4 },
    bankLogo:    { width: '100%', height: '100%' },
    bankName:    { flex: 1, fontSize: 13, color: C.textDark, textAlign: 'right' },
    balInputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingHorizontal: 14, marginBottom: 20 },
    balInputUnit: { fontSize: 14, color: C.textGray, fontWeight: '600' },
    balInput:     { flex: 1, fontSize: 18, color: C.textDark, paddingVertical: 12, textAlign: 'right', fontWeight: '700' },
    addConfirmBtn:    { backgroundColor: C.purple, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, shadowColor: C.purple, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
    addConfirmBtnOff: { opacity: 0.5 },
    addConfirmTxt:    { color: C.white, fontSize: 16, fontWeight: '700' },
    allAdded:    { alignItems: 'center', paddingVertical: 30, gap: 12 },
    allAddedTxt: { fontSize: 16, color: C.green, fontWeight: '700' },
});