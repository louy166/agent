// src/screens/WithdrawScreen.tsx — logos complets + vraie commission
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Image, Alert, ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    red: '#E8384F', redLight: '#FFEEF0', white: '#FFFFFF',
    bg: '#F5F6FA', textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', green: '#18C96A',
};

// ✅ Tous les logos
const LOGOS: Record<string, ReturnType<typeof require>> = {
    bankily: require('../assets/logos/bankily.png'),
    sedad:   require('../assets/logos/sedad.png'),
    moov:    require('../assets/logos/moov.png'),
    masrvi:  require('../assets/logos/masrvi.png'),
    bimbank: require('../assets/logos/bimbank.png'),
    amanty:  require('../assets/logos/amanty.png'),
    click:   require('../assets/logos/click.png'),
};

const getLogo = (name: string) => {
    const n = (name ?? '').toLowerCase();
    if (n.includes('بنكيلي') || n.includes('bankily')) { return LOGOS.bankily; }
    if (n.includes('مصرفي')  || n.includes('masrvi'))  { return LOGOS.masrvi;  }
    if (n.includes('سداد')   || n.includes('sedad'))   { return LOGOS.sedad;   }
    if (n.includes('موف')    || n.includes('moov'))    { return LOGOS.moov;    }
    if (n.includes('بيم')    || n.includes('bimbank')) { return LOGOS.bimbank; }
    if (n.includes('أمانتي') || n.includes('amanty'))  { return LOGOS.amanty;  }
    if (n.includes('كليك')   || n.includes('click'))   { return LOGOS.click;   }
    return LOGOS.bankily;
};

interface AgencyItem { id: number; name: string; balance: number; }
interface Props { navigation: { goBack: () => void; navigate: (s: string) => void }; }

