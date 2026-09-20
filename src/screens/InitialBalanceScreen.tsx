// ============================================================
// src/screens/InitialBalanceScreen.tsx — إعداد الرصيد الأولي
// ============================================================
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Image, ActivityIndicator, Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    primary: '#3A63F5', primaryLight: '#EEF0FF', white: '#FFFFFF',
    bg: '#F7F8FC', textDark: '#1E2A45', textGray: '#9AA3BE',
    border: '#E8ECF5', green: '#00A362', orange: '#FF9800',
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

interface Agency { id: number; name: string; icon: string; }

interface Props {
    navigation: { replace: (s: string) => void };
    onDone?: () => void; // ✅ callback AppNavigator
}

const API = 'http://infosoft-api.duckdns.org';

export default function InitialBalanceScreen({ navigation, onDone }: Props) {
    const [agencies,   setAgencies]   = useState<Agency[]>([]);
    const [cashBalance,setCash]        = useState('');
    const [agBalances, setAgBalances]  = useState<Record<number, string>>({});
    const [loading,    setLoading]     = useState(true);
    const [saving,     setSaving]      = useState(false);
    const [step,       setStep]        = useState(1); // 1=intro, 2=form

    useEffect(() => {
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        fetch(`${API}/api/agencies`, { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.ok ? r.json() : [])
            .then(data => {
                if (Array.isArray(data)) {
                    setAgencies(data);
                    const init: Record<number, string> = {};
                    data.forEach((a: Agency) => { init[a.id] = ''; });
                    setAgBalances(init);
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const total = () => {
        const cash = parseFloat(cashBalance) || 0;
        const banks = Object.values(agBalances).reduce(
            (sum, v) => sum + (parseFloat(v) || 0), 0
        );
        return cash + banks;
    };

    const goToDashboard = () => {
        if (onDone) { onDone(); } // ← reset isNewUser dans AppNavigator
        navigation.replace('Dashboard'); // ← navigation explicite toujours
    };

    const handleSave = async () => {
        setSaving(true);
        const token = getGlobalToken();
        try {
            // Préparer les balances par agence
            const agencyBalances = agencies.map(a => ({
                agencyId: a.id,
                balance:  parseFloat(agBalances[a.id] ?? '0') || 0,
            }));

            const res = await fetch(`${API}/api/agencies/initial-balance`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    cashBalance:     parseFloat(cashBalance) || 0,
                    agencyBalances,
                }),
            });

            if (res.ok) {
                goToDashboard();
            } else {
                // Si endpoint pas encore déployé → aller au Dashboard quand même
                console.warn('Initial balance endpoint not available, proceeding anyway');
                goToDashboard();
            }
        } catch {
            // Réseau → aller au Dashboard quand même
            goToDashboard();
        } finally {
            setSaving(false);
        }
    };

    const handleSkip = () => {
        goToDashboard();
    };

    // ══ INTRO ═════════════════════════════════════════════════
    if (step === 1) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.heroBg}>
                <View style={s.heroCircle1} />
                <View style={s.heroCircle2} />
                <View style={s.heroContent}>
                    <View style={s.heroIcon}>
                        <Icon name="wallet" size={48} color={C.white} />
                    </View>
                    <Text style={s.heroTitle}>مرحباً بك في وكيلي!</Text>
                    <Text style={s.heroSub}>لبدء العمل بشكل صحيح، أدخل رصيدك الحالي في كل وكالة ونقدك المتوفر.</Text>
                </View>
            </View>

            <View style={s.introBody}>
                {[
                    { icon: 'cash-outline',     color: C.green,   title: 'الرصيد النقدي',    sub: 'المبلغ النقدي الموجود لديك' },
                    { icon: 'business-outline', color: C.primary, title: 'رصيد كل وكالة',    sub: 'رصيدك في بنكيلي ومصرفي...'  },
                    { icon: 'stats-chart',      color: C.orange,  title: 'إجمالي الرصيد',    sub: 'يُحسب تلقائياً'             },
                ].map((item, i) => (
                    <View key={i} style={s.introItem}>
                        <View style={[s.introIconBox, { backgroundColor: item.color + '20' }]}>
                            <Icon name={item.icon} size={22} color={item.color} />
                        </View>
                        <View style={s.introText}>
                            <Text style={s.introTitle}>{item.title}</Text>
                            <Text style={s.introSub}>{item.sub}</Text>
                        </View>
                    </View>
                ))}

                <TouchableOpacity style={s.btnStart} onPress={() => setStep(2)}>
                    <Text style={s.btnStartTxt}>إعداد الرصيد الأولي</Text>
                    <Icon name="arrow-back" size={18} color={C.white} />
                </TouchableOpacity>

                <TouchableOpacity style={s.skipLink} onPress={handleSkip}>
                    <Text style={s.skipLinkTxt}>تخطي الآن والإعداد لاحقاً</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    // ══ FORM ══════════════════════════════════════════════════
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => setStep(1)} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={s.headerTitle}>الرصيد الأولي</Text>
                    <Text style={s.headerSub}>أدخل رصيدك الحالي في كل مصدر</Text>
                </View>
                <TouchableOpacity onPress={handleSkip} style={s.skipBtn}>
                    <Text style={s.skipBtnTxt}>تخطي</Text>
                </TouchableOpacity>
            </View>

            {loading ? (
                <ActivityIndicator color={C.primary} size="large" style={s.loader} />
            ) : (
                <ScrollView style={s.body} contentContainerStyle={s.scroll}
                            showsVerticalScrollIndicator={false}>

                    {/* ── الرصيد النقدي ─────────────────────────────── */}
                    <View style={s.section}>
                        <View style={s.sectionHeader}>
                            <View style={[s.sectionIcon, { backgroundColor: '#E6FAF0' }]}>
                                <Icon name="cash" size={20} color={C.green} />
                            </View>
                            <Text style={s.sectionTitle}>الرصيد النقدي</Text>
                        </View>
                        <Text style={s.sectionHint}>المبلغ النقدي الموجود لديك حالياً</Text>
                        <View style={[s.amountBox, { borderColor: C.green }]}>
                            <Text style={[s.amountUnit, { color: C.green }]}>أوقية</Text>
                            <TextInput
                                style={[s.amountInput, { color: C.green }]}
                                value={cashBalance}
                                onChangeText={setCash}
                                placeholder="0"
                                placeholderTextColor={C.textGray}
                                keyboardType="numeric"
                                textAlign="right"
                            />
                        </View>
                    </View>

                    {/* ── رصيد الوكالات ─────────────────────────────── */}
                    <View style={s.section}>
                        <View style={s.sectionHeader}>
                            <View style={[s.sectionIcon, { backgroundColor: C.primaryLight }]}>
                                <Icon name="business" size={20} color={C.primary} />
                            </View>
                            <Text style={s.sectionTitle}>رصيد الوكالات</Text>
                        </View>
                        <Text style={s.sectionHint}>أدخل رصيدك الحالي في كل وكالة</Text>

                        {agencies.length === 0 ? (
                            <View style={s.noAgencies}>
                                <Icon name="business-outline" size={36} color={C.textGray} />
                                <Text style={s.noAgenciesTxt}>لا توجد وكالات مسجلة</Text>
                            </View>
                        ) : (
                            agencies.map(ag => {
                                const logo = getLogo(ag.icon ?? ag.name);
                                return (
                                    <View key={ag.id} style={s.agCard}>
                                        <View style={s.agTop}>
                                            <View style={s.agLogoBox}>
                                                {logo
                                                    ? <Image source={logo} style={s.agLogo} resizeMode="contain" />
                                                    : <Icon name="business" size={24} color={C.primary} />}
                                            </View>
                                            <Text style={s.agName}>{ag.name}</Text>
                                        </View>
                                        <View style={[s.amountBox, { borderColor: C.primary, marginTop: 12 }]}>
                                            <Text style={[s.amountUnit, { color: C.primary }]}>أوقية</Text>
                                            <TextInput
                                                style={[s.amountInput, { color: C.primary }]}
                                                value={agBalances[ag.id] ?? ''}
                                                onChangeText={v => setAgBalances(p => ({ ...p, [ag.id]: v }))}
                                                placeholder="0"
                                                placeholderTextColor={C.textGray}
                                                keyboardType="numeric"
                                                textAlign="right"
                                            />
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </View>

                    {/* ── إجمالي الرصيد ─────────────────────────────── */}
                    <View style={s.totalCard}>
                        <View style={s.totalRow}>
                            <Text style={s.totalVal}>{total().toLocaleString('ar-MA')}</Text>
                            <Text style={s.totalLbl}>إجمالي الرصيد الأولي</Text>
                        </View>
                        <Text style={s.totalUnit}>أوقية</Text>
                    </View>

                    {/* ── زر الحفظ ──────────────────────────────────── */}
                    <TouchableOpacity
                        style={[s.btnSave, saving && { opacity: 0.7 }]}
                        onPress={handleSave}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color={C.white} />
                        ) : (
                            <>
                                <Icon name="checkmark-circle" size={20} color={C.white} />
                                <Text style={s.btnSaveTxt}>حفظ وبدء العمل</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity style={s.skipLink} onPress={handleSkip}>
                        <Text style={s.skipLinkTxt}>تخطي والبدء بدون رصيد أولي</Text>
                    </TouchableOpacity>

                    <View style={{ height: 40 }} />
                </ScrollView>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    loader: { marginTop: 60 },

    // Hero/Intro
    heroBg: { backgroundColor: C.primary, paddingTop: 60, paddingBottom: 50, alignItems: 'center', overflow: 'hidden' },
    heroCircle1: { position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.08)' },
    heroCircle2: { position: 'absolute', bottom: -40, left: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.06)' },
    heroContent: { alignItems: 'center', paddingHorizontal: 32 },
    heroIcon:    { width: 90, height: 90, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' },
    heroTitle:   { fontSize: 26, fontWeight: '900', color: C.white, textAlign: 'center', marginBottom: 12 },
    heroSub:     { fontSize: 14, color: 'rgba(255,255,255,0.85)', textAlign: 'center', lineHeight: 22 },

    introBody: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -20, padding: 24, paddingTop: 28 },
    introItem: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
    introIconBox: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    introText:   { flex: 1, alignItems: 'flex-end' },
    introTitle:  { fontSize: 15, fontWeight: '700', color: C.textDark },
    introSub:    { fontSize: 12, color: C.textGray, marginTop: 3 },
    btnStart:    { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 8, shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
    btnStartTxt: { color: C.white, fontSize: 16, fontWeight: '700' },
    skipLink:    { alignItems: 'center', paddingVertical: 14 },
    skipLinkTxt: { fontSize: 13, color: C.textGray },

    // Header
    header:    { backgroundColor: C.primary, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
    backBtn:   { padding: 4 },
    headerTitle: { color: C.white, fontSize: 18, fontWeight: '800' },
    headerSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
    skipBtn:     { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
    skipBtnTxt:  { color: C.white, fontSize: 13, fontWeight: '600' },

    // Body
    body:   { flex: 1 },
    scroll: { padding: 16 },

    // Section
    section:       { backgroundColor: C.white, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 0.7, borderColor: C.border },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
    sectionIcon:   { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    sectionTitle:  { fontSize: 16, fontWeight: '800', color: C.textDark },
    sectionHint:   { fontSize: 12, color: C.textGray, textAlign: 'right', marginBottom: 12 },

    // Agency card
    agCard:   { backgroundColor: '#F8F9FC', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 0.7, borderColor: C.border },
    agTop:    { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'flex-end' },
    agLogoBox:{ width: 48, height: 32, justifyContent: 'center', alignItems: 'center' },
    agLogo:   { width: '100%', height: '100%' },
    agName:   { fontSize: 15, fontWeight: '700', color: C.textDark, flex: 1, textAlign: 'right' },

    // Amount input
    amountBox:   { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 14, paddingHorizontal: 14 },
    amountInput: { flex: 1, fontSize: 22, fontWeight: '800', paddingVertical: 12, textAlign: 'right' },
    amountUnit:  { fontSize: 14, fontWeight: '600' },

    // Total card
    totalCard: { backgroundColor: C.primary, borderRadius: 18, padding: 20, marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalRow:  { flex: 1, alignItems: 'flex-end' },
    totalLbl:  { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginBottom: 4 },
    totalVal:  { color: C.white, fontSize: 28, fontWeight: '900' },
    totalUnit: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },

    // Buttons
    btnSave:    { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 4, shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
    btnSaveTxt: { color: C.white, fontSize: 16, fontWeight: '700' },

    // No agencies
    noAgencies:   { alignItems: 'center', paddingVertical: 24, gap: 8 },
    noAgenciesTxt:{ fontSize: 14, color: C.textGray },
});