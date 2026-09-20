// src/screens/NotificationsScreen.tsx — إشعارات التنبيهات
import React, { useState } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, Switch,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

const C = {
    orange: '#FF9800', white: '#FFFFFF', bg: '#F7F8FC',
    textDark: '#1E2A45', textGray: '#9AA3BE', border: '#E8ECF5',
    primary: '#3A63F5',
};

interface Props { navigation: { goBack: () => void }; }

interface NotifSetting {
    id: string; label: string; subtitle: string;
    icon: string; iconBg: string; iconColor: string;
    enabled: boolean;
}

export default function NotificationsScreen({ navigation }: Props) {
    const [settings, setSettings] = useState<NotifSetting[]>([
        { id: 'tx',       label: 'المعاملات',       subtitle: 'إشعار عند كل عملية إيداع أو سحب',   icon: 'swap-horizontal',         iconBg: '#EEF0FF', iconColor: C.primary, enabled: true  },
        { id: 'deposit',  label: 'الإيداعات',       subtitle: 'تأكيد كل إيداع ناجح',               icon: 'arrow-down-circle',       iconBg: '#E6FAF0', iconColor: '#00A362', enabled: true  },
        { id: 'withdraw', label: 'السحوبات',        subtitle: 'تأكيد كل سحب ناجح',                 icon: 'arrow-up-circle',         iconBg: '#FFF0F0', iconColor: '#E03030', enabled: true  },
        { id: 'expense',  label: 'المصاريف',        subtitle: 'إشعار عند تسجيل مصروف',             icon: 'cart',                    iconBg: '#F0FFFE', iconColor: '#17C2C2', enabled: false },
        { id: 'report',   label: 'التقارير الشهرية',subtitle: 'تقرير شهري في نهاية كل شهر',        icon: 'bar-chart',               iconBg: '#FFF8F0', iconColor: C.orange,  enabled: true  },
        { id: 'security', label: 'تنبيهات الأمان',  subtitle: 'تسجيل دخول من جهاز جديد',           icon: 'shield-checkmark',        iconBg: '#E6FAF0', iconColor: '#00A362', enabled: true  },
        { id: 'promo',    label: 'العروض والأخبار', subtitle: 'آخر المستجدات والعروض الخاصة',       icon: 'megaphone',               iconBg: '#FFF8F0', iconColor: C.orange,  enabled: false },
    ]);

    const toggle = (id: string) => {
        setSettings(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
    };

    const enabledCount = settings.filter(s => s.enabled).length;

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.orange} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <Text style={s.headerTitle}>إشعارات التنبيهات</Text>
                <View style={s.spacer} />
            </View>

            <ScrollView style={s.body} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                {/* Summary */}
                <View style={s.summaryCard}>
                    <Icon name="notifications" size={32} color={C.orange} />
                    <View style={s.summaryText}>
                        <Text style={s.summaryTitle}>{enabledCount} إشعار مفعّل</Text>
                        <Text style={s.summarySubtitle}>من أصل {settings.length} إشعار متاح</Text>
                    </View>
                </View>

                {/* Settings */}
                <View style={s.card}>
                    {settings.map((item, i) => (
                        <View key={item.id}>
                            {i > 0 && <View style={s.divider} />}
                            <View style={s.notifRow}>
                                <Switch
                                    value={item.enabled}
                                    onValueChange={() => toggle(item.id)}
                                    trackColor={{ false: '#E8ECF5', true: C.orange + '66' }}
                                    thumbColor={item.enabled ? C.orange : '#ccc'}
                                />
                                <View style={s.notifInfo}>
                                    <Text style={s.notifLabel}>{item.label}</Text>
                                    <Text style={s.notifSubtitle}>{item.subtitle}</Text>
                                </View>
                                <View style={[s.notifIcon, { backgroundColor: item.iconBg }]}>
                                    <Icon name={item.icon} size={18} color={item.iconColor} />
                                </View>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Enable All / Disable All */}
                <View style={s.actionRow}>
                    <TouchableOpacity style={s.actionBtnSecondary}
                                      onPress={() => setSettings(prev => prev.map(s => ({ ...s, enabled: false })))}>
                        <Text style={s.actionBtnSecondaryTxt}>إيقاف الكل</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.actionBtn}
                                      onPress={() => setSettings(prev => prev.map(s => ({ ...s, enabled: true })))}>
                        <Icon name="checkmark" size={16} color={C.white} />
                        <Text style={s.actionBtnTxt}>تفعيل الكل</Text>
                    </TouchableOpacity>
                </View>
                <View style={s.spacerBottom} />
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.orange, paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    backBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 80 },
    backTxt:{ color: C.white, fontSize: 14 },
    headerTitle: { flex: 1, color: C.white, fontSize: 18, fontWeight: '700', textAlign: 'center' },
    spacer: { width: 80 },
    body:   { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -12 },
    scroll: { padding: 20, paddingBottom: 40 },

    summaryCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#FFF8F0', borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#FFE0B2' },
    summaryText:    { flex: 1, alignItems: 'flex-end' },
    summaryTitle:   { fontSize: 16, fontWeight: '800', color: C.textDark },
    summarySubtitle:{ fontSize: 12, color: C.textGray, marginTop: 4 },

    card:   { backgroundColor: C.white, borderRadius: 16, borderWidth: 0.7, borderColor: C.border },
    divider:{ height: 0.7, backgroundColor: C.border, marginHorizontal: 16 },

    notifRow:     { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
    notifIcon:    { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    notifInfo:    { flex: 1, alignItems: 'flex-end' },
    notifLabel:   { fontSize: 14, fontWeight: '700', color: C.textDark },
    notifSubtitle:{ fontSize: 11, color: C.textGray, marginTop: 3, textAlign: 'right' },

    actionRow:           { flexDirection: 'row', gap: 12, marginTop: 20 },
    actionBtn:           { flex: 1, backgroundColor: C.orange, borderRadius: 14, paddingVertical: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    actionBtnTxt:        { color: C.white, fontSize: 14, fontWeight: '700' },
    actionBtnSecondary:  { flex: 1, backgroundColor: C.white, borderRadius: 14, paddingVertical: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: C.border },
    actionBtnSecondaryTxt:{ color: C.textGray, fontSize: 14, fontWeight: '600' },
    spacerBottom: { height: 40 },
});