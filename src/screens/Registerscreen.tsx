import React, { useState } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, TextInput, Image,
    KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';

const API = 'http://infosoft-api.duckdns.org';

const C = {
    primary: '#1DB954', white: '#FFFFFF', bg: '#F7F8FA',
    textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#E8E8F0', green: '#1DB954', red: '#F05151',
    infoBg: '#F0FDF4', infoBorder: '#BBF7D0',
    errorBg: '#FFF0F0', errorBorder: '#FFD0D0',
};

const LOGOS = {
    bankily: require('../assets/logos/bankily.png'),
    sedad:   require('../assets/logos/sedad.png'),
    moov:    require('../assets/logos/moov.png'),
    masrvi:  require('../assets/logos/masrvi.png'),
    bimbank: require('../assets/logos/bimbank.png'),
    amanty:  require('../assets/logos/amanty.png'),
    click:   require('../assets/logos/click.png'),
};

interface AgencyOption { id: string; name: string; logo: ReturnType<typeof require>; }
interface FormState {
    fullName: string; phone: string; email: string;
    nationalId: string; city: string; region: string;
    agencies: string[]; pin: string;
}
interface FormErrors {
    fullName: string; phone: string; city: string;
    region: string; agencies: string; pin: string;
}
interface FieldProps {
    label: string; value: string;
    onChangeText: (v: string) => void;
    placeholder?: string;
    keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric';
    secure?: boolean; prefix?: string;
    error?: string;
}

const AGENCIES: AgencyOption[] = [
    { id: '1', name: 'مصرفي',    logo: LOGOS.masrvi  },
    { id: '2', name: 'بنكيلي',   logo: LOGOS.bankily },
    { id: '3', name: 'موف موني', logo: LOGOS.moov    },
    { id: '4', name: 'السداد',   logo: LOGOS.sedad   },
    { id: '5', name: 'بيم بنك',  logo: LOGOS.bimbank },
    { id: '6', name: 'أمانتي',   logo: LOGOS.amanty  },
    { id: '7', name: 'كليك',     logo: LOGOS.click   },
];

const StepIndicator: React.FC<{ current: number }> = ({ current }) => (
    <View style={s.stepRow}>
        {[1, 2, 3].map((n, i) => (
            <React.Fragment key={n}>
                <View style={[s.stepCircle, current > n && s.stepDone, current === n && s.stepActive, current < n && s.stepPending]}>
                    {current > n
                        ? <Icon name="checkmark" size={14} color={C.white} />
                        : <Text style={[s.stepNum, current === n && s.stepNumActive]}>{n}</Text>}
                </View>
                {i < 2 && <View style={[s.stepLine, current > n && s.stepLineDone]} />}
            </React.Fragment>
        ))}
    </View>
);

const Field: React.FC<FieldProps> = ({ label, value, onChangeText, placeholder, keyboardType = 'default', secure = false, prefix, error }) => (
    <View style={s.fieldWrap}>
        <Text style={s.fieldLabel}>{label}</Text>
        <View style={s.inputRow}>
            {prefix ? <View style={s.prefixBox}><Text style={s.prefixTxt}>{prefix}</Text></View> : null}
            <TextInput
                style={[
                    prefix ? [s.input, s.inputWithPrefix] : s.input,
                    error ? s.inputError : null,
                ]}
                value={value} onChangeText={onChangeText}
                placeholder={placeholder} placeholderTextColor={C.textGray}
                keyboardType={keyboardType} secureTextEntry={secure} textAlign="right"
            />
        </View>
        {error ? (
            <View style={s.errorRow}>
                <Icon name="alert-circle-outline" size={13} color={C.red} />
                <Text style={s.errorTxt}>{error}</Text>
            </View>
        ) : null}
    </View>
);

interface RegisterProps {
    navigation?: { navigate: (s: string) => void; replace: (s: string) => void };
}

