// ============================================================
// src/screens/EditProfileScreen.tsx — تعديل المعلومات الشخصية
// ============================================================
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    StatusBar, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { getGlobalToken } from '../context/AuthContext';

// ── CONFIGURATION BACKEND ────────────────────────────────────
// Utilisation de la même URL de configuration que les autres écrans
const BACKEND_URL = 'http://infosoft-api.duckdns.org';
const API = `${BACKEND_URL}/api`;

const C = {
    primary: '#17C2C2', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    green: '#00A362',
};

interface Props {
    navigation: { goBack: () => void };
}

interface FormState {
    fullName: string; phone: string; email: string;
    city: string; region: string; nationalId: string;
}

export default function EditProfileScreen({ navigation }: Props) {
    const [form, setForm]       = useState<FormState>({ fullName: '', phone: '', email: '', city: '', region: '', nationalId: '' });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving]   = useState(false);

    useEffect(() => {
        const loadProfile = async () => {
            setLoading(true);
            const token = getGlobalToken();
            if (!token) { setLoading(false); return; }
            try {
                const res = await fetch(`${API}/profile`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const data = await res.json();
                    setForm({
                        fullName:   data.fullName   ?? '',
                        phone:      data.phone      ?? '',
                        email:      data.email      ?? '',
                        city:       data.city       ?? '',
                        region:     data.region     ?? '',
                        nationalId: data.nationalId ?? '',
                    });
                }
            } catch { /* ignore */ }
            finally { setLoading(false); }
        };
        void loadProfile();
    }, []);

    const handleSave = async () => {
        if (!form.fullName.trim()) { Alert.alert('تنبيه', 'أدخل الاسم الكامل'); return; }
        setSaving(true);
        const token = getGlobalToken();
        try {
            const res = await fetch(`${API}/profile`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(form),
            });
            if (res.ok) {
                Alert.alert('✅ نجح', 'تم تحديث المعلومات بنجاح');
                navigation.goBack();
            } else {
                Alert.alert('خطأ', 'فشل في الحفظ');
            }
        } catch { Alert.alert('خطأ', 'خطأ في الاتصال'); }
        finally { setSaving(false); }
    };

    const fields: { key: keyof FormState; label: string; icon: string; keyboard?: 'email-address' | 'phone-pad' | 'default' }[] = [
        { key: 'fullName',   label: 'الاسم الكامل',        icon: 'person-outline',   keyboard: 'default' },
        { key: 'phone',      label: 'رقم الهاتف',           icon: 'call-outline',     keyboard: 'phone-pad' },
        { key: 'email',      label: 'البريد الإلكتروني',    icon: 'mail-outline',     keyboard: 'email-address' },
        { key: 'nationalId', label: 'رقم الهوية الوطنية',   icon: 'card-outline',     keyboard: 'default' },
        { key: 'city',       label: 'المدينة',              icon: 'location-outline', keyboard: 'default' },
        { key: 'region',     label: 'المنطقة / الولاية',    icon: 'map-outline',      keyboard: 'default' },
    ];

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <Text style={s.headerTitle}>تعديل المعلومات</Text>
                <View style={s.spacer} />
            </View>

            {loading ? <ActivityIndicator color={C.primary} style={s.loader} /> : (
                <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
                    {/* Avatar */}
                    <View style={s.avatarSection}>
                        <View style={s.avatarWrap}>
                            <Text style={s.avatarTxt}>{form.fullName ? form.fullName[0] : 'م'}</Text>
                        </View>
                        <TouchableOpacity style={s.changePhotoBtn}>
                            <Text style={s.changePhotoTxt}>تغيير الصورة</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Champs */}
                    {fields.map(field => (
                        <View key={field.key} style={s.fieldWrap}>
                            <Text style={s.fieldLabel}>{field.label}</Text>
                            <View style={s.inputWrap}>
                                <TextInput
                                    style={s.input}
                                    value={form[field.key]}
                                    onChangeText={val => setForm(prev => ({ ...prev, [field.key]: val }))}
                                    placeholder={field.label}
                                    placeholderTextColor={C.textGray}
                                    keyboardType={field.keyboard ?? 'default'}
                                    textAlign="right"
                                />
                                <Icon name={field.icon} size={18} color={C.textGray} style={s.inputIcon} />
                            </View>
                        </View>
                    ))}

                    <TouchableOpacity
                        style={[s.saveBtn, saving && s.saveBtnOff]}
                        onPress={handleSave}
                        disabled={saving}
                    >
                        {saving ? <ActivityIndicator color={C.white} /> : (
                            <>
                                <Icon name="checkmark" size={18} color={C.white} />
                                <Text style={s.saveTxt}>حفظ التغييرات</Text>
                            </>
                        )}
                    </TouchableOpacity>
                    <View style={s.spacerBottom} />
                </ScrollView>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.primary, paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    backBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 80 },
    backTxt:{ color: C.white, fontSize: 14 },
    headerTitle: { flex: 1, color: C.white, fontSize: 18, fontWeight: '700', textAlign: 'center' },
    spacer: { width: 80 },
    loader: { marginTop: 60 },
    body:   { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },
    avatarSection: { alignItems: 'center', paddingVertical: 24 },
    avatarWrap:   { width: 80, height: 80, borderRadius: 40, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
    avatarTxt:    { color: C.white, fontSize: 28, fontWeight: '800' },
    changePhotoBtn: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: C.primary },
    changePhotoTxt: { color: C.primary, fontSize: 13, fontWeight: '600' },
    fieldWrap:    { marginBottom: 16 },
    fieldLabel:   { fontSize: 12, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 8 },
    inputWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7F8FC', borderRadius: 14, borderWidth: 1.3, borderColor: C.border, paddingHorizontal: 14 },
    input:        { flex: 1, fontSize: 14, color: C.textDark, paddingVertical: 14, textAlign: 'right' },
    inputIcon:    { marginLeft: 8 },
    saveBtn:      { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8, marginTop: 8 },
    saveBtnOff:   { opacity: 0.7 },
    saveTxt:      { color: C.white, fontSize: 16, fontWeight: '700' },
    spacerBottom: { height: 40 },
});