export default function WithdrawScreen({ navigation }: Props) {
    const { user } = useAuth();
    const [step, setStep]               = useState<1 | 2 | 3>(1);
    const [agencies, setAgencies]       = useState<AgencyItem[]>([]);
    const [selectedAgency, setAgency]   = useState<AgencyItem | null>(null);
    const [amount, setAmount]           = useState('');
    const [clientPhone, setClientPhone] = useState('');
    const [clientName, setClientName]   = useState('');
    const [note, setNote]               = useState('');
    const [loading, setLoading]         = useState(false);
    const [txRef, setTxRef]             = useState('');
    // ✅ Vraie commission
    const [realFee, setRealFee]           = useState<number>(0);   // frais total
    const [agentCommission, setAgentComm] = useState<number>(0);   // part de l'agent
    const [agentRate, setAgentRate]       = useState<number>(50);  // taux %
    const [loadingFee, setLoadingFee]     = useState(false);

    const numAmount  = parseFloat(amount) || 0;
    const totalDeduct = numAmount + realFee;

    // ── Charger les agences ───────────────────────────────────
    useEffect(() => {
        const token = getGlobalToken();
        if (!token) { return; }
        fetch('http://190.92.172.93:9999/api/agencies', {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(r => r.ok ? r.json() : [])
            .then(data => { if (Array.isArray(data)) { setAgencies(data); } })
            .catch(() => {});
    }, []);

    // ── Calculer la vraie commission ──────────────────────────
    useEffect(() => {
        if (numAmount <= 0 || !selectedAgency) { setRealFee(0); setAgentComm(0); return; }
        const token = getGlobalToken();
        if (!token) { return; }
        setLoadingFee(true);
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(
                    `http://190.92.172.93:9999/api/commissions/calculate?type=WITHDRAWAL&amount=${numAmount}&agencyId=${selectedAgency.id}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok) {
                    const data = await res.json();
                    setRealFee(Number(data.fee ?? 0));
                    setAgentComm(Number(data.agentCommission ?? 0));
                    setAgentRate(Number(data.rate ?? 50));
                }
            } catch { /* garder 0 */ }
            finally { setLoadingFee(false); }
        }, 500);
        return () => clearTimeout(timer);
    }, [numAmount, selectedAgency]);

    const validateStep1 = (): boolean => {
        if (!selectedAgency) { Alert.alert('تنبيه', 'اختر الوكالة');         return false; }
        if (numAmount <= 0)  { Alert.alert('تنبيه', 'أدخل المبلغ');          return false; }
        if (!clientPhone)    { Alert.alert('تنبيه', 'أدخل رقم هاتف العميل'); return false; }
        if (!clientName)     { Alert.alert('تنبيه', 'أدخل اسم العميل');      return false; }
        return true;
    };

    const handleConfirm = async (): Promise<void> => {
        setLoading(true);
        const token = getGlobalToken();
        if (!token) { Alert.alert('خطأ', 'لا يوجد token'); setLoading(false); return; }

        const body = {
            clientName: clientName || '—',
            amount: numAmount,
            type: 'WITHDRAWAL',
            agencyId: selectedAgency?.id ?? null,
            notes: note || null,
        };

        try {
            const res = await fetch('http://190.92.172.93:9999/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            const responseText = await res.text();
            if (res.ok) {
                const data = JSON.parse(responseText);
                setTxRef(data.reference);
                setStep(3);
            } else {
                Alert.alert(`خطأ ${res.status}`, responseText.substring(0, 200));
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'خطأ شبكة';
            Alert.alert('خطأ في الاتصال', msg);
        } finally {
            setLoading(false);
        }
    };

    const now     = new Date();
    const dateStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')} · ${now.getDate()}/${now.getMonth()+1}/${now.getFullYear()}`;

    // ══ STEP 1 ════════════════════════════════════════════════
    if (step === 1) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.red} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} /><Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}><Text style={s.headerTitle}>سحب جديد</Text><Text style={s.headerSub}>اختر الوكالة وأدخل المبلغ</Text></View>
                <View style={s.spacer} />
            </View>
            <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
                <Text style={s.label}>المبلغ المراد سحبه</Text>
                <View style={s.amountBox}>
                    <Text style={s.amountUnit}>أوقية</Text>
                    <TextInput style={s.amountInput} value={amount} onChangeText={setAmount}
                               placeholder="0" placeholderTextColor={C.textGray} keyboardType="numeric" textAlign="right" />
                </View>

                <Text style={s.label}>الوكالة</Text>
                <View style={s.agenciesGrid}>
                    {agencies.map(ag => {
                        const sel = selectedAgency?.id === ag.id;
                        return (
                            <TouchableOpacity key={ag.id}
                                              style={[s.agencyChip, sel && s.agencyChipSel]}
                                              onPress={() => setAgency(ag)}>
                                <Image source={getLogo(ag.name)} style={s.agencyLogo} resizeMode="contain" />
                                <Text style={[s.agencyName, sel && s.agencyNameSel]}>{ag.name}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text style={s.label}>رقم هاتف العميل</Text>
                <TextInput style={s.input} value={clientPhone} onChangeText={setClientPhone}
                           placeholder="44 22 66 11" placeholderTextColor={C.textGray} keyboardType="phone-pad" textAlign="right" />

                <Text style={s.label}>اسم العميل</Text>
                <TextInput style={s.input} value={clientName} onChangeText={setClientName}
                           placeholder="فاطمة منت أحمد" placeholderTextColor={C.textGray} textAlign="right" />

                <Text style={s.label}>ملاحظة (اختيارية)</Text>
                <TextInput style={[s.input, s.inputMulti]} value={note} onChangeText={setNote}
                           placeholder="أضف ملاحظة..." placeholderTextColor={C.textGray} textAlign="right" multiline />

                {/* ✅ Commission réelle */}
                {numAmount > 0 && (
                    <View style={s.summaryBox}>
                        <View style={s.sRow}>
                            <Text style={s.sVal}>{numAmount.toLocaleString('ar-MA')} أوقية</Text>
                            <Text style={s.sLbl}>المبلغ</Text>
                        </View>
                        <View style={s.sDivider} />
                        <View style={s.sRow}>
                            {loadingFee
                                ? <ActivityIndicator size="small" color={C.red} />
                                : <Text style={s.sVal}>{realFee.toLocaleString('ar-MA')} أوقية</Text>}
                            <Text style={s.sLbl}>فراش السحب</Text>
                        </View>
                        <View style={s.sDivider} />
                        <View style={s.sRow}>
                            {loadingFee
                                ? <ActivityIndicator size="small" color={C.green} />
                                : <Text style={[s.sVal, { color: C.green }]}>+{agentCommission.toLocaleString('ar-MA')} أوقية ({agentRate}%)</Text>}
                            <Text style={s.sLbl}>نصيبك</Text>
                        </View>
                        <View style={s.sDivider} />
                        <View style={s.sRow}>
                            <Text style={[s.sVal, s.sValRed]}>- {totalDeduct.toLocaleString('ar-MA')} أوقية</Text>
                            <Text style={s.sLbl}>إجمالي المخصوم</Text>
                        </View>
                    </View>
                )}

                <TouchableOpacity style={s.btnRed}
                                  onPress={() => { if (validateStep1()) { setStep(2); } }}>
                    <Text style={s.btnTxt}>تأكيد السحب</Text>
                </TouchableOpacity>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );

    // ══ STEP 2 ════════════════════════════════════════════════
    if (step === 2) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.red} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => setStep(1)} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} /><Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}><Text style={s.headerTitle}>تأكيد السحب</Text><Text style={s.headerSub}>راجع التفاصيل قبل التأكيد</Text></View>
                <View style={s.spacer} />
            </View>
            <ScrollView style={s.body} contentContainerStyle={s.scroll}>
                <View style={s.confirmCard}>
                    {[
                        { l: 'الوكالة',        v: selectedAgency?.name ?? '',                             big: false },
                        { l: 'المبلغ',         v: `- ${numAmount.toLocaleString('ar-MA')} أوقية`,         big: true  },
                        { l: 'فراش السحب',     v: `${realFee.toLocaleString('ar-MA')} أوقية`,             big: false },
                        { l: 'نصيبك',          v: `+${agentCommission.toLocaleString('ar-MA')} أوقية (${agentRate}%)`, big: false },
                        { l: 'اسم العميل',     v: clientName,                                             big: false },
                        { l: 'رقم الهاتف',     v: clientPhone,                                            big: false },
                        { l: 'إجمالي المخصوم', v: `- ${totalDeduct.toLocaleString('ar-MA')} أوقية`,       big: true  },
                    ].map((r, i) => (
                        <View key={i} style={[s.cRow, i > 0 && s.cDiv]}>
                            <Text style={[s.cVal, r.big && s.cValBig]}>{r.v}</Text>
                            <Text style={s.cLbl}>{r.l}</Text>
                        </View>
                    ))}
                </View>

                {/* Commission highlight */}
                <View style={s.commissionBanner}>
                    <Icon name="cash" size={20} color={C.green} />
                    <Text style={s.commissionBannerTxt}>
                        ستحصل على <Text style={{ fontWeight: '800', color: C.green }}>{agentCommission.toLocaleString('ar-MA')} أوقية</Text> ({agentRate}% من الفراش)
                    </Text>
                </View>

                <TouchableOpacity style={[s.btnRed, loading && s.btnOff]} onPress={handleConfirm} disabled={loading}>
                    {loading ? <ActivityIndicator color={C.white} /> : <Text style={s.btnTxt}>✓ تأكيد وإتمام السحب</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setStep(1)}>
                    <Text style={s.cancelTxt}>← تعديل البيانات</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );

    // ══ STEP 3 — Succès ═══════════════════════════════════════
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.red} />
            <View style={[s.header, s.headerSuccess]}>
                <View style={s.successIcon}><Icon name="checkmark" size={36} color={C.white} /></View>
                <Text style={s.successTitle}>تم السحب بنجاح!</Text>
                <Text style={s.successSub}>تمت العملية وتم خصم المبلغ</Text>
            </View>
            <ScrollView style={s.body} contentContainerStyle={s.scroll}>
                {/* Commission gagnée */}
                <View style={s.commissionCard}>
                    <Icon name="trending-up" size={28} color={C.green} />
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={s.commissionCardLbl}>نصيبك من فراش هذا السحب</Text>
                        <Text style={s.commissionCardVal}>+{agentCommission.toLocaleString('ar-MA')} أوقية</Text>
                        <Text style={{ fontSize: 11, color: C.textGray }}>{agentRate}% من {realFee.toLocaleString('ar-MA')} أوقية فراش</Text>
                    </View>
                </View>

                <View style={s.txCard}>
                    <View style={s.txTop}>
                        {selectedAgency && <Image source={getLogo(selectedAgency.name)} style={s.txLogo} resizeMode="contain" />}
                        <View>
                            <Text style={s.txTitle}>سحب · {selectedAgency?.name}</Text>
                            <Text style={[s.txAmount, { color: C.red }]}>- {numAmount.toLocaleString('ar-MA')} أوقية</Text>
                        </View>
                    </View>
                    <View style={s.badge}><View style={s.badgeDot} /><Text style={s.badgeTxt}>مكتملة</Text></View>
                </View>

                <Text style={s.label}>تفاصيل العملية</Text>
                <View style={s.detailCard}>
                    {[
                        { l: 'الوكالة',        v: selectedAgency?.name ?? ''                                   },
                        { l: 'العميل',         v: clientName                                                   },
                        { l: 'رقم الهاتف',     v: clientPhone                                                  },
                        { l: 'الوقت',          v: dateStr                                                      },
                        { l: 'فراش السحب',     v: `${realFee.toLocaleString('ar-MA')} أوقية`                   },
                        { l: 'نصيبك',          v: `+${agentCommission.toLocaleString('ar-MA')} أوقية`, hi: true },
                        { l: 'رقم المرجع',     v: txRef                                                        },
                    ].map((r, i) => (
                        <View key={i} style={[s.detailRow, i > 0 && s.detailDiv]}>
                            <Text style={[s.detailVal, (r.hi ?? false) && { color: C.green, fontWeight: '800' }]}>{r.v}</Text>
                            <Text style={s.detailLbl}>{r.l}</Text>
                        </View>
                    ))}
                </View>

                <View style={s.bottomBtns}>
                    <TouchableOpacity style={[s.btnRed, s.flex1]}
                                      onPress={() => { setStep(1); setAmount(''); setClientPhone(''); setClientName(''); setNote(''); setAgency(null); setRealFee(0); setAgentComm(0); }}>
                        <Text style={s.btnTxt}>سحب جديد</Text>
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
    root: { flex: 1, backgroundColor: C.bg },
    body: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },
    header: { backgroundColor: C.red, paddingTop: 52, paddingBottom: 24, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    headerSuccess: { alignItems: 'center', flexDirection: 'column', paddingBottom: 32 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 70 },
    backTxt: { color: C.white, fontSize: 14 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle: { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 3 },
    spacer: { width: 70 },
    spacerBottom: { height: 40 },
    flex1: { flex: 1 },
    label: { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 10, marginTop: 18 },
    amountBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.red, borderRadius: 14, paddingHorizontal: 16 },
    amountInput: { flex: 1, fontSize: 32, fontWeight: '800', color: C.red, paddingVertical: 14, textAlign: 'right' },
    amountUnit: { fontSize: 16, color: C.red, fontWeight: '600' },
    agenciesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    agencyChip: { width: '47%', borderRadius: 14, borderWidth: 2, borderColor: C.border, backgroundColor: C.white, padding: 12, alignItems: 'center', gap: 6 },
    agencyChipSel: { borderColor: C.red, backgroundColor: '#FFF5F5' },
    agencyLogo: { width: 60, height: 36 },
    agencyName: { fontSize: 12, fontWeight: '600', color: C.textGray },
    agencyNameSel: { color: C.red },
    input: { backgroundColor: '#F8F9FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: C.textDark, textAlign: 'right' },
    inputMulti: { minHeight: 80, textAlignVertical: 'top' },
    summaryBox: { backgroundColor: '#FFF8F5', borderRadius: 14, padding: 16, marginTop: 16, borderWidth: 1, borderColor: '#FFD5D8' },
    sRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    sDivider: { height: 1, backgroundColor: '#FFD5D8' },
    sLbl: { fontSize: 13, color: C.textGray },
    sVal: { fontSize: 15, fontWeight: '600', color: C.textDark },
    sValRed: { color: C.red, fontWeight: '800' },
    confirmCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 16 },
    cRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
    cDiv: { borderTopWidth: 1, borderTopColor: C.border },
    cLbl: { fontSize: 12, color: C.textGray },
    cVal: { fontSize: 15, fontWeight: '600', color: C.textDark },
    cValBig: { color: C.red, fontWeight: '800', fontSize: 20 },
    commissionBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#E8FFF3', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#BBF7D0' },
    commissionBannerTxt: { flex: 1, fontSize: 13, color: C.textDark, textAlign: 'right' },
    commissionCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#E8FFF3', borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#BBF7D0' },
    commissionCardLbl: { fontSize: 12, color: C.textGray },
    commissionCardVal: { fontSize: 22, fontWeight: '800', color: C.green },
    txCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 4 },
    txTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    txLogo: { width: 52, height: 34 },
    txTitle: { fontSize: 14, fontWeight: '600', color: C.textGray },
    txAmount: { fontSize: 22, fontWeight: '800' },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E8FFF3', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
    badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
    badgeTxt: { fontSize: 12, color: C.green, fontWeight: '600' },
    detailCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 12 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
    detailDiv: { borderTopWidth: 1, borderTopColor: C.border },
    detailLbl: { fontSize: 12, color: C.textGray },
    detailVal: { fontSize: 14, fontWeight: '600', color: C.textDark },
    btnRed: { backgroundColor: C.red, borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: C.red, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginBottom: 12 },
    btnOff: { opacity: 0.7 },
    btnTxt: { color: C.white, fontSize: 16, fontWeight: '700' },
    bottomBtns: { flexDirection: 'row', gap: 12 },
    btnWhite: { backgroundColor: C.white, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: C.border },
    btnWhiteTxt: { color: C.textDark, fontSize: 15, fontWeight: '700' },
    cancelBtn: { alignItems: 'center', paddingVertical: 12 },
    cancelTxt: { color: C.textGray, fontSize: 14 },
    successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
    successTitle: { color: C.white, fontSize: 24, fontWeight: '800', marginBottom: 6 },
    successSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
});