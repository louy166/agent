// src/screens/AddFundsScreen.tsx — تعبئة رصيد (3 طرق)
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Image, Alert, ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    orange: '#FF9800', orangeLight: '#FFF8F0', white: '#FFFFFF',
    bg: '#F5F6FA', textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', green: '#18C96A', red: '#E03030',
    blue: '#3A63F5', blueBg: '#EEF0FF', purple: '#9B59B6', purpleBg: '#F5EFFF',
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

const getLogo = (name: string, icon?: string) => {
    const k = ((icon ?? name) ?? '').toLowerCase();
    if (k.includes('bankily') || k.includes('بنكيلي')) { return LOGOS.bankily; }
    if (k.includes('masrvi')  || k.includes('مصرفي'))  { return LOGOS.masrvi;  }
    if (k.includes('sedad')   || k.includes('سداد'))   { return LOGOS.sedad;   }
    if (k.includes('moov')    || k.includes('موف'))    { return LOGOS.moov;    }
    if (k.includes('bimbank') || k.includes('بيم'))    { return LOGOS.bimbank; }
    if (k.includes('amanty')  || k.includes('أمانتي')) { return LOGOS.amanty;  }
    if (k.includes('click')   || k.includes('كليك'))   { return LOGOS.click;   }
    return LOGOS.bankily;
};

type TransferType = 'agency' | 'external_bank' | 'bank' | 'cash';

interface AgencyItem { id: number; name: string; icon?: string; balance: number; }

interface Props {
    navigation: { goBack: () => void; navigate: (s: string) => void };
}


// ── البنوك الخارجية ─────────────────────────────────────────
const EXT_BANKS = [
    { key: 'bankily', name: 'بنكيلي',   logo: LOGOS.bankily },
    { key: 'masrvi',  name: 'مصرفي',    logo: LOGOS.masrvi  },
    { key: 'sedad',   name: 'السداد',   logo: LOGOS.sedad   },
    { key: 'moov',    name: 'موف موني', logo: LOGOS.moov    },
    { key: 'bimbank', name: 'بيم بنك',  logo: LOGOS.bimbank },
    { key: 'amanty',  name: 'أمانتي',   logo: LOGOS.amanty  },
    { key: 'click',   name: 'كليك',     logo: LOGOS.click   },
];

// ── طرق التعبئة ────────────────────────────────────────────
const TRANSFER_TYPES: { key: TransferType; icon: string; label: string; sub: string; color: string; bg: string }[] = [
    { key: 'agency', icon: 'business',      label: 'من وكالتي',         sub: 'تحويل من رصيد إحدى وكالاتك',     color: C.orange, bg: C.orangeLight },
    { key: 'bank',   icon: 'card',          label: 'تحويل بنكي',        sub: 'عن طريق تحويل بنكي خارجي',       color: C.blue,   bg: C.blueBg      },
    { key: 'cash',          icon: 'cash',          label: 'نقداً',             sub: 'إيداع نقدي مباشر',               color: C.green,  bg: '#E6FAF0'     },
    { key: 'external_bank', icon: 'phone-portrait', label: 'من بنك خارجي',     sub: 'بنكيلي، مصرفي، سداد، موف موني...',color: '#9B59B6', bg: '#F5EFFF'    },
];

