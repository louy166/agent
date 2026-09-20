import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
    StatusBar, ScrollView, TextInput, Alert, ActivityIndicator, Modal
} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import { getGlobalToken } from '../context/AuthContext';

const PRIMARY       = '#0D9488';
const PRIMARY_LIGHT = '#F0FDFA';
const BACKGROUND    = '#F8FAFC';
const TEXT_MAIN     = '#1E293B';
const TEXT_MUTED    = '#64748B';
const BORDER_COLOR  = '#E2E8F0';
const BASE_URL      = 'http://infosoft-api.duckdns.org/api';

interface SoldeDevise { devise: string; balance: number; }
interface Agent { id: number; fullName: string; phone: string; }

export default function TransfertScreen({ navigation }: any) {

    // ── Accès ─────────────────────────────────────────────────
    const [checkingAcces, setCheckingAcces] = useState(true);
    const [autorise,      setAutorise]      = useState(false);
    const [soldesDevise,  setSoldesDevise]  = useState<SoldeDevise[]>([]);

    // ── Formulaire ────────────────────────────────────────────
    const [telephoneClient,    setTelephoneClient]    = useState('');  // رقم الزبون
    const [agentDestinataire,  setAgentDestinataire]  = useState<Agent | null>(null); // الوكيل المستلم
    const [montantEnvoye,      setMontantEnvoye]      = useState('');
    const [montantRetire,      setMontantRetire]      = useState('');
    const [montantRetireAuto,  setMontantRetireAuto]  = useState(0);
    const [montantEdite,       setMontantEdite]       = useState(false);
    const [devEnv,             setDevEnv]             = useState('MRU');
    const [devRet,             setDevRet]             = useState('CFA');
    const [listeTaux,          setListeTaux]          = useState<any[]>([]);
    const [correspondants,     setCorrespondants]     = useState<Agent[]>([]);

    // ── Modals ────────────────────────────────────────────────
    const [showAgentModal,  setShowAgentModal]  = useState(false);
    const [showDeviseModal, setShowDeviseModal] = useState(false);
    const [loading,         setLoading]         = useState(false);

    // ── 1. Init ───────────────────────────────────────────────
    useEffect(() => {
        const token   = getGlobalToken();
        const headers = { Authorization: `Bearer ${token}` };

        fetch(`${BASE_URL}/transferts/acces`, { headers })
            .then(r => r.json())
            .then(d => { setAutorise(d.autorise ?? true); setSoldesDevise(d.soldes ?? []); })
            .catch(() => setAutorise(true))
            .finally(() => setCheckingAcces(false));

        fetch(`${BASE_URL}/transferts/correspondants`, { headers })
            .then(r => r.json())
            .then(d => setCorrespondants(Array.isArray(d) ? d : []))
            .catch(() => {});

        fetch(`${BASE_URL}/taux-change`)
            .then(r => r.json())
            .then(d => {
                const list = Array.isArray(d) ? d : [d];
                if (list.length > 0) {
                    setListeTaux(list);
                    setDevEnv(list[0].devEnv || 'MRU');
                    setDevRet(list[0].devRet || 'CFA');
                }
            }).catch(() => {});
    }, []);

    // ── 2. Calcul auto montant reçu ───────────────────────────
    useEffect(() => {
        if (montantEdite) return;
        if (montantEnvoye && !isNaN(Number(montantEnvoye))) {
            fetch(`${BASE_URL}/transferts/calcul?devEnv=${devEnv}&devRet=${devRet}&montant=${montantEnvoye}`)
                .then(r => r.json())
                .then(d => {
                    if (d.montantRetire !== undefined) {
                        setMontantRetireAuto(d.montantRetire);
                        setMontantRetire(d.montantRetire.toFixed(2));
                    }
                }).catch(() => { setMontantRetireAuto(0); setMontantRetire(''); });
        } else {
            setMontantRetireAuto(0);
            setMontantRetire('');
        }
    }, [montantEnvoye, devEnv, devRet, montantEdite]);

    // ── 3. Envoi ──────────────────────────────────────────────
    const handleValidation = async () => {
        if (!telephoneClient.trim()) {
            Alert.alert('خطأ', 'أدخل رقم الزبون'); return;
        }
        if (!agentDestinataire) {
            Alert.alert('خطأ', 'اختر الوكيل المستلم من القائمة'); return;
        }
        if (!montantEnvoye || parseFloat(montantEnvoye) <= 0) {
            Alert.alert('خطأ', 'أدخل مبلغاً صحيحاً'); return;
        }

        const montantFinal = parseFloat(montantRetire) || montantRetireAuto;
        setLoading(true);
        try {
            const token = getGlobalToken();
            const response = await fetch(`${BASE_URL}/transferts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    // ✅ Numéro de l'AGENT destinataire (pour trouver l'agent en DB)
                    telephoneRecepteur: agentDestinataire.phone,
                    // ✅ Numéro du CLIENT — passé dans le body (visible dans les logs backend)
                    clientPhone:        telephoneClient.trim(),
                    montantEnvoye:      parseFloat(montantEnvoye),
                    devEnv, devRet,
                    montantRetire:      montantFinal,
                }),
            });
            const text = await response.text();
            let json: any;
            try { json = JSON.parse(text); } catch { throw new Error(text); }
            if (!response.ok) throw new Error(json.message || 'فشل التحويل');

            Alert.alert(
                '✅ نجاح العملية',
                `تم إرسال التحويل بنجاح!\n\n` +
                `رقم الزبون:      ${telephoneClient}\n` +
                `الوكيل المستلم:  ${agentDestinataire.fullName}\n` +
                `المبلغ المرسل:   ${montantEnvoye} ${devEnv}\n` +
                `المبلغ المستلم:  ${montantFinal.toFixed(2)} ${devRet}\n` +
                `المرجع:          ${json.reference || 'N/A'}`,
                [{ text: 'حسناً', onPress: () => navigation.goBack() }]
            );
        } catch (e: any) {
            Alert.alert('خطأ', e.message || 'تعذر إتمام العملية');
        } finally { setLoading(false); }
    };

    // ── Loading / Accès refusé ────────────────────────────────
    if (checkingAcces) return (
        <SafeAreaView style={[s.safeArea, { justifyContent: 'center', alignItems: 'center' }]}>
            <ActivityIndicator color="#FFF" size="large" />
            <Text style={{ color: '#FFF', marginTop: 16 }}>جاري التحقق...</Text>
        </SafeAreaView>
    );

    if (!autorise) return (
        <SafeAreaView style={s.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={PRIMARY} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <MaterialIcon name="arrow-back" size={22} color="#FFF" />
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>تحويل الأموال</Text>
                    <Text style={s.headerSub}>إرسال بين الوكلاء</Text>
                </View>
                <View style={{ width: 38 }} />
            </View>
            <View style={s.noAccess}>
                <View style={s.noAccessIcon}><MaterialIcon name="block" size={64} color="#EF4444" /></View>
                <Text style={s.noAccessTitle}>خدمة غير متاحة</Text>
                <Text style={s.noAccessMsg}>أنت غير مشترك في خدمة التحويل بين الوكلاء.</Text>
                <TouchableOpacity style={s.noAccessBtn} onPress={() => navigation.goBack()}>
                    <MaterialIcon name="arrow-back" size={18} color="#FFF" />
                    <Text style={s.noAccessBtnTxt}>العودة</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );

    // ── Écran principal ───────────────────────────────────────
    return (
        <SafeAreaView style={s.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={PRIMARY} />

            {/* Header */}
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <MaterialIcon name="arrow-back" size={22} color="#FFF" />
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>تحويل الأموال</Text>
                    <Text style={s.headerSub}>إرسال بين الوكلاء</Text>
                </View>
                <View style={s.headerIcon}>
                    <MaterialIcon name="swap-horiz" size={24} color="rgba(255,255,255,0.85)" />
                </View>
            </View>

            <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>

                {/* أرصدة */}
                {soldesDevise.length > 0 && (
                    <View style={s.card}>
                        <Text style={s.sectionTitle}>أرصدة العملات لديك</Text>
                        {soldesDevise.map((sd, i) => (
                            <View key={i} style={s.soldeRow}>
                                <Text style={s.soldeVal}>{Number(sd.balance).toLocaleString('ar-MA')}</Text>
                                <Text style={s.soldeDevise}>{sd.devise}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* اختيار العملات */}
                <View style={s.card}>
                    <Text style={s.sectionTitle}>اختيار عملات التحويل</Text>
                    <TouchableOpacity style={s.deviseBtn} onPress={() => setShowDeviseModal(true)}>
                        <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}>
                            <MaterialIcon name="swap-horiz" size={20} color={PRIMARY} style={{ marginLeft: 10 }} />
                            <Text style={{ color: TEXT_MAIN, fontSize: 15, fontWeight: '700' }}>
                                الإرسال: {devEnv}  ⟵  الاستلام: {devRet}
                            </Text>
                        </View>
                        <MaterialIcon name="expand-more" size={22} color={PRIMARY} />
                    </TouchableOpacity>
                </View>

                {/* ✅ رقم الزبون — indépendant */}
                <View style={s.card}>
                    <Text style={s.label}>رقم الزبون</Text>
                    <View style={s.inputRow}>
                        <TextInput style={s.input}
                                   placeholder="أدخل رقم هاتف الزبون"
                                   placeholderTextColor="#94A3B8"
                                   keyboardType="phone-pad"
                                   value={telephoneClient}
                                   onChangeText={setTelephoneClient} />
                        <MaterialIcon name="person" size={20} color={PRIMARY} style={{ marginRight: 8 }} />
                    </View>
                </View>

                {/* ✅ الوكيل المستلم — sélectionné depuis la liste */}
                <View style={s.card}>
                    <Text style={s.label}>الوكيل المستلم</Text>

                    {agentDestinataire ? (
                        // Agent sélectionné — afficher sa carte
                        <View style={s.selectedAgent}>
                            <TouchableOpacity onPress={() => setAgentDestinataire(null)} style={s.clearBtn}>
                                <MaterialIcon name="close" size={18} color="#EF4444" />
                            </TouchableOpacity>
                            <View style={s.selectedAgentInfo}>
                                <Text style={s.selectedAgentName}>{agentDestinataire.fullName}</Text>
                                <Text style={s.selectedAgentPhone}>📱 {agentDestinataire.phone}</Text>
                            </View>
                            <View style={s.selectedAgentAvatar}>
                                <MaterialIcon name="check-circle" size={28} color={PRIMARY} />
                            </View>
                        </View>
                    ) : (
                        // Pas encore sélectionné
                        <TouchableOpacity style={s.pickAgentBtn} onPress={() => setShowAgentModal(true)}>
                            <MaterialIcon name="expand-more" size={20} color={PRIMARY} />
                            <Text style={s.pickAgentTxt}>
                                {correspondants.length > 0
                                    ? `اختر من قائمة المراسلين (${correspondants.length})`
                                    : 'لا يوجد مراسلون مسجلون'}
                            </Text>
                            <MaterialIcon name="people" size={20} color={PRIMARY} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* المبلغ المرسل */}
                <View style={s.card}>
                    <Text style={s.label}>المبلغ المراد إرساله</Text>
                    <View style={s.inputRow}>
                        <TextInput style={s.input} placeholder="0.00"
                                   placeholderTextColor="#94A3B8" keyboardType="numeric"
                                   value={montantEnvoye} onChangeText={setMontantEnvoye} />
                        <Text style={s.suffix}>{devEnv}</Text>
                    </View>
                </View>

                {/* ✅ المبلغ المستلم — modifiable */}
                <View style={s.card}>
                    <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={s.label}>المبلغ المستلم</Text>
                        {montantEdite && (
                            <TouchableOpacity onPress={() => setMontantEdite(false)}>
                                <Text style={{ fontSize: 11, color: PRIMARY }}>↺ حساب تلقائي</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <View style={[s.inputRow, montantEdite && { borderColor: PRIMARY, borderWidth: 1.5 }]}>
                        <TextInput style={[s.input, montantEdite && { color: PRIMARY }]}
                                   placeholder="0.00" placeholderTextColor="#94A3B8"
                                   keyboardType="numeric" value={montantRetire}
                                   onChangeText={v => { setMontantRetire(v); setMontantEdite(true); }} />
                        <Text style={s.suffix}>{devRet}</Text>
                    </View>
                    {montantEdite && (
                        <Text style={{ fontSize: 11, color: TEXT_MUTED, textAlign: 'right', marginTop: 4 }}>
                            ✏️ معدّل يدوياً — التلقائي: {montantRetireAuto.toFixed(2)} {devRet}
                        </Text>
                    )}
                </View>

                {/* ملخص */}
                <View style={s.recap}>
                    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 8 }}>
                        <MaterialIcon name="info-outline" size={18} color={PRIMARY} style={{ marginLeft: 6 }} />
                        <Text style={s.recapTitle}>ملخص التحويل</Text>
                    </View>
                    {telephoneClient ? (
                        <View style={s.recapRow}>
                            <Text style={s.recapLbl}>رقم الزبون:</Text>
                            <Text style={s.recapVal}>{telephoneClient}</Text>
                        </View>
                    ) : null}
                    {agentDestinataire ? (
                        <View style={s.recapRow}>
                            <Text style={s.recapLbl}>الوكيل المستلم:</Text>
                            <Text style={s.recapVal}>{agentDestinataire.fullName}</Text>
                        </View>
                    ) : null}
                    <View style={s.recapRow}>
                        <Text style={s.recapLbl}>المبلغ المرسل:</Text>
                        <Text style={s.recapVal}>{montantEnvoye || '0'} {devEnv}</Text>
                    </View>
                    <View style={s.recapRow}>
                        <Text style={s.recapLbl}>المبلغ المستلم:</Text>
                        <Text style={[s.recapVal, { color: '#10B981' }]}>
                            {parseFloat(montantRetire) > 0 ? parseFloat(montantRetire).toFixed(2) : '0.00'} {devRet}
                        </Text>
                    </View>
                    <Text style={s.recapNote}>* سيُخصم المبلغ من خزينتك وتُضاف العملة للوكيل المستفيد.</Text>
                </View>

                <TouchableOpacity style={s.btn} onPress={handleValidation} disabled={loading}>
                    {loading ? <ActivityIndicator color="#FFF" /> : (
                        <>
                            <Text style={s.btnTxt}>تأكيد وإرسال التحويل</Text>
                            <MaterialIcon name="check-circle" size={20} color="#FFF" style={{ marginRight: 8 }} />
                        </>
                    )}
                </TouchableOpacity>
            </ScrollView>

            {/* ✅ Modal — اختيار الوكيل المستلم */}
            <Modal visible={showAgentModal} animationType="slide" transparent>
                <View style={s.overlay}>
                    <View style={s.sheet}>
                        <View style={s.sheetHeader}>
                            <Text style={s.sheetTitle}>اختر الوكيل المستلم</Text>
                            <TouchableOpacity onPress={() => setShowAgentModal(false)}>
                                <MaterialIcon name="close" size={22} color={TEXT_MUTED} />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{ paddingVertical: 8 }}>
                            {correspondants.length === 0 ? (
                                <Text style={s.emptyTxt}>لا يوجد مراسلون مسجلون</Text>
                            ) : correspondants.map(agent => (
                                <TouchableOpacity key={agent.id} style={s.agentRow}
                                                  onPress={() => {
                                                      setAgentDestinataire(agent);
                                                      setShowAgentModal(false);
                                                  }}>
                                    <MaterialIcon name="chevron-left" size={20} color={TEXT_MUTED} />
                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                        <Text style={s.agentName}>{agent.fullName}</Text>
                                        <Text style={s.agentPhone}>📱 {agent.phone}</Text>
                                    </View>
                                    <View style={s.agentAvatar}>
                                        <MaterialIcon name="person" size={20} color={PRIMARY} />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Modal — اختيار العملات */}
            <Modal visible={showDeviseModal} animationType="fade" transparent>
                <View style={s.overlay}>
                    <View style={s.sheet}>
                        <View style={s.sheetHeader}>
                            <Text style={s.sheetTitle}>اختر زوج العملات</Text>
                            <TouchableOpacity onPress={() => setShowDeviseModal(false)}>
                                <MaterialIcon name="close" size={22} color={TEXT_MUTED} />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={{ paddingVertical: 8 }}>
                            {listeTaux.length === 0 ? (
                                <Text style={s.emptyTxt}>لا توجد أسعار صرف</Text>
                            ) : listeTaux.map((item, i) => (
                                <TouchableOpacity key={i} style={s.agentRow}
                                                  onPress={() => {
                                                      setDevEnv(item.devEnv || 'MRU');
                                                      setDevRet(item.devRet || 'CFA');
                                                      setMontantEdite(false);
                                                      setShowDeviseModal(false);
                                                  }}>
                                    <View style={s.agentAvatar}>
                                        <MaterialIcon name="swap-horiz" size={20} color={PRIMARY} />
                                    </View>
                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                        <Text style={s.agentName}>{item.devEnv} ⟵ {item.devRet}</Text>
                                        <Text style={s.agentPhone}>السعر: {item.tau}</Text>
                                    </View>
                                    <MaterialIcon name="chevron-left" size={20} color={TEXT_MUTED} />
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safeArea:    { flex: 1, backgroundColor: PRIMARY },
    header:      { backgroundColor: PRIMARY, paddingTop: 48, paddingBottom: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
    backBtn:     { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
    headerCenter:{ flex: 1, alignItems: 'center' },
    headerTitle: { color: '#FFF', fontSize: 20, fontWeight: '800' },
    headerSub:   { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 },
    headerIcon:  { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
    container:   { padding: 16, paddingTop: 20, backgroundColor: BACKGROUND, flexGrow: 1 },
    card:        { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 14, elevation: 2, borderWidth: 1, borderColor: BORDER_COLOR },
    sectionTitle:{ fontSize: 13, fontWeight: '600', color: TEXT_MUTED, marginBottom: 8, textAlign: 'right' },
    label:       { fontSize: 13, fontWeight: '600', color: TEXT_MAIN, marginBottom: 8, textAlign: 'right' },
    soldeRow:    { flexDirection: 'row-reverse', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: BORDER_COLOR },
    soldeDevise: { fontSize: 14, fontWeight: '700', color: PRIMARY },
    soldeVal:    { fontSize: 16, fontWeight: '800', color: TEXT_MAIN },
    deviseBtn:   { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 8, padding: 12 },
    inputRow:    { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: BORDER_COLOR, borderRadius: 8, paddingHorizontal: 12 },
    input:       { flex: 1, paddingVertical: 12, fontSize: 16, fontWeight: '700', color: TEXT_MAIN, textAlign: 'right' },
    suffix:      { fontSize: 15, fontWeight: '600', color: TEXT_MUTED, marginRight: 8 },
    // ✅ Agent sélectionné
    pickAgentBtn:      { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: '#F0FDFA', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 14, borderWidth: 1, borderColor: '#99F6E4' },
    pickAgentTxt:      { flex: 1, color: PRIMARY, fontSize: 13, fontWeight: '600', textAlign: 'right' },
    selectedAgent:     { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#F0FDFA', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#99F6E4' },
    selectedAgentAvatar:{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#D1FAF7', justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
    selectedAgentInfo: { flex: 1 },
    selectedAgentName: { fontSize: 15, fontWeight: '700', color: TEXT_MAIN, textAlign: 'right' },
    selectedAgentPhone:{ fontSize: 12, color: TEXT_MUTED, textAlign: 'right', marginTop: 2 },
    clearBtn:          { padding: 4 },
    // Récap
    recap:     { backgroundColor: '#F0FDFA', borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#99F6E4' },
    recapTitle:{ fontWeight: '700', fontSize: 14, color: PRIMARY, textAlign: 'right' },
    recapRow:  { flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 8 },
    recapLbl:  { fontSize: 13, color: TEXT_MUTED },
    recapVal:  { fontSize: 14, fontWeight: '700', color: TEXT_MAIN },
    recapNote: { fontSize: 11, color: TEXT_MUTED, textAlign: 'right', marginTop: 10, fontStyle: 'italic' },
    // Btn
    btn:    { backgroundColor: PRIMARY, height: 52, borderRadius: 12, flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', elevation: 4, marginBottom: 20 },
    btnTxt: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    // Modals
    overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    sheet:      { backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '65%' },
    sheetHeader:{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: BORDER_COLOR, paddingBottom: 12, marginBottom: 8 },
    sheetTitle: { color: TEXT_MAIN, fontSize: 16, fontWeight: '700', textAlign: 'right' },
    agentRow:   { flexDirection: 'row-reverse', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', borderRadius: 8, marginVertical: 3, backgroundColor: '#F8FAFC' },
    agentAvatar:{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#E8FFFE', justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
    agentName:  { fontWeight: '700', fontSize: 14, color: TEXT_MAIN, textAlign: 'right' },
    agentPhone: { fontSize: 12, color: TEXT_MUTED, textAlign: 'right', marginTop: 2 },
    emptyTxt:   { textAlign: 'center', color: TEXT_MUTED, padding: 20 },
    // Accès refusé
    noAccess:      { flex: 1, backgroundColor: BACKGROUND, justifyContent: 'center', alignItems: 'center', padding: 32 },
    noAccessIcon:  { width: 110, height: 110, borderRadius: 55, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
    noAccessTitle: { fontSize: 22, fontWeight: '800', color: TEXT_MAIN, marginBottom: 12, textAlign: 'center' },
    noAccessMsg:   { fontSize: 15, color: TEXT_MUTED, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
    noAccessBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: PRIMARY, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 },
    noAccessBtnTxt:{ color: '#FFF', fontSize: 15, fontWeight: '700' },
});