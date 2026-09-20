import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, ActivityIndicator, Modal, TextInput, Alert, Image, Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { getGlobalToken } from '../context/AuthContext';
// AsyncStorage géré dans TransfertScreen uniquement

// ✅ Export Excel — mêmes libs que TransactionsScreen
let XLSX: any = null;
let RNFS: any = null;
let Share: any = null;
try { XLSX  = require('xlsx'); }                      catch { XLSX  = null; }
try { RNFS  = require('react-native-fs'); }           catch { RNFS  = null; }
try { Share = require('react-native-share').default; } catch { Share = null; }

const API = 'http://infosoft-api.duckdns.org/api';
const C = {
    primary: '#0D9488', white: '#FFFFFF', bg: '#F8FAFC',
    textDark: '#1E293B', textGray: '#64748B', border: '#E2E8F0',
    green: '#10B981', red: '#F05151',
};

const BANK_LOGOS: Record<string, ReturnType<typeof require>> = {
    BANKILY: require('../assets/logos/bankily.png'),
    MASRVI:  require('../assets/logos/masrvi.png'),
    SEDAD:   require('../assets/logos/sedad.png'),
    MOOV:    require('../assets/logos/moov.png'),
    BIMBANK: require('../assets/logos/bimbank.png'),
    AMANTY:  require('../assets/logos/amanty.png'),
    CLICK:   require('../assets/logos/click.png'),
};

const DEVISES_DISPO = [
    { code: 'CFA', label: 'فرنك أفريقي CFA',   icon: 'card',         color: '#0D9488' },
    { code: 'EUR', label: 'يورو EUR',           icon: 'globe',        color: '#F59E0B' },
    { code: 'USD', label: 'دولار أمريكي USD',   icon: 'logo-usd',     color: '#10B981' },
    { code: 'MAD', label: 'درهم مغربي MAD',     icon: 'cash-outline', color: '#8B5CF6' },
    { code: 'GNF', label: 'فرنك غيني GNF',      icon: 'cash',         color: '#EC4899' },
    { code: 'SLL', label: 'ليون سيراليوني SLL', icon: 'cash',         color: '#F97316' },
];

const METHODES = [
    { code: 'CASH',    label: 'كاش',            icon: 'cash',    color: '#10B981', logo: null     },
    { code: 'BANKILY', label: 'بنكيلي',          icon: null,      color: '#3B3FD8', logo: 'BANKILY' },
    { code: 'MASRVI',  label: 'مصرفي',           icon: null,      color: '#0D9488', logo: 'MASRVI'  },
    { code: 'SEDAD',   label: 'السداد',          icon: null,      color: '#F59E0B', logo: 'SEDAD'   },
    { code: 'MOOV',    label: 'موف',             icon: null,      color: '#F97316', logo: 'MOOV'    },
    { code: 'BIMBANK', label: 'بيم بنك',         icon: null,      color: '#E91E63', logo: 'BIMBANK' },
    { code: 'AMANTY',  label: 'أمانتي',          icon: null,      color: '#9C27B0', logo: 'AMANTY'  },
    { code: 'DEVISE',  label: 'بالعملة نفسها',   icon: 'wallet',  color: '#0D9488', logo: null     },
];

const getCfg = (code: string) =>
    DEVISES_DISPO.find(d => d.code === code)
    ?? { code, label: code, icon: 'wallet', color: C.primary };

interface SoldeDevise { devise: string; balance: number; }
interface Transfert {
    id: number; reference: string;
    montantEnvoye: number; montantRetire: number;
    devEnv: string; devRet: string;
    sens: 'envoi' | 'reception';
    autreAgent: string; date: string;
    retraitStatus?: string | null;
    retraitMethod?: string | null;
}

// ✅ Calcul حالة côté frontend — pas besoin de backend
const getHala = (tx: Transfert): string => {
    if (tx.retraitStatus === 'DONE')   return 'سحب';
    if (tx.retraitStatus === 'CANCEL') return 'إلغاء';
    return 'إرسال'; // null = état initial
};
interface Props { navigation: { goBack: () => void } }