export default function AddFundsScreen({ navigation }: Props) {
    const [step, setStep]               = useState<1 | 2 | 3>(1);
    const [transferType, setType]       = useState<TransferType | null>(null);
    const [agencies, setAgencies]       = useState<AgencyItem[]>([]);
    const [selectedAgency, setAgency]   = useState<AgencyItem | null>(null);
    const [amount, setAmount]           = useState('');
    const [reference, setReference]     = useState('');
    const [note, setNote]               = useState('');
    const [loading, setLoading]         = useState(false);
    const [loadingAgencies, setLoadingAgencies] = useState(false);
    const [selectedExtBank, setExtBank]   = useState<string | null>(null);
    const [txRef, setTxRef]             = useState('');

    const numAmount     = parseFloat(amount) || 0;
    const agencyBalance = selectedAgency?.balance ?? 0;
    const typeInfo      = TRANSFER_TYPES.find(t => t.key === transferType);

    // ── Charger les agences ───────────────────────────────────
    useEffect(() => {
        if (transferType !== 'agency') { return; }
        const token = getGlobalToken();
        if (!token) { return; }
        setLoadingAgencies(true);
        fetch('http://infosoft-api.duckdns.org/api/agencies', {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(r => r.ok ? r.json() : [])
            .then(data => {
                if (Array.isArray(data)) {
                    setAgencies(data.map((a: AgencyItem) => ({
                        id:      a.id,
                        name:    a.name,
                        icon:    a.icon ?? '',
                        balance: Number(a.balance ?? 0),
                    })));
                }
            })
            .catch(() => {})
            .finally(() => setLoadingAgencies(false));
    }, [transferType]);

    const validateStep1 = (): boolean => {
        if (!transferType) {
            Alert.alert('تنبيه', 'اختر طريقة التعبئة'); return false;
        }
        if (numAmount <= 0) {
            Alert.alert('تنبيه', 'أدخل المبلغ'); return false;
        }
        if (transferType === 'agency' && !selectedAgency) {
            Alert.alert('تنبيه', 'اختر الوكالة المصدر'); return false;
        }
        if (transferType === 'agency' && numAmount > agencyBalance) {
            Alert.alert('تنبيه', `الرصيد غير كافٍ\nرصيد ${selectedAgency?.name}: ${agencyBalance.toLocaleString('ar-MA')} أوقية`);
            return false;
        }
        if ((transferType === 'bank' || transferType === 'cash') && !reference.trim()) {
            Alert.alert('تنبيه', transferType === 'bank' ? 'أدخل رقم المرجع البنكي' : 'أدخل مصدر النقد');
            return false;
        }
        if (transferType === 'external_bank' && !selectedExtBank) {
            Alert.alert('تنبيه', 'اختر البنك الخارجي'); return false;
        }
        if (transferType === 'external_bank' && !reference.trim()) {
            Alert.alert('تنبيه', 'أدخل رقم الحساب أو رمز التحويل'); return false;
        }
        return true;
    };

    // ── تأكيد التعبئة ─────────────────────────────────────────
    const handleConfirm = async (): Promise<void> => {
        setLoading(true);
        const token = getGlobalToken();
        if (!token) { Alert.alert('خطأ', 'لا يوجد token'); setLoading(false); return; }

        const extBankName = EXT_BANKS.find(b => b.key === selectedExtBank)?.name ?? selectedExtBank;
        const clientNameMap: Record<TransferType, string> = {
            agency:        `تعبئة من ${selectedAgency?.name}`,
            bank:          `تحويل بنكي — ${reference}`,
            cash:          `إيداع نقدي — ${reference}`,
            external_bank: `شحن من ${extBankName} — ${reference}`,
        };

        // ✅ Pour external_bank : chercher l'agence correspondante pour la commission
        let agencyId: number | null = null;
        if (transferType === 'agency') {
            agencyId = selectedAgency?.id ?? null;
        } else if (transferType === 'external_bank' && selectedExtBank) {
            // Chercher si l'agent a une agence qui correspond à ce bank
            const matchedAgency = agencies.find(a =>
                (a.icon ?? '').toLowerCase().includes(selectedExtBank) ||
                (a.name ?? '').toLowerCase().includes(
                    EXT_BANKS.find(b => b.key === selectedExtBank)?.name ?? ''
                )
            );
            agencyId = matchedAgency?.id ?? null;
        }

        const body = {
            clientName: clientNameMap[transferType!],
            amount:     numAmount,
            type:       'TRANSFER',
            agencyId:   agencyId,
            notes:      note || null,
        };

        try {
            const res = await fetch('http://infosoft-api.duckdns.org/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            const text = await res.text();
            if (res.ok) {
                const data = JSON.parse(text);
                setTxRef(data.reference ?? `TRF-${Date.now()}`);
                setStep(3);
            } else {
                Alert.alert(`خطأ ${res.status}`, text.substring(0, 200));
            }
        } catch (err: unknown) {
            Alert.alert('خطأ', err instanceof Error ? err.message : 'خطأ شبكة');
        } finally {
            setLoading(false);
        }
    };

    const now     = new Date();
    const dateStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')} · ${now.getDate()}/${now.getMonth()+1}/${now.getFullYear()}`;
    const accentColor = typeInfo?.color ?? C.orange;
    const accentBg    = typeInfo?.bg    ?? C.orangeLight;

    // ══ STEP 1 ════════════════════════════════════════════════
    if (step === 1) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>تعبئة رصيد</Text>
                    <Text style={s.headerSub}>اختر طريقة التعبئة والمبلغ</Text>
                </View>
                <View style={s.spacer} />
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                {/* ── طريقة التعبئة ── */}
                <Text style={s.label}>طريقة التعبئة</Text>
                <View style={s.typesGrid}>
                    {TRANSFER_TYPES.map(t => {
                        const sel = transferType === t.key;
                        return (
                            <TouchableOpacity
                                key={t.key}
                                style={[s.typeCard, sel && { borderColor: t.color, backgroundColor: t.bg }]}
                                onPress={() => { setType(t.key); setAgency(null); setReference(''); }}
                            >
                                <View style={[s.typeIconBox, { backgroundColor: sel ? t.color : '#F0F0F8' }]}>
                                    <Icon name={t.icon} size={22} color={sel ? C.white : C.textGray} />
                                </View>
                                <Text style={[s.typeLabel, sel && { color: t.color }]}>{t.label}</Text>
                                <Text style={s.typeSub}>{t.sub}</Text>
                                {sel && (
                                    <View style={[s.typeCheck, { backgroundColor: t.color }]}>
                                        <Icon name="checkmark" size={10} color={C.white} />
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* ── المبلغ ── */}
                <Text style={s.label}>المبلغ</Text>
                <View style={[s.amountBox, { borderColor: accentColor }]}>
                    <Text style={[s.amountUnit, { color: accentColor }]}>أوقية</Text>
                    <TextInput
                        style={[s.amountInput, { color: accentColor }]}
                        value={amount}
                        onChangeText={setAmount}
                        placeholder="0"
                        placeholderTextColor={C.textGray}
                        keyboardType="numeric"
                        textAlign="right"
                    />
                </View>

                {/* ── من وكالتي ── */}
                {transferType === 'agency' && (
                    <>
                        <Text style={s.label}>اختر الوكالة المصدر</Text>
                        {loadingAgencies ? (
                            <ActivityIndicator color={C.orange} style={{ marginVertical: 20 }} />
                        ) : (
                            <View style={s.agenciesGrid}>
                                {agencies.map(ag => {
                                    const sel   = selectedAgency?.id === ag.id;
                                    const logo  = getLogo(ag.name, ag.icon);
                                    const insuf = numAmount > 0 && numAmount > ag.balance;
                                    return (
                                        <TouchableOpacity
                                            key={ag.id}
                                            style={[s.agencyChip, sel && s.agencyChipSel, insuf && s.agencyChipInsuf]}
                                            onPress={() => setAgency(ag)}
                                        >
                                            {sel && <View style={s.checkBadge}><Icon name="checkmark" size={10} color={C.white} /></View>}
                                            <Image source={logo} style={s.agencyLogo} resizeMode="contain" />
                                            <Text style={[s.agencyName, sel && { color: C.orange }]}>{ag.name}</Text>
                                            <Text style={[s.agencyBal, insuf && { color: C.red }]}>
                                                {ag.balance.toLocaleString('ar-MA')} أوقية
                                            </Text>
                                            {insuf && <View style={s.insufBadge}><Text style={s.insufTxt}>رصيد غير كافٍ</Text></View>}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        )}
                    </>
                )}

                {/* ── تحويل بنكي ── */}
                {transferType === 'bank' && (
                    <>
                        <Text style={s.label}>رقم المرجع البنكي</Text>
                        <TextInput
                            style={s.input}
                            value={reference}
                            onChangeText={setReference}
                            placeholder="أدخل رقم التحويل أو المرجع..."
                            placeholderTextColor={C.textGray}
                            textAlign="right"
                        />
                        <View style={[s.infoBox, { backgroundColor: C.blueBg, borderColor: C.blue + '40' }]}>
                            <Icon name="information-circle-outline" size={16} color={C.blue} />
                            <Text style={[s.infoTxt, { color: C.blue }]}>
                                تأكد من إتمام التحويل البنكي قبل التأكيد. سيتم التحقق من المرجع.
                            </Text>
                        </View>
                    </>
                )}

                {/* ── نقداً ── */}
                {transferType === 'cash' && (
                    <>
                        <Text style={s.label}>مصدر النقد / الوصف</Text>
                        <TextInput
                            style={s.input}
                            value={reference}
                            onChangeText={setReference}
                            placeholder="مثال: إيداع نقدي من الصندوق..."
                            placeholderTextColor={C.textGray}
                            textAlign="right"
                        />
                        <View style={[s.infoBox, { backgroundColor: '#E6FAF0', borderColor: C.green + '40' }]}>
                            <Icon name="information-circle-outline" size={16} color={C.green} />
                            <Text style={[s.infoTxt, { color: C.green }]}>
                                الإيداع النقدي يُضاف مباشرة إلى إجمالي رصيدك.
                            </Text>
                        </View>
                    </>
                )}

                {/* ── من بنك خارجي ── */}
                {transferType === 'external_bank' && (
                    <>
                        <Text style={s.label}>اختر البنك الخارجي</Text>
                        <View style={s.agenciesGrid}>
                            {EXT_BANKS.map(bank => {
                                const sel = selectedExtBank === bank.key;
                                return (
                                    <TouchableOpacity
                                        key={bank.key}
                                        style={[s.agencyChip, sel && { borderColor: '#9B59B6', backgroundColor: '#F5EFFF' }]}
                                        onPress={() => setExtBank(bank.key)}
                                    >
                                        {sel && <View style={[s.checkBadge, { backgroundColor: '#9B59B6' }]}><Icon name="checkmark" size={10} color={C.white} /></View>}
                                        <Image source={bank.logo} style={s.agencyLogo} resizeMode="contain" />
                                        <Text style={[s.agencyName, sel && { color: '#9B59B6', fontWeight: '800' }]}>{bank.name}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        <Text style={s.label}>رقم الحساب / رمز التحويل</Text>
                        <TextInput
                            style={s.input}
                            value={reference}
                            onChangeText={setReference}
                            placeholder="أدخل رقم حسابك في البنك المختار..."
                            placeholderTextColor={C.textGray}
                            textAlign="right"
                            keyboardType="phone-pad"
                        />
                        <View style={[s.infoBox, { backgroundColor: '#F5EFFF', borderColor: '#9B59B6' + '40' }]}>
                            <Icon name="information-circle-outline" size={16} color="#9B59B6" />
                            <Text style={[s.infoTxt, { color: '#6C3483' }]}>
                                سيتم إضافة المبلغ لرصيدك وستتلقى عمولة الإيداع تلقائياً بعد التأكيد.
                            </Text>
                        </View>
                    </>
                )}

                {/* ملاحظة */}
                {transferType && (
                    <>
                        <Text style={s.label}>ملاحظة (اختيارية)</Text>
                        <TextInput
                            style={[s.input, s.inputMulti]}
                            value={note}
                            onChangeText={setNote}
                            placeholder="أضف ملاحظة..."
                            placeholderTextColor={C.textGray}
                            textAlign="right"
                            multiline
                        />
                    </>
                )}

                {/* ملخص */}
                {numAmount > 0 && transferType && (
                    <View style={[s.summaryBox, { backgroundColor: accentBg, borderColor: accentColor + '40' }]}>
                        <View style={s.sRow}>
                            <Text style={[s.sVal, { color: accentColor }]}>{typeInfo?.label}</Text>
                            <Text style={s.sLbl}>طريقة التعبئة</Text>
                        </View>
                        <View style={s.sDivider} />
                        <View style={s.sRow}>
                            <Text style={[s.sVal, { color: accentColor }]}>{numAmount.toLocaleString('ar-MA')} أوقية</Text>
                            <Text style={s.sLbl}>المبلغ</Text>
                        </View>
                        {transferType === 'agency' && selectedAgency && (
                            <>
                                <View style={s.sDivider} />
                                <View style={s.sRow}>
                                    <Text style={[s.sVal, { color: numAmount > agencyBalance ? C.red : C.green }]}>
                                        {(agencyBalance - numAmount).toLocaleString('ar-MA')} أوقية
                                    </Text>
                                    <Text style={s.sLbl}>رصيد {selectedAgency.name} بعد الخصم</Text>
                                </View>
                            </>
                        )}
                        <View style={s.sDivider} />
                        <View style={s.sRow}>
                            <Text style={[s.sVal, { color: C.green, fontWeight: '800' }]}>
                                ↑ +{numAmount.toLocaleString('ar-MA')} أوقية
                            </Text>
                            <Text style={s.sLbl}>سيُضاف لإجمالي رصيدك</Text>
                        </View>
                    </View>
                )}

                <TouchableOpacity
                    style={[s.btnPrimary, { backgroundColor: accentColor }]}
                    onPress={() => { if (validateStep1()) { setStep(2); } }}
                >
                    <Text style={s.btnTxt}>التالي — تأكيد</Text>
                </TouchableOpacity>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );

    // ══ STEP 2 ════════════════════════════════════════════════
    if (step === 2) return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => setStep(1)} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>تأكيد التعبئة</Text>
                    <Text style={s.headerSub}>راجع التفاصيل قبل التأكيد</Text>
                </View>
                <View style={s.spacer} />
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll}>

                {/* نوع التعبئة badge */}
                <View style={[s.typeBadge, { backgroundColor: accentBg, borderColor: accentColor + '50' }]}>
                    <Icon name={typeInfo?.icon ?? 'cash'} size={18} color={accentColor} />
                    <Text style={[s.typeBadgeTxt, { color: accentColor }]}>{typeInfo?.label}</Text>
                </View>

                <View style={s.confirmCard}>
                    {[
                        transferType === 'agency'
                            ? { l: 'الوكالة المصدر',           v: selectedAgency?.name ?? '' }
                            : transferType === 'external_bank'
                                ? { l: 'البنك الخارجي',             v: EXT_BANKS.find(b => b.key === selectedExtBank)?.name ?? '—' }
                                : { l: 'المرجع',                    v: reference || '—'           },
                        { l: 'المبلغ المعبأ',              v: `${numAmount.toLocaleString('ar-MA')} أوقية`, big: true },
                        transferType === 'agency' && selectedAgency
                            ? { l: 'رصيد الوكالة بعد الخصم', v: `${(agencyBalance - numAmount).toLocaleString('ar-MA')} أوقية` }
                            : null,
                        { l: 'سيُضاف لإجمالي رصيدك',      v: `+${numAmount.toLocaleString('ar-MA')} أوقية`, big: true },
                    ].filter(Boolean).map((r: any, i) => (
                        <View key={i} style={[s.cRow, i > 0 && s.cDiv]}>
                            <Text style={[s.cVal, r.big && { color: accentColor, fontWeight: '800', fontSize: 20 }]}>{r.v}</Text>
                            <Text style={s.cLbl}>{r.l}</Text>
                        </View>
                    ))}
                </View>

                {/* تنبيه */}
                <View style={[s.warningBox, { backgroundColor: accentBg, borderColor: accentColor + '40' }]}>
                    <Icon name="information-circle-outline" size={18} color={accentColor} />
                    <Text style={[s.warningTxt, { color: C.textDark }]}>
                        {transferType === 'agency'
                            ? `سيتم خصم ${numAmount.toLocaleString('ar-MA')} أوقية من ${selectedAgency?.name} وإضافتها لرصيدك الكلي.`
                            : transferType === 'bank'
                                ? `سيتم إضافة ${numAmount.toLocaleString('ar-MA')} أوقية لرصيدك عبر التحويل البنكي.`
                                : transferType === 'external_bank'
                                    ? `سيتم شحن ${numAmount.toLocaleString('ar-MA')} أوقية من ${EXT_BANKS.find(b=>b.key===selectedExtBank)?.name ?? 'البنك'} إلى رصيدك.`
                                    : `سيتم إضافة ${numAmount.toLocaleString('ar-MA')} أوقية نقداً لرصيدك الكلي.`}
                    </Text>
                </View>

                <TouchableOpacity
                    style={[s.btnPrimary, { backgroundColor: accentColor }, loading && { opacity: 0.7 }]}
                    onPress={handleConfirm}
                    disabled={loading}
                >
                    {loading
                        ? <ActivityIndicator color={C.white} />
                        : <Text style={s.btnTxt}>✓ تأكيد وإتمام التعبئة</Text>}
                </TouchableOpacity>

                <TouchableOpacity style={s.cancelBtn} onPress={() => setStep(1)}>
                    <Text style={s.cancelTxt}>← تعديل البيانات</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );

    // ══ STEP 3 ════════════════════════════════════════════════
    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />
            <View style={[s.header, s.headerSuccess]}>
                <View style={s.successIcon}>
                    <Icon name="checkmark" size={36} color={C.white} />
                </View>
                <Text style={s.successTitle}>تمت التعبئة بنجاح!</Text>
                <Text style={s.successSub}>تم تحديث رصيدك الكلي</Text>
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll}>
                <View style={s.resultCard}>
                    <View style={s.resultRow}>
                        <View style={[s.resultIcon, { backgroundColor: accentBg }]}>
                            <Icon name="trending-up" size={28} color={accentColor} />
                        </View>
                        <View style={s.resultInfo}>
                            <Text style={s.resultLbl}>تمت إضافة إلى إجمالي رصيدك</Text>
                            <Text style={[s.resultAmt, { color: accentColor }]}>+{numAmount.toLocaleString('ar-MA')} أوقية</Text>
                        </View>
                    </View>
                    {transferType === 'agency' && selectedAgency && (
                        <>
                            <View style={s.resultDivider} />
                            <View style={s.resultRow}>
                                <View style={[s.resultIcon, { backgroundColor: '#FFF0F0' }]}>
                                    <Icon name="remove-circle-outline" size={28} color={C.red} />
                                </View>
                                <View style={s.resultInfo}>
                                    <Text style={s.resultLbl}>خُصم من رصيد {selectedAgency.name}</Text>
                                    <Text style={[s.resultAmt, { color: C.red }]}>
                                        -{numAmount.toLocaleString('ar-MA')} أوقية
                                    </Text>
                                </View>
                            </View>
                        </>
                    )}
                </View>

                <Text style={s.label}>تفاصيل العملية</Text>
                <View style={s.detailCard}>
                    {[
                        { l: 'طريقة التعبئة', v: typeInfo?.label ?? '' },
                        transferType === 'agency'
                            ? { l: 'الوكالة المصدر', v: selectedAgency?.name ?? '' }
                            : transferType === 'external_bank'
                                ? { l: 'البنك الخارجي',  v: EXT_BANKS.find(b=>b.key===selectedExtBank)?.name ?? '—' }
                                : { l: 'المرجع',         v: reference || '—'           },
                        { l: 'المبلغ',       v: `${numAmount.toLocaleString('ar-MA')} أوقية` },
                        { l: 'الوقت',        v: dateStr },
                        { l: 'رقم المرجع',   v: txRef, hi: true },
                    ].map((r: any, i) => (
                        <View key={i} style={[s.detailRow, i > 0 && s.detailDiv]}>
                            <Text style={[s.detailVal, (r.hi ?? false) && { color: accentColor, fontWeight: '800' }]}>{r.v}</Text>
                            <Text style={s.detailLbl}>{r.l}</Text>
                        </View>
                    ))}
                </View>

                <View style={s.bottomBtns}>
                    <TouchableOpacity
                        style={[s.btnPrimary, s.flex1, { backgroundColor: accentColor }]}
                        onPress={() => { setStep(1); setAmount(''); setNote(''); setAgency(null); setReference(''); setType(null); setExtBank(null); }}
                    >
                        <Text style={s.btnTxt}>تعبئة جديدة</Text>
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
    root:    { flex: 1, backgroundColor: C.bg },
    body:    { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll:  { padding: 20, paddingBottom: 40 },
    header:  { backgroundColor: C.orange, paddingTop: 52, paddingBottom: 24, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    headerSuccess: { alignItems: 'center', flexDirection: 'column', paddingBottom: 32 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 70 },
    backTxt: { color: C.white, fontSize: 14 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle:  { color: C.white, fontSize: 20, fontWeight: '800' },
    headerSub:    { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 3 },
    spacer:       { width: 70 },
    spacerBottom: { height: 40 },
    flex1:        { flex: 1 },
    label: { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 10, marginTop: 18 },

    // Types grid
    typesGrid: { gap: 10 },
    typeCard:  { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 2, borderColor: C.border, backgroundColor: C.white, padding: 14, position: 'relative' },
    typeIconBox:  { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    typeLabel:    { fontSize: 15, fontWeight: '800', color: C.textDark },
    typeSub:      { fontSize: 11, color: C.textGray, marginTop: 2 },
    typeCheck:    { position: 'absolute', top: 12, left: 12, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

    // Amount
    amountBox:   { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 14, paddingHorizontal: 16 },
    amountInput: { flex: 1, fontSize: 32, fontWeight: '800', paddingVertical: 14, textAlign: 'right' },
    amountUnit:  { fontSize: 16, fontWeight: '600' },

    // Agencies
    agenciesGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    agencyChip:      { width: '47%', borderRadius: 14, borderWidth: 2, borderColor: C.border, backgroundColor: C.white, padding: 12, alignItems: 'center', gap: 4, position: 'relative' },
    agencyChipSel:   { borderColor: C.orange, backgroundColor: C.orangeLight },
    agencyChipInsuf: { borderColor: '#FFD5D8', backgroundColor: '#FFF5F5', opacity: 0.8 },
    agencyLogo:      { width: 60, height: 36 },
    agencyName:      { fontSize: 12, fontWeight: '600', color: C.textGray },
    agencyBal:       { fontSize: 12, fontWeight: '800', color: C.textDark },
    insufBadge:      { backgroundColor: '#FFE8E8', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    insufTxt:        { fontSize: 9, color: C.red, fontWeight: '700' },
    checkBadge:      { position: 'absolute', top: 8, left: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: C.orange, justifyContent: 'center', alignItems: 'center' },

    // Input
    input:      { backgroundColor: '#F8F9FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: C.textDark, textAlign: 'right' },
    inputMulti: { minHeight: 80, textAlignVertical: 'top' },

    // Info box
    infoBox:  { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, borderWidth: 1, padding: 12, marginTop: 10 },
    infoTxt:  { flex: 1, fontSize: 12, textAlign: 'right', lineHeight: 18 },

    // Summary
    summaryBox: { borderRadius: 14, padding: 16, marginTop: 16, borderWidth: 1 },
    sRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    sDivider:   { height: 1, backgroundColor: C.border },
    sLbl:       { fontSize: 12, color: C.textGray },
    sVal:       { fontSize: 14, fontWeight: '700', color: C.textDark },

    // Type badge
    typeBadge:    { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, alignSelf: 'flex-end', marginBottom: 16 },
    typeBadgeTxt: { fontSize: 14, fontWeight: '700' },

    // Confirm card
    confirmCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 16 },
    cRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
    cDiv:        { borderTopWidth: 1, borderTopColor: C.border },
    cLbl:        { fontSize: 12, color: C.textGray },
    cVal:        { fontSize: 15, fontWeight: '600', color: C.textDark },

    // Warning
    warningBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1 },
    warningTxt: { flex: 1, fontSize: 13, textAlign: 'right', lineHeight: 20 },

    // Result card
    resultCard:    { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 16 },
    resultRow:     { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
    resultDivider: { height: 1, backgroundColor: C.border },
    resultIcon:    { width: 52, height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    resultInfo:    { flex: 1, alignItems: 'flex-end' },
    resultLbl:     { fontSize: 11, color: C.textGray, marginBottom: 4 },
    resultAmt:     { fontSize: 20, fontWeight: '800' },

    // Detail card
    detailCard:  { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 16 },
    detailRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
    detailDiv:   { borderTopWidth: 1, borderTopColor: C.border },
    detailLbl:   { fontSize: 12, color: C.textGray },
    detailVal:   { fontSize: 14, fontWeight: '600', color: C.textDark },

    // Buttons
    btnPrimary:  { borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 12, elevation: 4 },
    btnTxt:      { color: C.white, fontSize: 16, fontWeight: '700' },
    btnWhite:    { backgroundColor: C.white, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: C.border },
    btnWhiteTxt: { color: C.textDark, fontSize: 15, fontWeight: '700' },
    cancelBtn:   { alignItems: 'center', paddingVertical: 12 },
    cancelTxt:   { color: C.textGray, fontSize: 14 },
    bottomBtns:  { flexDirection: 'row', gap: 12 },

    // Success
    successIcon:  { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
    successTitle: { color: C.white, fontSize: 24, fontWeight: '800', marginBottom: 6 },
    successSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
});