// ============================================================
// src/screens/Deposit2Screen.tsx
// ✅ Équivalent à DepositScreen mais avec saisie manuelle de commission
// ============================================================
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Alert, ActivityIndicator, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';

// ── CONFIGURATION BACKEND ────────────────────────────────────
// Modifiez cette URL lors du passage en production ou en local
const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    green: '#18C96A', white: '#FFFFFF', bg: '#F4F5FA',
    textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', orange: '#FFA826', red: '#F05151',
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
const getLogo = (icon: string) => LOGO_MAP[icon?.toLowerCase()] ?? null;

interface Agency { id: number; name: string; icon: string; }
interface Props {
    navigation: { goBack: () => void };
    route?: { params?: { agencyId?: number; agencyName?: string } };
}

export default function Deposit2Screen({ navigation, route }: Props) {
    const { getToken }                      = useAuth();
    const [step, setStep]                   = useState<1 | 2 | 3>(1);
    const [agencies, setAgencies]           = useState<Agency[]>([]);
    const [selectedAgency, setAgency]       = useState<Agency | null>(null);
    const [amount, setAmount]               = useState('');
    const [commission, setCommission]       = useState('');
    const [clientName, setClientName]       = useState('');
    const [clientPhone, setClientPhone]     = useState('');
    const [note, setNote]                   = useState('');
    const [loading, setLoading]             = useState(false);
    const [txRef, setTxRef]                 = useState('');

    const numAmount = parseFloat(amount) || 0;
    const numComm   = parseFloat(commission) || 0;

    useEffect(() => {
        if (route?.params?.agencyId) {
            setAgency({ id: route.params.agencyId, name: route.params.agencyName ?? '', icon: '' });
        }
        const token = getToken();
        fetch(`${API}/agencies`, { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.json()).then(setAgencies).catch(() => {});
    }, []);

    const validate = (): boolean => {
        if (numAmount <= 0)     { Alert.alert('تنبيه', 'أدخل مبلغاً صحيحاً'); return false; }
        if (!selectedAgency)    { Alert.alert('تنبيه', 'اختر الوكالة');        return false; }

        const cleanPhone = clientPhone.trim();
        if (!cleanPhone) {
            Alert.alert('تنبيه', 'رقم هاتف العميل مطلوب');
            return false;
        }
        if (cleanPhone.length !== 8 || !/^\d+$/.test(cleanPhone)) {
            Alert.alert('تنبيه', 'رقم الهاتف يجب أن يتكون من 8 أرقام تماماً');
            return false;
        }
        if (!['2', '3', '4'].includes(cleanPhone.charAt(0))) {
            Alert.alert('تنبيه', 'يجب أن يبدأ رقم الهاتف بـ 2 أو 3 أو 4');
            return false;
        }

        return true;
    };

    const handleSubmit = async () => {
        if (!validate()) { return; }
        setLoading(true);
        try {
            const token = getToken();
            const res = await fetch(`${API}/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    clientName:       clientName.trim(),
                    clientPhone:      clientPhone.trim(),
                    amount:           numAmount,
                    type:             'DEPOSIT',
                    agencyId:         selectedAgency!.id,
                    manualCommission: numComm,
                    notes: note.trim() || (numComm > 0 ? `عمولة يدوية: ${numComm} أوقية` : ''),
                }),
            });
            if (res.ok) {
                const data = await res.json();
                setTxRef(data.reference || '');
                setStep(3);
            } else {
                const err = await res.json().catch(() => ({}));
                Alert.alert('خطأ', err.message || `خطأ ${res.status}`);
            }
        } catch {
            Alert.alert('خطأ', 'تعذر الاتصال بالخادم');
        } finally {
            setLoading(false);
        }
    };

    // ── ÉTAPE 1 — Formulaire ──────────────────────────────────
    if (step === 1) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.green} />
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View>
                    <Text style={s.headerTitle}>إيداع مع عمولة يدوية</Text>
                    <Text style={s.headerSub}>تحديد العمولة بنفسك</Text>
                </View>
            </View>
            <View style={s.body}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

                    {/* المبلغ */}
                    <Text style={s.label}>مبلغ الإيداع</Text>
                    <View style={s.amountBox}>
                        <Text style={s.amountUnit}>أوقية</Text>
                        <TextInput style={s.amountInput} value={amount} onChangeText={setAmount}
                                   placeholder="0" keyboardType="numeric" textAlign="right" />
                    </View>

                    {/* عمولة يدوية */}
                    <Text style={s.label}>عمولتك (أوقية) — اختياري</Text>
                    <View style={s.commBox}>
                        <Icon name="cash-outline" size={20} color={C.green} />
                        <TextInput style={s.commInput} value={commission} onChangeText={setCommission}
                                   placeholder="0" keyboardType="numeric" textAlign="right"
                                   placeholderTextColor={C.textGray} />
                        <Text style={s.commUnit}>أوقية</Text>
                    </View>
                    {numComm > 0 && (
                        <View style={s.commPreview}>
                            <Icon name="checkmark-circle" size={14} color={C.green} />
                            <Text style={s.commPreviewTxt}>
                                ستحصل على {numComm.toLocaleString('ar-MA')} أوقية عمولة
                            </Text>
                        </View>
                    )}

                    {/* الوكالات */}
                    <Text style={s.label}>الوكالة</Text>
                    <View style={s.agenciesGrid}>
                        {agencies.map(ag => {
                            const logo = getLogo(ag.icon);
                            const sel  = selectedAgency?.id === ag.id;
                            return (
                                <TouchableOpacity key={ag.id}
                                                  style={[s.agencyChip, sel && s.agencyChipSel]}
                                                  onPress={() => setAgency(ag)}>
                                    {logo
                                        ? <Image source={logo} style={s.agencyLogo} resizeMode="contain" />
                                        : <Icon name="business" size={28} color={sel ? C.green : C.textGray} />}
                                    <Text style={[s.agencyName, sel && s.agencyNameSel]}>{ag.name}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* العميل */}
                    <Text style={s.label}>اسم العميل (اختياري)</Text>
                    <TextInput style={s.input} value={clientName} onChangeText={setClientName}
                               placeholder="اسم العميل" textAlign="right" />

                    {/* رقم هاتف العميل */}
                    <Text style={s.label}>رقم هاتف العميل (مطلوب)</Text>
                    <TextInput style={s.input} value={clientPhone} onChangeText={setClientPhone}
                               placeholder="32123456" keyboardType="phone-pad" textAlign="right" maxLength={8} />

                    <Text style={s.label}>ملاحظة (اختياري)</Text>
                    <TextInput style={[s.input, { height: 80 }]} value={note} onChangeText={setNote}
                               placeholder="ملاحظة..." multiline textAlign="right" />

                    <TouchableOpacity style={s.btn} onPress={() => { if (validate()) { setStep(2); } }}>
                        <Text style={s.btnTxt}>التالي — مراجعة</Text>
                        <Icon name="arrow-forward" size={18} color={C.white} />
                    </TouchableOpacity>
                </ScrollView>
            </View>
        </View>
    );

    // ── ÉTAPE 2 — Confirmation ────────────────────────────────
    if (step === 2) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.green} />
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => setStep(1)}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View>
                    <Text style={s.headerTitle}>تأكيد الإيداع</Text>
                    <Text style={s.headerSub}>راجع البيانات قبل التأكيد</Text>
                </View>
            </View>
            <View style={s.body}>
                <ScrollView contentContainerStyle={s.scroll}>
                    <View style={s.confirmCard}>
                        {[
                            { l: 'اسم العميل',  v: clientName || '—',                       big: false },
                            { l: 'المبلغ',      v: `${numAmount.toLocaleString('ar-MA')} أوقية`, big: true  },
                            { l: 'الوكالة',     v: selectedAgency?.name ?? '—',              big: false },
                            { l: 'الهاتف',      v: clientPhone || '—',                       big: false },
                        ].map((row, i) => (
                            <View key={i} style={[s.confirmRow, i > 0 && s.confirmBorder]}>
                                <Text style={[s.confirmVal, row.big && s.confirmValBig, row.big && { color: C.green }]}>
                                    {row.v}
                                </Text>
                                <Text style={s.confirmLbl}>{row.l}</Text>
                            </View>
                        ))}
                    </View>

                    {/* بانر العمولة */}
                    <View style={s.commBanner}>
                        <View>
                            <Text style={s.commBannerLbl}>عمولتك اليدوية</Text>
                            <Text style={s.commBannerVal}>+{numComm.toLocaleString('ar-MA')} أوقية</Text>
                        </View>
                        <Icon name="cash" size={32} color={C.green} />
                    </View>

                    <TouchableOpacity style={[s.btn, loading && { opacity: 0.7 }]}
                                      onPress={handleSubmit} disabled={loading}>
                        {loading ? <ActivityIndicator color={C.white} />
                            : <Icon name="checkmark-circle-outline" size={20} color={C.white} />}
                        <Text style={s.btnTxt}>تأكيد الإيداع</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.backBtn} onPress={() => setStep(1)}>
                        <Text style={s.backBtnTxt}>← تعديل البيانات</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>
        </View>
    );

    // ── ÉTAPE 3 — Succès ──────────────────────────────────────
    if (step === 3) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.green} />
            <View style={[s.header, { backgroundColor: C.green }]}>
                <View style={s.successIcon}>
                    <Icon name="checkmark" size={36} color={C.white} />
                </View>
                <View>
                    <Text style={s.headerTitle}>تم الإيداع بنجاح!</Text>
                    <Text style={s.headerSub}>{txRef}</Text>
                </View>
            </View>
            <View style={s.body}>
                <ScrollView contentContainerStyle={s.scroll}>
                    <View style={s.commBanner}>
                        <View>
                            <Text style={s.commBannerLbl}>عمولتك من هذا الإيداع</Text>
                            <Text style={s.commBannerVal}>+{numComm.toLocaleString('ar-MA')} أوقية</Text>
                        </View>
                        <Icon name="cash" size={32} color={C.green} />
                    </View>

                    <View style={s.confirmCard}>
                        {/* 📱 1. Ligne Téléphone */}
                        <View style={s.confirmRow}>
                            <Text style={s.confirmVal}>{clientPhone || '—'}</Text>
                            <Text style={s.confirmLbl}>رقم الهاتف</Text>
                        </View>

                        {/* 👤 2. Ligne Nom (Uniquement si saisi) */}
                        {clientName.trim().length > 0 && (
                            <View style={[s.confirmRow, s.confirmBorder]}>
                                <Text style={s.confirmVal}>{clientName}</Text>
                                <Text style={s.confirmLbl}>اسم العميل</Text>
                            </View>
                        )}

                        {/* 💰 3. Ligne Montant */}
                        <View style={[s.confirmRow, s.confirmBorder]}>
                            <Text style={s.confirmVal}>{`${numAmount.toLocaleString('ar-MA')} أوقية`}</Text>
                            <Text style={s.confirmLbl}>المبلغ</Text>
                        </View>

                        {/* 🏢 4. Ligne Agence */}
                        <View style={[s.confirmRow, s.confirmBorder]}>
                            <Text style={s.confirmVal}>{selectedAgency?.name ?? '—'}</Text>
                            <Text style={s.confirmLbl}>الوكالة</Text>
                        </View>
                    </View>

                    <TouchableOpacity style={s.btn}
                                      onPress={() => {
                                          setStep(1);
                                          setAmount(''); setCommission('');
                                          setClientName(''); setClientPhone('');
                                          setNote(''); setAgency(null); setTxRef('');
                                      }}>
                        <Icon name="add-circle-outline" size={20} color={C.white} />
                        <Text style={s.btnTxt}>عملية إيداع جديدة</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
                        <Text style={s.backBtnTxt}>العودة للرئيسية</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.green, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
    back:   { padding: 4 },
    headerTitle: { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
    body:   { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },
    label:  { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 8, marginTop: 16 },
    input:  { backgroundColor: '#F8F9FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: C.textDark },
    amountBox:   { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.green, borderRadius: 14, paddingHorizontal: 16 },
    amountInput: { flex: 1, fontSize: 32, fontWeight: '800', color: C.green, paddingVertical: 14, textAlign: 'right' },
    amountUnit:  { fontSize: 16, color: C.green, fontWeight: '600' },
    commBox:     { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.green, borderRadius: 14, paddingHorizontal: 14, gap: 10, backgroundColor: '#F0FDF6' },
    commInput:   { flex: 1, fontSize: 22, fontWeight: '700', color: C.green, paddingVertical: 12, textAlign: 'right' },
    commUnit:    { fontSize: 13, color: C.green, fontWeight: '600' },
    commPreview: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 4 },
    commPreviewTxt: { fontSize: 12, color: C.green, fontWeight: '600' },
    agenciesGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
    agencyChip:    { width: '47%', borderRadius: 14, borderWidth: 2, borderColor: C.border, backgroundColor: C.white, padding: 12, alignItems: 'center', gap: 6 },
    agencyChipSel: { borderColor: C.green, backgroundColor: '#F0FDF6' },
    agencyLogo:    { width: 60, height: 36 },
    agencyName:    { fontSize: 12, fontWeight: '600', color: C.textGray },
    agencyNameSel: { color: C.green },
    confirmCard:   { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 16 },
    confirmRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
    confirmBorder: { borderTopWidth: 1, borderTopColor: C.border },
    confirmLbl:    { fontSize: 12, color: C.textGray },
    confirmVal:    { fontSize: 15, fontWeight: '600', color: C.textDark },
    confirmValBig: { fontSize: 22, fontWeight: '800' },
    commBanner:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#E8FFF3', borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#BBF7D0' },
    commBannerLbl: { fontSize: 12, color: C.textGray },
    commBannerVal: { fontSize: 22, fontWeight: '800', color: C.green, marginTop: 4 },
    btn:     { backgroundColor: C.green, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16, elevation: 4 },
    btnTxt:  { color: C.white, fontSize: 16, fontWeight: '700' },
    backBtn: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 12 },
    backBtnTxt: { fontSize: 14, color: C.textGray, fontWeight: '600' },
    successIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
});