export default function DeviseBalanceScreen({ navigation }: Props) {
    // ── Accès au service ─────────────────────────────────────
    const [checking,  setChecking]  = useState(true);
    const [autorise,  setAutorise]  = useState(false);

    const [tab,      setTab]    = useState<'soldes' | 'historique'>('soldes');
    const [soldes,   setSoldes] = useState<SoldeDevise[]>([]);
    const [history,  setHistory]= useState<Transfert[]>([]);
    const [loading,  setLoading]= useState(true);

    // Modal ajout
    const [addModal,    setAddModal]   = useState(false);
    const [selDevise,   setSelDevise]  = useState<typeof DEVISES_DISPO[0] | null>(null);
    const [montantAdd,  setMontantAdd] = useState('');
    const [saving,      setSaving]     = useState(false);

    // Modal retrait lié à un transfert
    const [retraitModal,  setRetraitModal] = useState(false);
    const [txToRetrait,   setTxToRetrait]  = useState<Transfert | null>(null);
    const [selMethode,    setSelMethode]   = useState<typeof METHODES[0] | null>(null);
    const [montantR,      setMontantR]     = useState('');
    const [montantMRU,    setMontantMRU]   = useState(0);
    const [listeTaux,     setListeTaux]    = useState<any[]>([]);
    const [retraiting,    setRetraiting]   = useState(false);
    const [annulId,       setAnnulId]      = useState<number | null>(null);

    // ✅ Modal retrait libre (sans transfert)
    const [libreModal,    setLibreModal]   = useState(false);
    const [libreDevise,   setLibreDevise]  = useState<typeof DEVISES_DISPO[0] | null>(null);
    const [libreMethode,  setLibreMethode] = useState<typeof METHODES[0] | null>(null);
    const [libreMontant,  setLibreMontant] = useState('');
    const [libreMRU,      setLibreMRU]     = useState(0);
    const [libreLoading,  setLibreLoading] = useState(false);
    const [exporting,     setExporting]    = useState(false);

    // ── Vérifier accès ────────────────────────────────────────
    const checkAcces = useCallback(async () => {
        try {
            const res = await fetch(`${API}/transferts/acces`, {
                headers: { Authorization: `Bearer ${getGlobalToken()}` },
            });
            const data = await res.json();
            setAutorise(data.autorise ?? false);
        } catch { setAutorise(false); }
        finally { setChecking(false); }
    }, []);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const headers = { Authorization: `Bearer ${getGlobalToken()}` };
            const r1 = await fetch(`${API}/transferts/soldes`, { headers });
            if (r1.ok) {
                const d = await r1.json();
                setSoldes((Array.isArray(d) ? d : []).filter((s: any) => s.devise !== 'MRU'));
            }
            const r2 = await fetch(`${API}/transferts/historique`, { headers });
            if (r2.ok) { const d = await r2.json(); setHistory(Array.isArray(d) ? d : []); }
            const r3 = await fetch(`${API}/taux-change`);
            if (r3.ok) { const d = await r3.json(); setListeTaux(Array.isArray(d) ? d : []); }
        } catch { } finally { setLoading(false); }
    }, []);

    useFocusEffect(useCallback(() => {
        checkAcces();
        load();
    }, []));

    // ── Export Excel ─────────────────────────────────────────────
    // ── Export Excel — même pattern exact que TransactionsScreen ──────
    const handleExport = async (mode: 'share' | 'download') => {
        if (!XLSX || !RNFS) {
            Alert.alert('تنبيه', 'المكتبات غير متوفرة\nيجب تشغيل: npm install xlsx react-native-fs react-native-share');
            return;
        }
        if (history.length === 0) {
            Alert.alert('تنبيه', 'لا توجد تحويلات للتصدير');
            return;
        }
        setExporting(true);
        try {
            const wb = XLSX.utils.book_new();

            // ورقة 1 — التحويلات
            const ws = XLSX.utils.aoa_to_sheet([
                ['المرجع','الوكيل','العملة المرسلة','المبلغ المرسل','العملة المستلمة','المبلغ المستلم','حالة','التاريخ'],
                ...history.map((tx: Transfert) => [
                    '#' + tx.reference,
                    tx.autreAgent || '-',
                    tx.devEnv, tx.montantEnvoye,
                    tx.devRet, tx.montantRetire,
                    getHala(tx),   // ✅ إرسال | سحب | إلغاء — calculé côté frontend
                    tx.date,
                ])
            ]);
            ws['!cols'] = [8,16,12,14,12,14,10,18].map((w: number) => ({ wch: w }));
            XLSX.utils.book_append_sheet(wb, ws, 'التحويلات');

            // ورقة 2 — الأرصدة
            XLSX.utils.book_append_sheet(wb,
                XLSX.utils.aoa_to_sheet([
                    ['العملة','الرصيد'],
                    ...soldes.map((s: SoldeDevise) => [s.devise, s.balance])
                ]), 'الأرصدة'
            );

            const wbout   = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
            const fileName = 'wekily-transferts.xlsx';

            if (mode === 'download') {
                const filePath = Platform.OS === 'android'
                    ? `${RNFS.DownloadDirectoryPath}/${fileName}`
                    : `${RNFS.DocumentDirectoryPath}/${fileName}`;
                await RNFS.writeFile(filePath, wbout, 'base64');
                Alert.alert('تم التنزيل', 'تم حفظ الملف في مجلد التنزيلات');
            } else {
                const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;
                await RNFS.writeFile(filePath, wbout, 'base64');
                await Share.open({
                    url:   Platform.OS === 'android' ? `file://${filePath}` : filePath,
                    type:  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    title: 'سجل التحويلات — وكيلي',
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

    // Calcul MRU
    const calcMRU = (devise: string, montant: number): number => {
        if (devise === 'MRU') return montant;
        const inv = listeTaux.find((x: any) =>
            x.devEnv?.toUpperCase() === 'MRU' && x.devRet?.toUpperCase() === devise.toUpperCase()
        );
        if (inv?.tau) {
            const parts = inv.tau.split('/');
            const t = parseFloat(parts[1]) > 0 ? parseFloat(parts[0]) / parseFloat(parts[1]) : parseFloat(parts[0]);
            return t > 0 ? montant / t : montant;
        }
        return montant;
    };

    const openRetrait = (tx: Transfert) => {
        setTxToRetrait(tx); setMontantR(String(tx.montantRetire));
        setMontantMRU(calcMRU(tx.devRet, tx.montantRetire));
        setSelMethode(null); setRetraitModal(true);
    };
    const onMontantChange = (v: string) => {
        setMontantR(v);
        setMontantMRU(calcMRU(txToRetrait?.devRet ?? 'MRU', parseFloat(v) || 0));
    };
    const onLibreMontantChange = (v: string) => {
        setLibreMontant(v);
        setLibreMRU(calcMRU(libreDevise?.code ?? 'CFA', parseFloat(v) || 0));
    };

    // Retrait lié à un transfert
    const handleRetrait = async () => {
        if (!txToRetrait || !selMethode || !parseFloat(montantR)) return;
        setRetraiting(true);
        try {
            const res = await fetch(`${API}/transferts/${txToRetrait.id}/retrait`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getGlobalToken()}` },
                body: JSON.stringify({ method: selMethode.code, devise: txToRetrait.devRet, montant: parseFloat(montantR) }),
            });
            if (res.ok) {
                Alert.alert('✅ تم السحب', `تم سحب ${montantR} ${txToRetrait.devRet} بنجاح`);
                setRetraitModal(false); load();
            } else {
                const e = await res.json().catch(() => ({}));
                Alert.alert('خطأ', e.message || 'تعذر السحب');
            }
        } catch { Alert.alert('خطأ', 'تعذر الاتصال'); }
        finally { setRetraiting(false); }
    };

    // ✅ Annuler un transfert
    const handleAnnuler = (tx: Transfert) => {
        Alert.alert(
            'إلغاء التحويل',
            `هل تريد إلغاء التحويل #${tx.reference}؟
سيتم استعادة المبالغ.`,
            [
                { text: 'تراجع', style: 'cancel' },
                { text: 'تأكيد الإلغاء', style: 'destructive', onPress: async () => {
                        setAnnulId(tx.id);
                        try {
                            const res = await fetch(`${API}/transferts/${tx.id}/annuler`, {
                                method: 'POST',
                                headers: { Authorization: `Bearer ${getGlobalToken()}` },
                            });
                            const data = await res.json().catch(() => ({}));
                            if (res.ok) {
                                Alert.alert('✅ تم الإلغاء', data.message || 'تم إلغاء التحويل');
                                load();
                            } else {
                                Alert.alert('خطأ', data.message || 'تعذر الإلغاء');
                            }
                        } catch { Alert.alert('خطأ', 'تعذر الاتصال'); }
                        finally { setAnnulId(null); }
                    }},
            ]
        );
    };

    // ✅ Retrait libre
    const handleLibreRetrait = async () => {
        if (!libreDevise || !libreMethode || !parseFloat(libreMontant)) return;
        setLibreLoading(true);
        try {
            const res = await fetch(`${API}/transferts/soldes/retirer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getGlobalToken()}` },
                body: JSON.stringify({
                    devise: libreDevise.code, method: libreMethode.code, montant: parseFloat(libreMontant)
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                Alert.alert('✅ تم السحب', `تم سحب ${libreMontant} ${libreDevise.code} بنجاح`);
                setLibreModal(false); setLibreDevise(null); setLibreMethode(null); setLibreMontant('');
                load();
            } else {
                Alert.alert('خطأ', data.message || 'تعذر السحب');
            }
        } catch { Alert.alert('خطأ', 'تعذر الاتصال'); }
        finally { setLibreLoading(false); }
    };

    const handleAdd = async () => {
        if (!selDevise || !parseFloat(montantAdd)) return;
        setSaving(true);
        try {
            const res = await fetch(`${API}/transferts/soldes/ajouter`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getGlobalToken()}` },
                body: JSON.stringify({ devise: selDevise.code, montant: parseFloat(montantAdd) }),
            });
            if (res.ok) { setAddModal(false); setSelDevise(null); setMontantAdd(''); load(); }
        } catch { } finally { setSaving(false); }
    };

    // ── Loading ───────────────────────────────────────────────
    if (checking) return (
        <View style={[s.root, { justifyContent: 'center', alignItems: 'center', backgroundColor: C.primary }]}>
            <ActivityIndicator color={C.white} size="large" />
            <Text style={{ color: C.white, marginTop: 12 }}>جاري التحقق...</Text>
        </View>
    );

    // ✅ Accès refusé — même style que TransfertScreen
    if (!autorise) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>أرصدة العملات الأجنبية</Text>
                    <Text style={s.headerSub}>إدارة العملات</Text>
                </View>
                <View style={{ width: 36 }} />
            </View>
            <View style={s.noAccess}>
                <View style={s.noAccessIcon}>
                    <Icon name="ban-outline" size={64} color={C.red} />
                </View>
                <Text style={s.noAccessTitle}>خدمة غير متاحة</Text>
                <Text style={s.noAccessMsg}>أنت غير مشترك في خدمة العملات الأجنبية.</Text>
                <Text style={s.noAccessSub}>يرجى التواصل مع الإدارة لتفعيل هذه الخدمة.</Text>
                <TouchableOpacity style={s.noAccessBtn} onPress={() => navigation.goBack()}>
                    <Icon name="arrow-back" size={16} color={C.white} />
                    <Text style={s.noAccessBtnTxt}>العودة</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    // ── Écran principal ───────────────────────────────────────
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>أرصدة العملات الأجنبية</Text>
                    <Text style={s.headerSub}>{soldes.length} عملة — {history.length} تحويل</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                    {/* ✅ Bouton export — download direct */}
                    <TouchableOpacity style={s.addBtn}
                                      onPress={() => handleExport('download')} disabled={exporting}>
                        {exporting
                            ? <ActivityIndicator color={C.white} size="small" />
                            : <Icon name="document-text-outline" size={20} color={C.white} />}
                    </TouchableOpacity>
                    {/* ✅ Bouton retrait libre */}
                    <TouchableOpacity style={s.addBtn} onPress={() => setLibreModal(true)}>
                        <Icon name="arrow-up-circle-outline" size={22} color={C.white} />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={s.tabRow}>
                {(['soldes', 'historique'] as const).map(t => (
                    <TouchableOpacity key={t} style={[s.tabBtn, tab === t && s.tabActive]} onPress={() => setTab(t)}>
                        <Icon name={t === 'soldes' ? 'wallet-outline' : 'time-outline'} size={15}
                              color={tab === t ? C.primary : C.textGray} />
                        <Text style={[s.tabTxt, tab === t && s.tabTxtActive]}>
                            {t === 'soldes' ? 'الأرصدة' : 'سجل التحويلات'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* ✅ Boutons export — visibles comme TransactionsScreen */}
            <View style={s.exportRow}>
                <TouchableOpacity style={[s.exportBtnFill, exporting && { opacity: 0.6 }]}
                                  onPress={() => handleExport('download')} disabled={exporting}>
                    {exporting ? <ActivityIndicator size="small" color={C.white} />
                        : <><Icon name="cloud-download-outline" size={16} color={C.white} /><Text style={s.exportTxtFill}>تنزيل Excel</Text></>}
                </TouchableOpacity>
                <TouchableOpacity style={[s.exportBtnOut, exporting && { opacity: 0.6 }]}
                                  onPress={() => handleExport('share')} disabled={exporting}>
                    {exporting ? <ActivityIndicator size="small" color={C.primary} />
                        : <><Icon name="share-outline" size={16} color={C.primary} /><Text style={s.exportTxtOut}>مشاركة</Text></>}
                </TouchableOpacity>
            </View>

            <ScrollView style={s.flex1} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
                {loading && <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />}

                {/* الأرصدة */}
                {!loading && tab === 'soldes' && (
                    soldes.length === 0 ? (
                        <View style={s.emptyWrap}>
                            <Icon name="globe-outline" size={52} color={C.textGray} />
                            <Text style={s.emptyTitle}>لا توجد عملات أجنبية بعد</Text>
                            <Text style={s.emptyTxt}>اضغط + لإضافة رصيد</Text>
                        </View>
                    ) : soldes.map((item, i) => {
                        const cfg = getCfg(item.devise);
                        return (
                            <View key={i} style={s.deviseCard}>
                                <View style={[s.deviseIcon, { backgroundColor: cfg.color + '18' }]}>
                                    <Icon name={cfg.icon as any} size={26} color={cfg.color} />
                                </View>
                                <View style={s.deviseInfo}>
                                    <Text style={s.deviseName}>{item.devise}</Text>
                                    <Text style={s.deviseLabel}>{cfg.label}</Text>
                                </View>
                                <View style={s.deviseRight}>
                                    <Text style={[s.deviseAmt, { color: cfg.color }]}>
                                        {Number(item.balance).toLocaleString('ar-MA')}
                                    </Text>
                                    <Text style={s.deviseUnit}>{item.devise}</Text>
                                </View>
                            </View>
                        );
                    })
                )}

                {/* السجل */}
                {!loading && tab === 'historique' && (
                    history.length === 0 ? (
                        <View style={s.emptyWrap}>
                            <Icon name="swap-horizontal-outline" size={52} color={C.textGray} />
                            <Text style={s.emptyTitle}>لا توجد تحويلات بعد</Text>
                        </View>
                    ) : history.map((tx, i) => {
                        const isEnvoi    = tx.sens === 'envoi';
                        const isRetired  = tx.retraitStatus === 'DONE';
                        const isCancelled = tx.retraitStatus === 'CANCEL';
                        return (
                            <View key={i} style={[s.txCard, (isRetired || isCancelled) && s.txCardGrey]}>
                                <View style={[s.txIcon, {
                                    backgroundColor: isRetired ? '#F1F5F9' : isEnvoi ? '#FFF5F5' : '#E8FFF3'
                                }]}>
                                    <Icon name={isEnvoi ? 'arrow-up' : 'arrow-down'} size={20}
                                          color={isRetired ? C.textGray : isEnvoi ? C.red : C.green} />
                                </View>
                                <View style={s.txInfo}>
                                    <Text style={[s.txTitle, isRetired && s.txtGrey]}>
                                        {isEnvoi ? 'أرسلت' : 'استقبلت'}
                                    </Text>
                                    {/* ✅ رقم الزبون */}
                                    {(tx.autreAgent ?? '').trim().length > 0 && (
                                        <Text style={[s.txClientPhone, isRetired && s.txtGrey]}>
                                            📱 {tx.autreAgent}
                                        </Text>
                                    )}

                                    <Text style={[s.txDate, isRetired && s.txtGrey]}>{tx.date}</Text>
                                    <Text style={[s.txDevise, isRetired && { color: C.textGray }]}>
                                        {tx.devEnv} → {tx.devRet}
                                    </Text>
                                    {isRetired && (
                                        <View style={s.retraitBadge}>
                                            <Icon name="checkmark-circle" size={11} color={C.textGray} />
                                            <Text style={s.retraitBadgeTxt}>تم السحب {tx.retraitMethod ? `(${tx.retraitMethod})` : ''}</Text>
                                        </View>
                                    )}
                                </View>
                                <View style={s.txRight}>
                                    <Text style={[s.txAmt, { color: isRetired ? C.textGray : isEnvoi ? C.red : C.green }]}>
                                        {isEnvoi ? '-' : '+'}{(isEnvoi ? tx.montantEnvoye : tx.montantRetire).toLocaleString('ar-MA')}
                                    </Text>
                                    <Text style={[s.txUnit, isRetired && s.txtGrey]}>{isEnvoi ? tx.devEnv : tx.devRet}</Text>
                                    <View style={s.refBadge}><Text style={s.refTxt}>#{tx.reference}</Text></View>
                                    {/* Bouton سحب — réceptions non retirées */}
                                    {!isEnvoi && (
                                        isRetired
                                            ? <View style={s.retraitDoneBtn}><Icon name="lock-closed" size={11} color={C.textGray} /><Text style={s.retraitDoneTxt}>مسحوب</Text></View>
                                            : <TouchableOpacity style={s.retraitBtn} onPress={() => openRetrait(tx)}>
                                                <Icon name="arrow-up-circle" size={13} color={C.white} />
                                                <Text style={s.retraitBtnTxt}>سحب</Text>
                                            </TouchableOpacity>
                                    )}
                                    {/* ✅ Bouton إلغاء — envois en état initial seulement */}
                                    {isEnvoi && !isCancelled && !isRetired && (
                                        annulId === tx.id
                                            ? <ActivityIndicator size="small" color={C.red} style={{ marginTop: 4 }} />
                                            : <TouchableOpacity style={s.annulBtn} onPress={() => handleAnnuler(tx)}>
                                                <Icon name="close-circle" size={13} color={C.white} />
                                                <Text style={s.annulBtnTxt}>إلغاء</Text>
                                            </TouchableOpacity>
                                    )}
                                    {/* Badge ملغى */}
                                    {isCancelled && (
                                        <View style={s.cancelledBadge}>
                                            <Icon name="ban-outline" size={11} color={C.textGray} />
                                            <Text style={s.cancelledTxt}>ملغى</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        );
                    })
                )}
                <View style={{ height: 80 }} />
            </ScrollView>

            {/* FAB + */}
            <TouchableOpacity style={s.fab} onPress={() => setAddModal(true)}>
                <Icon name="add" size={28} color={C.white} />
            </TouchableOpacity>

            {/* ✅ Modal Retrait Libre */}
            <Modal visible={libreModal} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <View style={s.modalBox}>
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => { setLibreModal(false); setLibreDevise(null); setLibreMethode(null); setLibreMontant(''); }}>
                                <Icon name="close" size={24} color={C.textDark} />
                            </TouchableOpacity>
                            <Text style={s.modalTitle}>سحب من رصيد العملة</Text>
                        </View>

                        <Text style={s.mLabel}>اختر العملة</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                            {DEVISES_DISPO.map(d => {
                                const sel = libreDevise?.code === d.code;
                                return (
                                    <TouchableOpacity key={d.code} style={[s.methodeChip, { marginRight: 8 }, sel && { borderColor: d.color, backgroundColor: d.color + '14' }]}
                                                      onPress={() => { setLibreDevise(d); setLibreMRU(calcMRU(d.code, parseFloat(libreMontant) || 0)); }}>
                                        <Icon name={d.icon as any} size={14} color={sel ? d.color : C.textGray} />
                                        <Text style={[s.methodeTxt, sel && { color: d.color, fontWeight: '700' }]}>{d.code}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        <Text style={s.mLabel}>المبلغ</Text>
                        <View style={[s.amtBox, libreDevise && { borderColor: libreDevise.color }]}>
                            <Text style={[s.amtUnit, { color: libreDevise?.color ?? C.primary }]}>{libreDevise?.code ?? '—'}</Text>
                            <TextInput style={[s.amtInput, { color: libreDevise?.color ?? C.primary }]}
                                       value={libreMontant} onChangeText={onLibreMontantChange}
                                       placeholder="0" keyboardType="numeric" textAlign="right" placeholderTextColor={C.textGray} />
                        </View>

                        <Text style={s.mLabel}>طريقة السحب</Text>
                        <View style={s.methodeGrid}>
                            {METHODES.map(m => {
                                const isBank = ['BANKILY','MASRVI','SEDAD','MOOV','BIMBANK','AMANTY','CLICK'].includes(m.code);
                                const sel    = libreMethode?.code === m.code;
                                return (
                                    <TouchableOpacity key={m.code} disabled={isBank}
                                                      style={[s.methodeChip, sel && { borderColor: m.color, backgroundColor: m.color + '14' }, isBank && s.methodeChipDisabled]}
                                                      onPress={() => !isBank && setLibreMethode(m)}>
                                        {m.logo && BANK_LOGOS[m.logo]
                                            ? <Image source={BANK_LOGOS[m.logo]!} style={[s.methLogo, isBank && { opacity: 0.35 }]} resizeMode="contain" />
                                            : <Icon name={(m.icon ?? 'wallet') as any} size={14} color={isBank ? '#CBD5E1' : sel ? m.color : C.textGray} />}
                                        <Text style={[s.methodeTxt, sel && { color: m.color, fontWeight: '700' }, isBank && { color: '#CBD5E1' }]}>{m.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {libreMethode && libreMethode.code !== 'DEVISE' && libreMRU > 0 && (
                            <View style={s.mruPreview}>
                                <Text style={s.mruPreviewLbl}>ما سيُخصم من الخزينة (MRU)</Text>
                                <Text style={s.mruPreviewAmt}>{libreMRU.toLocaleString('ar-MA', { maximumFractionDigits: 2 })} MRU</Text>
                            </View>
                        )}

                        <TouchableOpacity style={[s.saveBtn, { backgroundColor: C.green }, libreLoading && { opacity: 0.7 }]}
                                          onPress={handleLibreRetrait} disabled={libreLoading}>
                            {libreLoading ? <ActivityIndicator color={C.white} /> : <Icon name="arrow-up-circle-outline" size={20} color={C.white} />}
                            <Text style={s.saveBtnTxt}>تأكيد السحب</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Modal Retrait lié transfert */}
            <Modal visible={retraitModal} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <View style={s.modalBox}>
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => setRetraitModal(false)}><Icon name="close" size={24} color={C.textDark} /></TouchableOpacity>
                            <Text style={s.modalTitle}>سحب المبلغ المستلم</Text>
                        </View>
                        {txToRetrait && (
                            <View style={s.txPreview}>
                                <Text style={s.txPreviewLbl}>المبلغ المستلم</Text>
                                <Text style={s.txPreviewAmt}>{txToRetrait.montantRetire.toLocaleString('ar-MA')} {txToRetrait.devRet}</Text>
                                <Text style={s.txPreviewFrom}>من: {txToRetrait.autreAgent}</Text>
                            </View>
                        )}
                        <Text style={s.mLabel}>المبلغ</Text>
                        <View style={s.amtBox}>
                            <Text style={s.amtUnit}>{txToRetrait?.devRet ?? '—'}</Text>
                            <TextInput style={s.amtInput} value={montantR} onChangeText={onMontantChange}
                                       placeholder="0" keyboardType="numeric" textAlign="right" placeholderTextColor={C.textGray} />
                        </View>
                        <Text style={s.mLabel}>طريقة السحب</Text>
                        {/* ✅ سجل التحويلات — toutes méthodes disponibles (banks incluses) */}
                        <View style={s.methodeGrid}>
                            {METHODES.map(m => {
                                const sel = selMethode?.code === m.code;
                                return (
                                    <TouchableOpacity key={m.code}
                                                      style={[s.methodeChip, sel && { borderColor: m.color, backgroundColor: m.color + '14' }]}
                                                      onPress={() => setSelMethode(m)}>
                                        {m.logo && BANK_LOGOS[m.logo]
                                            ? <Image source={BANK_LOGOS[m.logo]!} style={s.methLogo} resizeMode="contain" />
                                            : <Icon name={(m.icon ?? 'wallet') as any} size={14} color={sel ? m.color : C.textGray} />}
                                        <Text style={[s.methodeTxt, sel && { color: m.color, fontWeight: '700' }]}>{m.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {selMethode && selMethode.code !== 'DEVISE' && montantMRU > 0 && (
                            <View style={s.mruPreview}>
                                <Text style={s.mruPreviewLbl}>ما سيُخصم من الخزينة (MRU)</Text>
                                <Text style={s.mruPreviewAmt}>{montantMRU.toLocaleString('ar-MA', { maximumFractionDigits: 2 })} MRU</Text>
                            </View>
                        )}
                        <TouchableOpacity style={[s.saveBtn, { backgroundColor: C.green }, retraiting && { opacity: 0.7 }]}
                                          onPress={handleRetrait} disabled={retraiting}>
                            {retraiting ? <ActivityIndicator color={C.white} /> : <Icon name="arrow-up-circle-outline" size={20} color={C.white} />}
                            <Text style={s.saveBtnTxt}>تأكيد السحب</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Modal Ajout */}
            <Modal visible={addModal} animationType="slide" transparent>
                <View style={s.modalOverlay}>
                    <View style={s.modalBox}>
                        <View style={s.modalHeader}>
                            <TouchableOpacity onPress={() => { setAddModal(false); setSelDevise(null); setMontantAdd(''); }}><Icon name="close" size={24} color={C.textDark} /></TouchableOpacity>
                            <Text style={s.modalTitle}>إضافة رصيد بعملة أجنبية</Text>
                        </View>
                        <Text style={s.mLabel}>اختر العملة</Text>
                        <View style={s.methodeGrid}>
                            {DEVISES_DISPO.map(d => {
                                const sel = selDevise?.code === d.code;
                                return (
                                    <TouchableOpacity key={d.code} style={[s.methodeChip, sel && { borderColor: d.color, backgroundColor: d.color + '14' }]}
                                                      onPress={() => setSelDevise(d)}>
                                        <Icon name={d.icon as any} size={14} color={sel ? d.color : C.textGray} />
                                        <Text style={[s.methodeTxt, sel && { color: d.code, fontWeight: '700' }]}>{d.code}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        <Text style={s.mLabel}>المبلغ</Text>
                        <View style={[s.amtBox, selDevise && { borderColor: selDevise.color }]}>
                            <Text style={[s.amtUnit, { color: selDevise?.color ?? C.primary }]}>{selDevise?.code ?? '—'}</Text>
                            <TextInput style={[s.amtInput, { color: selDevise?.color ?? C.primary }]}
                                       value={montantAdd} onChangeText={setMontantAdd}
                                       placeholder="0" keyboardType="numeric" textAlign="right" placeholderTextColor={C.textGray} />
                        </View>
                        <TouchableOpacity style={[s.saveBtn, { backgroundColor: selDevise?.color ?? C.primary }, saving && { opacity: 0.7 }]}
                                          onPress={handleAdd} disabled={saving}>
                            {saving ? <ActivityIndicator color={C.white} /> : <Icon name="save-outline" size={20} color={C.white} />}
                            <Text style={s.saveBtnTxt}>حفظ الرصيد</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    flex1: { flex: 1 },
    root:  { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.primary, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    back:   { padding: 4 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle:  { color: C.white, fontSize: 18, fontWeight: '800' },
    headerSub:    { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 },
    addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
    tabRow:      { flexDirection: 'row', backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.border },
    tabBtn:      { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 14 },
    tabActive:   { borderBottomWidth: 2, borderBottomColor: C.primary },
    tabTxt:      { fontSize: 14, color: C.textGray, fontWeight: '600' },
    tabTxtActive:{ color: C.primary },
    scroll:  { padding: 16, paddingBottom: 100 },
    deviseCard:  { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border, elevation: 2 },
    deviseIcon:  { width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    deviseInfo:  { flex: 1 },
    deviseName:  { fontSize: 16, fontWeight: '800', color: C.textDark },
    deviseLabel: { fontSize: 11, color: C.textGray, marginTop: 3 },
    deviseRight: { alignItems: 'flex-end' },
    deviseAmt:   { fontSize: 19, fontWeight: '800' },
    deviseUnit:  { fontSize: 10, color: C.textGray },
    txCard:     { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border, elevation: 2 },
    txCardGrey: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', elevation: 0 },
    txtGrey:    { color: C.textGray },
    txIcon:     { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    txInfo:     { flex: 1 },
    txTitle:    { fontSize: 13, fontWeight: '700', color: C.textDark },
    txDate:     { fontSize: 11, color: C.textGray, marginTop: 2 },
    txDevise:   { fontSize: 11, color: C.primary, fontWeight: '600', marginTop: 3 },
    txRight:    { alignItems: 'flex-end', gap: 4 },
    txAmt:      { fontSize: 16, fontWeight: '800' },
    txUnit:     { fontSize: 10, color: C.textGray },
    refBadge:   { backgroundColor: '#F1F5F9', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
    refTxt:     { fontSize: 12, fontWeight: '800', color: '#475569', letterSpacing: 1 },
    retraitBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.green, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
    retraitBtnTxt:  { fontSize: 11, color: C.white, fontWeight: '700' },
    retraitDoneBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
    retraitDoneTxt: { fontSize: 11, color: C.textGray, fontWeight: '600' },
    retraitBadge:   { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
    retraitBadgeTxt:{ fontSize: 10, color: C.textGray },
    emptyWrap:  { alignItems: 'center', paddingTop: 60, gap: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: C.textDark },
    emptyTxt:   { fontSize: 13, color: C.textGray },
    fab: { position: 'absolute', bottom: 28, left: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center', elevation: 10, shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12 },
    // Accès refusé
    noAccess:      { flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center', padding: 32 },
    noAccessIcon:  { width: 110, height: 110, borderRadius: 55, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
    noAccessTitle: { fontSize: 22, fontWeight: '800', color: C.textDark, marginBottom: 12, textAlign: 'center' },
    noAccessMsg:   { fontSize: 15, color: C.textGray, textAlign: 'center', lineHeight: 24, marginBottom: 10 },
    noAccessSub:   { fontSize: 13, color: '#94A3B8', textAlign: 'center', lineHeight: 20, marginBottom: 32 },
    noAccessBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.primary, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 },
    noAccessBtnTxt:{ color: C.white, fontSize: 15, fontWeight: '700' },
    // Modals
    modalOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    modalBox:      { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40 },
    modalHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    modalTitle:    { fontSize: 17, fontWeight: '800', color: C.textDark },
    mLabel:        { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 10, marginTop: 16 },
    txPreview:     { backgroundColor: '#F0FDF6', borderRadius: 14, padding: 14, alignItems: 'flex-end', borderWidth: 1, borderColor: '#BBF7D0' },
    txPreviewLbl:  { fontSize: 11, color: C.textGray },
    txPreviewAmt:  { fontSize: 22, fontWeight: '800', color: C.green, marginTop: 4 },
    txPreviewFrom: { fontSize: 12, color: C.textGray, marginTop: 4 },
    amtBox:        { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.primary, borderRadius: 14, paddingHorizontal: 14 },
    amtUnit:       { fontSize: 14, fontWeight: '600', color: C.primary },
    amtInput:      { flex: 1, fontSize: 26, fontWeight: '800', paddingVertical: 12, textAlign: 'right', color: C.textDark },
    methodeGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    methodeChip:   { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 10, paddingVertical: 8 },
    methodeTxt:    { fontSize: 12, color: C.textGray, fontWeight: '600' },
    mruPreview:    { backgroundColor: '#FFF7ED', borderRadius: 12, padding: 12, marginTop: 10, alignItems: 'flex-end', borderWidth: 1, borderColor: '#FED7AA' },
    mruPreviewLbl: { fontSize: 11, color: '#92400E' },
    mruPreviewAmt: { fontSize: 20, fontWeight: '800', color: '#D97706', marginTop: 4 },
    saveBtn:       { borderRadius: 16, paddingVertical: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 20, elevation: 4 },
    saveBtnTxt:    { color: C.white, fontSize: 15, fontWeight: '700' },
    methLogo:      { width: 32, height: 20 },
    txClientPhone: { fontSize: 13, fontWeight: '700', color: C.primary, marginTop: 2 },
    annulBtn:      { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.red, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, marginTop: 4 },
    annulBtnTxt:   { fontSize: 11, color: '#FFFFFF', fontWeight: '700' },
    cancelledBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4 },
    cancelledTxt:  { fontSize: 11, color: C.textGray, fontWeight: '600' },
    exportRow:     { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.border },
    exportBtnFill: { flex: 1, backgroundColor: C.primary, borderRadius: 10, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    exportBtnOut:  { flex: 1, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.primary, borderRadius: 10, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    exportTxtFill: { color: C.white, fontWeight: '700', fontSize: 13 },
    exportTxtOut:  { color: C.primary, fontWeight: '700', fontSize: 13 },
    methodeChipDisabled: { opacity: 0.4, backgroundColor: '#F8FAFC' },
});