export default function RegisterScreen({ navigation }: RegisterProps) {
    const { login }             = useAuth();
    const [step, setStep]       = useState<number>(1);
    const [loading, setLoading] = useState<boolean>(false);
    const [form, setForm]       = useState<FormState>({
        fullName: '', phone: '', email: '',
        nationalId: '', city: '', region: '',
        agencies: ['1', '2', '3'], pin: '',
    });

    const [errors, setErrors] = useState<FormErrors>({
        fullName: '', phone: '', city: '', region: '', agencies: '', pin: '',
    });

    const clearError = (key: keyof FormErrors) =>
        setErrors(prev => ({ ...prev, [key]: '' }));

    const set = (key: keyof FormState) => (val: string): void => {
        setForm(prev => ({ ...prev, [key]: val }));
        if (key in errors) { clearError(key as keyof FormErrors); }
    };

    const toggleAgency = (id: string): void => {
        setForm(prev => ({
            ...prev,
            agencies: prev.agencies.includes(id)
                ? prev.agencies.filter(a => a !== id)
                : [...prev.agencies, id],
        }));
        clearError('agencies');
    };

    const pressPin = (digit: string): void => {
        if (digit === '⌫') { setForm(prev => ({ ...prev, pin: prev.pin.slice(0, -1) })); }
        else if (form.pin.length < 4) {
            setForm(prev => ({ ...prev, pin: prev.pin + digit }));
            clearError('pin');
        }
    };

    const validateStep1 = (): boolean => {
        const newErrors: FormErrors = { fullName: '', phone: '', city: '', region: '', agencies: '', pin: '' };
        let valid = true;

        if (!form.fullName || form.fullName.trim().length < 3) {
            newErrors.fullName = 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل)';
            valid = false;
        }

        // ── VALIDATION DU TÉLÉPHONE (8 CHIFFRES & COMMENCE PAR 2, 3, 4) ──
        const cleanPhone = form.phone.trim();
        if (!cleanPhone) {
            newErrors.phone = 'يرجى إدخال رقم الهاتف';
            valid = false;
        } else if (cleanPhone.length !== 8 || !/^\d+$/.test(cleanPhone)) {
            newErrors.phone = 'رقم الهاتف يجب أن يتكون من 8 أرقام تماماً';
            valid = false;
        } else if (!['2', '3', '4'].includes(cleanPhone.charAt(0))) {
            newErrors.phone = 'يجب أن يبدأ رقم الهاتف بـ 2 أو 3 أو 4';
            valid = false;
        }

        if (!form.city || form.city.trim().length < 2) {
            newErrors.city = 'يرجى إدخال اسم المدينة';
            valid = false;
        }
        if (!form.region || form.region.trim().length < 2) {
            newErrors.region = 'يرجى إدخال المنطقة أو الولاية';
            valid = false;
        }
        setErrors(newErrors);
        return valid;
    };

    const validateStep2 = (): boolean => {
        const newErrors: FormErrors = { fullName: '', phone: '', city: '', region: '', agencies: '', pin: '' };
        let valid = true;

        if (form.agencies.length === 0) {
            newErrors.agencies = 'يجب اختيار وكالة واحدة على الأقل';
            valid = false;
        }
        if (!form.pin || form.pin.length !== 4) {
            newErrors.pin = 'رمز الدخول يجب أن يكون 4 أرقام';
            valid = false;
        }
        setErrors(newErrors);
        return valid;
    };

    const isStep2Valid = form.agencies.length > 0 && form.pin.length === 4;

    const handleCreateAccount = async (): Promise<void> => {
        setLoading(true);
        const controller = new AbortController();
        const timeout    = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(`${API}/api/auth/register`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                signal:  controller.signal,
                body: JSON.stringify({
                    fullName:   form.fullName.trim(),
                    phone:      form.phone.trim(),
                    email:      form.email.trim() || null,
                    nationalId: form.nationalId.trim() || null,
                    city:       form.city.trim(),
                    region:     form.region.trim(),
                    pin:        form.pin,
                    agencyIds:  form.agencies.map(Number),
                }),
            });
            clearTimeout(timeout);

            if (response.ok) {
                const data = await response.json();
                login({ agentId: data.agentId, name: data.name, role: data.role, token: data.token }, true);
            } else {
                const errText = await response.text().catch(() => '');
                let msg = `فشل إنشاء الحساب (${response.status})`;
                if (response.status === 400) {
                    try {
                        const errData = JSON.parse(errText);
                        const m = errData.message || '';
                        if (m.toLowerCase().includes('duplicate entry')) {
                            const match = m.match(/Duplicate entry '([^']*)'/);
                            const dupVal = match ? match[1] : '';
                            if (dupVal.includes('@')) {
                                msg = 'البريد الإلكتروني مسجل مسبقاً. استخدم بريداً آخر.';
                            } else if (/^\d+$/.test(dupVal) && dupVal.length >= 6) {
                                msg = 'رقم الهاتف مسجل مسبقاً. استخدم رقماً آخر أو سجّل الدخول.';
                            } else {
                                msg = 'بعض البيانات مكررة. تحقق من رقم الهاتف أو البريد الإلكتروني.';
                            }
                        } else {
                            msg = m || 'البيانات المدخلة غير صحيحة. تحقق من جميع الحقول.';
                        }
                    } catch { msg = errText || msg; }
                } else if (response.status === 409) {
                    msg = 'الحساب موجود مسبقاً. يرجى تسجيل الدخول.';
                } else if (response.status >= 500) {
                    msg = 'خطأ في الخادم. يرجى المحاولة مرة أخرى لاحقاً.';
                }
                Alert.alert('❌ فشل إنشاء الحساب', msg);
            }
        } catch (err: unknown) {
            clearTimeout(timeout);
            const msg = err instanceof Error ? err.message : 'خطأ في الاتصال';
            Alert.alert('❌ خطأ في الاتصال', msg.includes('abort') ? 'انتهت مهلة الاتصال. تحقق من الإنترنت.' : msg);
        } finally {
            setLoading(false);
        }
    };

    const titles = [
        { title: 'المعلومات الشخصية',    sub: 'أدخل بياناتك الشخصية'        },
        { title: 'الوكالات ورمز الدخول', sub: 'اختر وكالاتك وضع رمز PIN'    },
        { title: 'المراجعة والتأكيد',    sub: 'تحقق من بياناتك قبل الإنشاء' },
    ];
    const keypadRows: string[][] = [['3','2','1'],['6','5','4'],['9','8','7'],['⌫','0','']];

    return (
        <KeyboardAvoidingView style={s.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={s.root}>
                <StatusBar barStyle="light-content" backgroundColor={C.primary} />
                <View style={s.header}>
                    <StepIndicator current={step} />
                    <Text style={s.headerTitle}>{titles[step - 1].title}</Text>
                    <Text style={s.headerSub}>{titles[step - 1].sub}</Text>
                    <View style={s.progressWrap}>
                        <View style={s.progressTrack}>
                            <View style={[s.progressFill, step === 1 && s.prog33, step === 2 && s.prog66, step === 3 && s.prog100]} />
                        </View>
                        <View style={s.progressLabels}>
                            <Text style={s.progressLabel}>الخطوة {step} من 3</Text>
                            <Text style={s.progressLabel}>{titles[step - 1].title}</Text>
                        </View>
                    </View>
                </View>

                <View style={s.body}>
                    {/* ÉTAPE 1 */}
                    {step === 1 && (
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
                            <Text style={s.sectionLabel}>البيانات الشخصية</Text>
                            <Field label="الاسم الكامل" value={form.fullName} onChangeText={set('fullName')}
                                   placeholder="محمد أمين ولد سيدي" error={errors.fullName} />
                            <Field label="رقم الهاتف" value={form.phone} onChangeText={set('phone')}
                                   placeholder="22 31 44 78" keyboardType="phone-pad" prefix="+222" error={errors.phone} />
                            <Field label="البريد الإلكتروني" value={form.email} onChangeText={set('email')}
                                   placeholder="med@example.com" keyboardType="email-address" />
                            <Field label="رقم الهوية الوطنية (اختياري)" value={form.nationalId} onChangeText={set('nationalId')}
                                   placeholder="اختياري — أدخل رقم هويتك..." />
                            <Text style={s.sectionLabel}>العنوان</Text>
                            <Field label="المدينة" value={form.city} onChangeText={set('city')}
                                   placeholder="نواكشوط" error={errors.city} />
                            <Field label="المنطقة" value={form.region} onChangeText={set('region')}
                                   placeholder="تيارت" error={errors.region} />
                            <View style={s.infoBox}>
                                <Icon name="shield-checkmark-outline" size={16} color={C.green} />
                                <Text style={s.infoTxt}>ستستخدم هذه المعلومات فقط للتحقق من هويتك والتواصل معك.</Text>
                            </View>
                            <TouchableOpacity style={s.btnPrimary} onPress={() => { if (validateStep1()) { setStep(2); } }}>
                                <Text style={s.btnTxt}>التالي — الخطوة 2</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    )}

                    {/* ÉTAPE 2 */}
                    {step === 2 && (
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
                            <Text style={s.sectionLabel}>اختر وكالاتك ({form.agencies.length}/{AGENCIES.length} مختارة)</Text>
                            <TouchableOpacity
                                style={s.selectAllBtn}
                                onPress={() => setForm(prev => ({
                                    ...prev,
                                    agencies: prev.agencies.length === AGENCIES.length ? [] : AGENCIES.map(a => a.id),
                                }))}>
                                <Icon name={form.agencies.length === AGENCIES.length ? 'close-circle-outline' : 'checkmark-done-outline'} size={16} color={C.primary} />
                                <Text style={s.selectAllTxt}>{form.agencies.length === AGENCIES.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}</Text>
                            </TouchableOpacity>

                            <View style={s.agenciesGrid}>
                                {AGENCIES.map((ag: AgencyOption) => {
                                    const sel = form.agencies.includes(ag.id);
                                    return (
                                        <TouchableOpacity key={ag.id}
                                                          style={[s.agencyItem, sel && s.agencyItemSel, !!errors.agencies && !sel && s.agencyItemError]}
                                                          onPress={() => toggleAgency(ag.id)}>
                                            <View style={[s.agencyCheck, sel && s.agencyCheckSel]}>
                                                {sel && <Icon name="checkmark" size={12} color={C.white} />}
                                            </View>
                                            <Image source={ag.logo} style={s.agencyLogo} resizeMode="contain" />
                                            <Text style={[s.agencyName, sel && s.agencyNameSel]}>{ag.name}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {errors.agencies ? (
                                <View style={s.errorBox}>
                                    <Icon name="alert-circle-outline" size={14} color={C.red} />
                                    <Text style={s.errorBoxTxt}>{errors.agencies}</Text>
                                </View>
                            ) : null}

                            <Text style={s.sectionLabel}>أنشئ رمز الدخول السري (4 أرقام)</Text>
                            <View style={s.pinDots}>
                                {[0,1,2,3].map(i => <View key={i} style={[s.pinDot, form.pin.length > i && s.pinDotFilled]} />)}
                            </View>

                            {errors.pin ? (
                                <View style={s.errorBox}>
                                    <Icon name="alert-circle-outline" size={14} color={C.red} />
                                    <Text style={s.errorBoxTxt}>{errors.pin}</Text>
                                </View>
                            ) : null}

                            <View style={s.keypad}>
                                {keypadRows.map((row, ri) => (
                                    <View key={ri} style={s.keyRow}>
                                        {row.map((key, ki) =>
                                            key === '' ? <View key={ki} style={s.keyEmpty} /> : (
                                                <TouchableOpacity key={ki} style={[s.keyBtn, key === '⌫' && s.keyBtnDel]} onPress={() => pressPin(key)}>
                                                    {key === '⌫' ? <Icon name="backspace-outline" size={20} color={C.red} /> : <Text style={s.keyNum}>{key}</Text>}
                                                </TouchableOpacity>
                                            )
                                        )}
                                    </View>
                                ))}
                            </View>

                            <TouchableOpacity style={[s.btnPrimary, !isStep2Valid && s.btnDisabled]}
                                              onPress={() => { if (validateStep2()) { setStep(3); } }}
                                              disabled={!isStep2Valid}>
                                <Text style={s.btnTxt}>التالي — المراجعة والتأكيد</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={s.linkBtn} onPress={() => setStep(1)}>
                                <Text style={s.linkGreen}>← رجوع للخطوة 1</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    )}

                    {/* ÉTAPE 3 */}
                    {step === 3 && (
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
                            <Text style={s.sectionLabel}>ملخص البيانات</Text>
                            <View style={s.summaryCard}>
                                {[
                                    { label: 'الاسم الكامل',      value: form.fullName || '—'             },
                                    { label: 'رقم الهاتف',        value: `+222 ${form.phone}`             },
                                    { label: 'البريد الإلكتروني', value: form.email || '—'                },
                                    { label: 'رقم الهوية',        value: form.nationalId || '—'           },
                                    { label: 'المدينة',            value: `${form.city} — ${form.region}` },
                                ].map((row, i) => (
                                    <View key={i} style={[s.summaryRow, i > 0 && s.summaryBorder]}>
                                        <Text style={s.summaryValue}>{row.value}</Text>
                                        <Text style={s.summaryLabel}>{row.label}</Text>
                                    </View>
                                ))}
                            </View>

                            <Text style={s.sectionLabel}>الوكالات المختارة ({form.agencies.length})</Text>
                            <View style={s.selectedAgencies}>
                                {AGENCIES.filter(a => form.agencies.includes(a.id)).map(ag => (
                                    <View key={ag.id} style={s.selectedItem}>
                                        <Image source={ag.logo} style={s.selectedLogo} resizeMode="contain" />
                                        <Text style={s.selectedName}>{ag.name}</Text>
                                        <Icon name="checkmark-circle" size={16} color={C.green} />
                                    </View>
                                ))}
                            </View>

                            <Text style={s.sectionLabel}>رمز الدخول</Text>
                            <View style={s.pinReviewRow}>
                                <TouchableOpacity onPress={() => setStep(2)}>
                                    <Text style={s.linkGreen}>تغيير</Text>
                                </TouchableOpacity>
                                <View style={s.pinDotsMini}>
                                    {[0,1,2,3].map(i => <View key={i} style={s.pinDotMini} />)}
                                </View>
                                <Text style={s.pinHiddenLabel}>رمز PIN محفوظ</Text>
                            </View>

                            <View style={s.privacyBox}>
                                <Icon name="lock-closed-outline" size={14} color={C.textGray} />
                                <Text style={s.privacyTxt}>بياناتك محمية ومشفرة. لن نشاركها مع أي طرف آخر.</Text>
                            </View>

                            <TouchableOpacity style={[s.btnPrimary, loading && s.btnDisabled]} onPress={handleCreateAccount} disabled={loading}>
                                {loading ? <ActivityIndicator color={C.white} /> : <>
                                    <Icon name="checkmark-circle-outline" size={18} color={C.white} />
                                    <Text style={s.btnTxt}>  إنشاء الحساب الآن</Text>
                                </>}
                            </TouchableOpacity>

                            <TouchableOpacity style={s.linkBtn} onPress={() => setStep(1)}>
                                <Text style={s.linkGreen}>← تعديل البيانات</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    )}
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}

const s = StyleSheet.create({
    flex1: { flex: 1 },
    root:  { flex: 1, backgroundColor: C.bg },
    header:{ backgroundColor: C.primary, paddingTop: 52, paddingHorizontal: 24, paddingBottom: 24 },
    body:  { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll:{ padding: 24, paddingBottom: 40 },
    stepRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    stepCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    stepActive: { backgroundColor: C.white },
    stepDone:   { backgroundColor: 'rgba(255,255,255,0.35)', borderWidth: 2, borderColor: C.white },
    stepPending:{ backgroundColor: 'rgba(255,255,255,0.2)' },
    stepNum:    { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
    stepNumActive: { color: C.primary },
    stepLine:     { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 6 },
    stepLineDone: { backgroundColor: C.white },
    headerTitle:    { color: C.white, fontSize: 22, fontWeight: '800', textAlign: 'center' },
    headerSub:      { color: 'rgba(255,255,255,0.8)', fontSize: 13, textAlign: 'center', marginTop: 4 },
    progressWrap:   { marginTop: 16 },
    progressTrack:  { height: 4, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 2, overflow: 'hidden' },
    progressFill:   { height: 4, backgroundColor: C.white, borderRadius: 2 },
    prog33:  { width: '33%' },
    prog66:  { width: '66%' },
    prog100: { width: '100%' },
    progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    progressLabel:  { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
    sectionLabel: { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 12, marginTop: 8 },
    fieldWrap:    { marginBottom: 16 },
    fieldLabel:   { fontSize: 13, color: C.textDark, fontWeight: '600', textAlign: 'right', marginBottom: 6 },
    inputRow:     { flexDirection: 'row', alignItems: 'center' },
    input:        { flex: 1, backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: C.textDark, textAlign: 'right' },
    inputWithPrefix: { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
    inputError:   { borderColor: C.red, backgroundColor: '#FFF8F8' },
    prefixBox:    { backgroundColor: '#F0F0F8', borderWidth: 1, borderColor: C.border, borderTopLeftRadius: 12, borderBottomLeftRadius: 12, paddingHorizontal: 12, paddingVertical: 13, borderRightWidth: 0 },
    prefixTxt:    { fontSize: 14, color: C.textDark, fontWeight: '600' },
    errorRow:     { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
    errorTxt:     { fontSize: 12, color: C.red, textAlign: 'right', flex: 1 },
    errorBox:     { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.errorBg, borderRadius: 10, borderWidth: 1, borderColor: C.errorBorder, padding: 10, marginBottom: 12 },
    errorBoxTxt:  { fontSize: 13, color: C.red, textAlign: 'right', flex: 1 },
    agencyItemError: { borderColor: '#FFD0D0' },
    infoBox:  { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: C.infoBg, borderRadius: 12, borderWidth: 1, borderColor: C.infoBorder, padding: 14, marginVertical: 16, gap: 8 },
    infoTxt:  { flex: 1, fontSize: 12, color: '#166534', textAlign: 'right', lineHeight: 18 },
    selectAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginBottom: 12 },
    selectAllTxt: { fontSize: 13, color: C.primary, fontWeight: '700' },
    agenciesGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
    agencyItem:     { width: '47%', borderRadius: 14, borderWidth: 2, borderColor: C.border, backgroundColor: C.white, padding: 14, alignItems: 'center', position: 'relative' },
    agencyItemSel:  { borderColor: C.primary, backgroundColor: '#F0FDF4' },
    agencyCheck:    { position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.border, justifyContent: 'center', alignItems: 'center', backgroundColor: C.white },
    agencyCheckSel: { backgroundColor: C.primary, borderColor: C.primary },
    agencyLogo:     { width: 56, height: 36, marginBottom: 8 },
    agencyName:     { fontSize: 13, fontWeight: '600', color: C.textDark },
    agencyNameSel:  { color: C.primary },
    pinDots:      { flexDirection: 'row', justifyContent: 'center', gap: 16, marginVertical: 20 },
    pinDot:       { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.border, backgroundColor: C.white },
    pinDotFilled: { backgroundColor: C.primary, borderColor: C.primary },
    keypad:    { marginBottom: 24 },
    keyRow:    { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
    keyBtn:    { flex: 1, marginHorizontal: 8, height: 60, borderRadius: 14, backgroundColor: C.white, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
    keyBtnDel: { backgroundColor: '#FFF0F0' },
    keyEmpty:  { flex: 1, marginHorizontal: 8 },
    keyNum:    { fontSize: 20, fontWeight: '600', color: C.textDark },
    summaryCard:   { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 20 },
    summaryRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
    summaryBorder: { borderTopWidth: 1, borderTopColor: C.border },
    summaryLabel:  { fontSize: 12, color: C.textGray },
    summaryValue:  { fontSize: 14, fontWeight: '600', color: C.textDark, flex: 1, textAlign: 'right', marginRight: 12 },
    selectedAgencies: { flexDirection: 'row', gap: 10, marginBottom: 20, flexWrap: 'wrap' },
    selectedItem:     { alignItems: 'center', backgroundColor: '#F0FDF4', borderRadius: 14, padding: 12, minWidth: 80 },
    selectedLogo:     { width: 44, height: 28, marginBottom: 6 },
    selectedName:     { fontSize: 11, fontWeight: '600', color: C.textDark, marginBottom: 4 },
    pinReviewRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 16 },
    pinHiddenLabel: { fontSize: 13, color: C.textGray, flex: 1, textAlign: 'right' },
    pinDotsMini:    { flexDirection: 'row', gap: 6, marginHorizontal: 12 },
    pinDotMini:     { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary },
    privacyBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8F8FF', borderRadius: 12, padding: 12, marginBottom: 20, gap: 6 },
    privacyTxt: { flex: 1, fontSize: 11, color: C.textGray, textAlign: 'right', lineHeight: 16 },
    btnPrimary:  { backgroundColor: C.primary, borderRadius: 16, padding: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8, marginBottom: 16 },
    btnDisabled: { opacity: 0.7 },
    btnTxt:      { color: C.white, fontSize: 16, fontWeight: '700' },
    linkBtn:     { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 8 },
    linkGreen:   { fontSize: 14, color: C.primary, fontWeight: '700' },
});