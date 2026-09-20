// src/screens/SecurityScreen.tsx — الأمان وكلمة المرور
import React, { useState } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    green: '#00A362', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    red: '#E03030', primary: '#3A63F5',
};

interface Props { navigation: { goBack: () => void }; }

export default function SecurityScreen({ navigation }: Props) {
    const [currentPin, setCurrentPin]   = useState('');
    const [newPin, setNewPin]           = useState('');
    const [confirmPin, setConfirmPin]   = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew]         = useState(false);
    const [loading, setLoading]         = useState(false);

    const handleChangePIN = async () => {
        if (!currentPin || !newPin || !confirmPin) {
            Alert.alert('تنبيه', 'أدخل جميع الحقول'); return;
        }
        if (newPin !== confirmPin) {
            Alert.alert('تنبيه', 'رمز PIN الجديد غير متطابق'); return;
        }
        if (newPin.length < 4) {
            Alert.alert('تنبيه', 'رمز PIN يجب أن يكون 4 أرقام على الأقل'); return;
        }

        setLoading(true);
        const token = getGlobalToken();
        try {
            const res = await fetch('http://infosoft-api.duckdns.org/api/profile/change-pin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ currentPin, newPin }),
            });
            if (res.ok) {
                Alert.alert('✅ نجح', 'تم تغيير رمز PIN بنجاح');
                setCurrentPin(''); setNewPin(''); setConfirmPin('');
            } else {
                const err = await res.json();
                Alert.alert('خطأ', err.message ?? 'رمز PIN الحالي غير صحيح');
            }
        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
        finally { setLoading(false); }
    };

    const SecurityItem: React.FC<{ icon: string; title: string; subtitle: string; value?: boolean }> =
        ({ icon, title, subtitle, value }) => (
            <View style={s.secItem}>
                <View style={s.secLeft}>
                    <View style={[s.secIcon, { backgroundColor: value ? '#E6FAF0' : '#FFF0F0' }]}>
                        <Icon name={icon} size={20} color={value !== false ? C.green : C.red} />
                    </View>
                    <View>
                        <Text style={s.secTitle}>{title}</Text>
                        <Text style={s.secSubtitle}>{subtitle}</Text>
                    </View>
                </View>
                <View style={[s.secBadge, { backgroundColor: value !== false ? '#E6FAF0' : '#FFF0F0' }]}>
                    <Text style={[s.secBadgeTxt, { color: value !== false ? C.green : C.red }]}>
                        {value !== false ? 'مفعّل' : 'غير مفعّل'}
                    </Text>
                </View>
            </View>
        );

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.green} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <Text style={s.headerTitle}>الأمان وكلمة المرور</Text>
                <View style={s.spacer} />
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                {/* Status */}
                <View style={s.card}>
                    <SecurityItem icon="shield-checkmark" title="رمز PIN" subtitle="محمي برمز سري" value={true} />
                    <View style={s.divider} />
                    <SecurityItem icon="finger-print" title="البصمة / Face ID" subtitle="تسجيل دخول بيومتري" value={false} />
                    <View style={s.divider} />
                    <SecurityItem icon="phone-portrait" title="المصادقة الثنائية" subtitle="رمز عبر الهاتف" value={false} />
                </View>

                {/* Change PIN */}
                <Text style={s.sectionTitle}>تغيير رمز PIN</Text>
                <View style={s.card}>
                    {[
                        { label: 'رمز PIN الحالي',    value: currentPin, setter: setCurrentPin, show: showCurrent, toggleShow: () => setShowCurrent(v => !v) },
                        { label: 'رمز PIN الجديد',    value: newPin,     setter: setNewPin,     show: showNew,     toggleShow: () => setShowNew(v => !v)     },
                        { label: 'تأكيد رمز PIN الجديد', value: confirmPin, setter: setConfirmPin, show: showNew, toggleShow: () => setShowNew(v => !v)     },
                    ].map((field, i) => (
                        <View key={i} style={[s.pinField, i > 0 && s.pinFieldBorder]}>
                            <Text style={s.pinLabel}>{field.label}</Text>
                            <View style={s.pinInputWrap}>
                                <TouchableOpacity onPress={field.toggleShow}>
                                    <Icon name={field.show ? 'eye' : 'eye-off'} size={18} color={C.textGray} />
                                </TouchableOpacity>
                                <TextInput
                                    style={s.pinInput}
                                    value={field.value}
                                    onChangeText={field.setter}
                                    secureTextEntry={!field.show}
                                    keyboardType="numeric"
                                    maxLength={6}
                                    placeholder="●●●●"
                                    placeholderTextColor={C.textGray}
                                    textAlign="right"
                                />
                            </View>
                        </View>
                    ))}
                </View>

                <TouchableOpacity
                    style={[s.saveBtn, loading && s.saveBtnOff]}
                    onPress={handleChangePIN}
                    disabled={loading}
                >
                    {loading ? <ActivityIndicator color={C.white} /> : (
                        <>
                            <Icon name="lock-closed" size={18} color={C.white} />
                            <Text style={s.saveTxt}>تحديث رمز PIN</Text>
                        </>
                    )}
                </TouchableOpacity>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.green, paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    backBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 80 },
    backTxt:{ color: C.white, fontSize: 14 },
    headerTitle: { flex: 1, color: C.white, fontSize: 18, fontWeight: '700', textAlign: 'center' },
    spacer: { width: 80 },
    body:   { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },
    sectionTitle: { fontSize: 13, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 10, marginTop: 24 },
    card:   { backgroundColor: C.white, borderRadius: 16, borderWidth: 0.7, borderColor: C.border },
    secItem:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
    secLeft:{ flexDirection: 'row', alignItems: 'center', gap: 12 },
    secIcon:{ width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    secTitle:   { fontSize: 14, fontWeight: '700', color: C.textDark, textAlign: 'right' },
    secSubtitle:{ fontSize: 11, color: C.textGray, marginTop: 2 },
    secBadge:   { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
    secBadgeTxt:{ fontSize: 11, fontWeight: '700' },
    divider:{ height: 0.7, backgroundColor: C.border, marginHorizontal: 16 },
    pinField:      { padding: 16 },
    pinFieldBorder:{ borderTopWidth: 0.7, borderTopColor: C.border },
    pinLabel:      { fontSize: 11, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 8 },
    pinInputWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7F8FC', borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12 },
    pinInput:      { flex: 1, fontSize: 16, color: C.textDark, paddingVertical: 12, textAlign: 'right', letterSpacing: 4 },
    saveBtn:  { backgroundColor: C.green, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, shadowColor: C.green, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginTop: 24 },
    saveBtnOff: { opacity: 0.7 },
    saveTxt:  { color: C.white, fontSize: 16, fontWeight: '700' },
    spacerBottom: { height: 40 },
});