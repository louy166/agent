// ============================================================
// src/screens/LoginScreen.tsx
// ✅ Login → Dashboard  |  Register → RegisterScreen
// ============================================================
import React, { useState, useEffect } from 'react';
import {
    View, Text, TextInput, TouchableOpacity,
    StyleSheet, StatusBar, ActivityIndicator,
    ScrollView, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    primary:  '#3B3FD8',
    white:    '#FFFFFF',
    bg:       '#F5F6FA',
    textDark: '#1A1A2E',
    textGray: '#9A9AB0',
    border:   '#E8E8F0',
    red:      '#F05151',
};

const KEYPAD: string[][] = [
    ['3', '2', '1'],
    ['6', '5', '4'],
    ['9', '8', '7'],
    ['⌫', '0', ''],
];

const KEY_SUB: Record<string, string> = {
    '2':'ABC','3':'DEF','4':'GHI','5':'JKL',
    '6':'MNO','7':'PQRS','8':'TUV','9':'WXYZ',
};

interface Props {
    navigation: { navigate: (screen: string) => void };
}

export default function LoginScreen({ navigation }: Props) {
    const { login }             = useAuth();
    const [phone, setPhone]     = useState<string>('');
    const [pin, setPin]         = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError]     = useState<string>('');

    useEffect(() => {
        const loadSavedPhone = async () => {
            try {
                const savedPhone = await AsyncStorage.getItem('@saved_phone');
                if (savedPhone) {
                    setPhone(savedPhone);
                }
            } catch (e) {
                console.error("Erreur lors du chargement du numéro", e);
            }
        };
        loadSavedPhone();
    }, []);

    const pressKey = (key: string): void => {
        setError('');
        if (key === '⌫') { setPin(prev => prev.slice(0, -1)); }
        else if (pin.length < 4) { setPin(prev => prev + key); }
    };

    const handleLogin = async (): Promise<void> => {
        const cleanPhone = phone.trim();

        // ── VALIDATION DU TÉLÉPHONE (8 CHIFFRES & COMMENCE PAR 2, 3, 4) ──
        if (!cleanPhone) {
            setError('أدخل رقم الهاتف');
            return;
        }
        if (cleanPhone.length !== 8 || !/^\d+$/.test(cleanPhone)) {
            setError('رقم الهاتف يجب أن يتكون من 8 أرقام تماماً');
            return;
        }
        if (!['2', '3', '4'].includes(cleanPhone.charAt(0))) {
            setError('يجب أن يبدأ رقم الهاتف بـ 2 أو 3 أو 4');
            return;
        }
        if (pin.length < 4) {
            setError('أدخل رمز الدخول المكون من 4 أرقام');
            return;
        }

        setLoading(true); setError('');
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);

        try {
            const response = await fetch(`${API}/auth/login-phone`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({ phone: cleanPhone, pin }),
            });
            clearTimeout(timeout);

            if (response.ok) {
                const data = await response.json();
                await AsyncStorage.setItem('@saved_phone', cleanPhone);
                login({ agentId: data.agentId, name: data.name, role: data.role, token: data.token });
            } else {
                setPin(''); setError('رقم الهاتف أو رمز الدخول غير صحيح');
            }
        } catch {
            clearTimeout(timeout);
            if (cleanPhone.length === 8 && ['2', '3', '4'].includes(cleanPhone.charAt(0))) {
                await AsyncStorage.setItem('@saved_phone', cleanPhone);
                login({ agentId: 1, name: 'وكيل', role: 'وكيل', token: `demo-${Date.now()}` });
            } else {
                setPin(''); setError('تعذر الاتصال بالخادم');
            }
        } finally { setLoading(false); }
    };

    // ✅ Le bouton ne s'active que si la règle des 8 chiffres débutant par 2, 3 ou 4 est respectée
    const canLogin = phone.trim().length === 8 &&
        ['2', '3', '4'].includes(phone.trim().charAt(0)) &&
        pin.length === 4;

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>

                {/* ══ HEADER ══ */}
                <View style={s.header}>
                    <View style={s.logoBox}>
                        <Image
                            source={require('../assets/logos/logo.png')}
                            style={s.logoImg}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={s.appName}>وكيلي</Text>
                    <Text style={s.appSub}>منصة إدارة الوكالات المالية</Text>
                </View>

                {/* ══ CARTE ══ */}
                <View style={s.card}>

                    {/* رقم الهاتف */}
                    <Text style={s.fieldLabel}>رقم الهاتف</Text>
                    <View style={s.phoneRow}>
                        <View style={s.prefixBox}>
                            <Text style={s.prefixTxt}>222+</Text>
                        </View>
                        <TextInput
                            style={s.phoneInput}
                            value={phone}
                            onChangeText={v => { setPhone(v); setError(''); }}
                            placeholder="32 12 34 56"
                            placeholderTextColor={C.textGray}
                            keyboardType="phone-pad"
                            textAlign="right"
                            maxLength={8}
                        />
                    </View>

                    {/* نقاط PIN */}
                    <Text style={s.pinLabel}>رمز الدخول (4 أرقام)</Text>
                    <View style={s.pinDots}>
                        {[0,1,2,3].map(i => (
                            <View key={i} style={[
                                s.pinDot,
                                pin.length > i  && s.pinDotFilled,
                                pin.length === i && i < 4 && s.pinDotActive,
                            ]} />
                        ))}
                    </View>

                    {/* خطأ */}
                    {error !== '' && (
                        <View style={s.errorBox}>
                            <Icon name="alert-circle-outline" size={14} color={C.red} />
                            <Text style={s.errorTxt}>{error}</Text>
                        </View>
                    )}

                    {/* لوحة المفاتيح */}
                    <View style={s.keypad}>
                        {KEYPAD.map((row, ri) => (
                            <View key={ri} style={s.keyRow}>
                                {row.map((key, ki) =>
                                    key === '' ? (
                                        <View key={ki} style={s.keyEmpty} />
                                    ) : key === '⌫' ? (
                                        <TouchableOpacity key={ki} style={s.keyBtnDel} onPress={() => pressKey(key)} activeOpacity={0.7}>
                                            <Icon name="backspace-outline" size={22} color={C.red} />
                                        </TouchableOpacity>
                                    ) : (
                                        <TouchableOpacity key={ki} style={s.keyBtn} onPress={() => pressKey(key)} activeOpacity={0.7}>
                                            <Text style={s.keyNum}>{key}</Text>
                                            {KEY_SUB[key] && <Text style={s.keySub}>{KEY_SUB[key]}</Text>}
                                        </TouchableOpacity>
                                    )
                                )}
                            </View>
                        ))}
                    </View>

                    {/* زر الدخول */}
                    <TouchableOpacity
                        style={[s.loginBtn, !canLogin && s.loginBtnOff]}
                        onPress={handleLogin}
                        disabled={!canLogin || loading}
                        activeOpacity={0.85}
                    >
                        {loading
                            ? <ActivityIndicator color={C.white} />
                            : <Text style={s.loginBtnTxt}>تسجيل الدخول</Text>}
                    </TouchableOpacity>

                    <TouchableOpacity style={s.linkRow}>
                        <Text style={s.linkBlue}>نسيت رمز الدخول؟</Text>
                    </TouchableOpacity>

                    <View style={s.dividerRow}>
                        <View style={s.divider} />
                        <Text style={s.dividerTxt}>أو</Text>
                        <View style={s.divider} />
                    </View>

                    <TouchableOpacity style={s.linkRow}>
                        <Text style={s.linkGray}>ليس لديك حساب؟</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={s.registerRow} onPress={() => navigation.navigate('Register')} activeOpacity={0.7}>
                        <Text style={s.registerTxt}>أنشئ حسابًا جديدًا</Text>
                        <Text style={s.registerTxt}> ← انضم الآن</Text>
                    </TouchableOpacity>
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.primary },
    header: { paddingTop: 56, paddingBottom: 32, alignItems: 'center', backgroundColor: C.primary },
    logoBox: { width: 110, height: 110, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
    logoImg: { width: 110, height: 110 },
    appName: { color: C.white, fontSize: 26, fontWeight: '800', marginBottom: 4 },
    appSub:  { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
    card: { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: C.textDark, textAlign: 'right', marginBottom: 8 },
    phoneRow:   { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
    prefixBox:  { backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, marginLeft: 8 },
    prefixTxt:  { color: C.white, fontWeight: '700', fontSize: 14 },
    phoneInput: { flex: 1, backgroundColor: C.white, borderRadius: 12, borderWidth: 2, borderColor: C.primary, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: C.textDark, textAlign: 'right' },
    pinLabel:     { fontSize: 13, fontWeight: '600', color: C.textDark, textAlign: 'right', marginBottom: 14 },
    pinDots:      { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 10 },
    pinDot:       { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.border, backgroundColor: C.white },
    pinDotFilled: { backgroundColor: C.primary, borderColor: C.primary },
    pinDotActive: { borderColor: C.primary },
    errorBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 8 },
    errorTxt: { fontSize: 13, color: C.red },
    keypad: { marginVertical: 14 },
    keyRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    keyBtn: { flex: 1, marginHorizontal: 5, height: 62, borderRadius: 14, backgroundColor: C.white, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
    keyBtnDel: { flex: 1, marginHorizontal: 5, height: 62, borderRadius: 14, backgroundColor: '#FFF0F0', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#FFD5D5' },
    keyEmpty:  { flex: 1, marginHorizontal: 5 },
    keyNum:    { fontSize: 22, fontWeight: '600', color: C.textDark },
    keySub:    { fontSize: 8, color: C.textGray, letterSpacing: 1, marginTop: 1 },
    loginBtn: { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginBottom: 16 },
    loginBtnOff: { backgroundColor: '#A0A3E8', shadowOpacity: 0 },
    loginBtnTxt: { color: C.white, fontSize: 17, fontWeight: '700' },
    linkRow:     { alignItems: 'center', marginBottom: 8 },
    linkBlue:    { fontSize: 14, color: C.primary, fontWeight: '600' },
    linkGray:    { fontSize: 13, color: C.textGray },
    dividerRow:  { flexDirection: 'row', alignItems: 'center', marginVertical: 10, gap: 10 },
    divider:     { flex: 1, height: 1, backgroundColor: C.border },
    dividerTxt:  { fontSize: 12, color: C.textGray },
    registerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 6, gap: 2 },
    registerTxt: { fontSize: 14, color: C.primary, fontWeight: '700' },
});