// src/screens/ProfileScreen.tsx — الملف
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { getGlobalToken } from '../context/AuthContext';

const C = {
    primary:  '#3A63F5',
    white:    '#FFFFFF',
    bg:       '#F7F8FC',
    textDark: '#1E2A45',
    textGray: '#9AA3BE',
    border:   '#E8ECF5',
    green:    '#00A362',
    red:      '#E03030',
    orange:   '#FF9800',
};

interface ProfileData {
    fullName:    string;
    phone:       string;
    email:       string;
    nationalId:  string;
    city:        string;
    region:      string;
    role:        string;
    agentCode:   string;
    totalBalance: number;
    transactionCount: number;
    agencyCount: number;
}

interface MenuItemProps {
    icon: string;
    iconBg: string;
    iconColor: string;
    label: string;
    onPress?: () => void;
    danger?: boolean;
}

const MenuItem: React.FC<MenuItemProps> = ({ icon, iconBg, iconColor, label, onPress, danger }) => (
    <TouchableOpacity style={s.menuItem} onPress={onPress} activeOpacity={0.7}>
        <Icon name="chevron-back" size={16} color={C.textGray} />
        <Text style={[s.menuLabel, danger && s.menuLabelDanger]}>{label}</Text>
        <View style={[s.menuIcon, { backgroundColor: iconBg }]}>
            <Icon name={icon} size={18} color={iconColor} />
        </View>
    </TouchableOpacity>
);

interface Props {
    navigation: { navigate: (s: string) => void; goBack: () => void };
}

export default function ProfileScreen({ navigation }: Props) {
    const { user, logout } = useAuth();
    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [, setLoading]  = useState(true);

    const load = useCallback(async () => {
        const token = getGlobalToken();
        if (!token) { setLoading(false); return; }
        try {
            const res = await fetch('http://infosoft-api.duckdns.org/api/profile', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setProfile(data);
            }
        } catch { /* utiliser les données du user context */ }
        finally { setLoading(false); }
    }, []);

    useFocusEffect(useCallback(() => {
        load().catch(console.warn);
    }, [load]));

    const handleLogout = () => {
        Alert.alert(
            'تسجيل الخروج',
            'هل تريد تسجيل الخروج؟',
            [
                { text: 'إلغاء', style: 'cancel' },
                { text: 'خروج', style: 'destructive', onPress: logout },
            ]
        );
    };

    const name         = profile?.fullName      ?? user?.name         ?? '—';
    const role         = profile?.role          ?? user?.role         ?? 'وكيل';
    const agentCode    = profile?.agentCode     ?? `AGT-MR-${user?.agentId ?? '000000'}`;
    const balance      = profile?.totalBalance  ?? 0;
    const txCount      = profile?.transactionCount ?? 0;
    const agencyCount  = profile?.agencyCount   ?? 0;

    const getInitials = (n: string) => {
        const parts = n.trim().split(' ');
        return parts.length >= 2 ? `${parts[0][0]}.${parts[1][0]}` : parts[0][0];
    };

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

                {/* HEADER */}
                <View style={s.header}>
                    <View style={s.avatarWrap}>
                        <Text style={s.avatarTxt}>{getInitials(name)}</Text>
                    </View>
                    <Text style={s.headerName}>{name}</Text>
                    <Text style={s.headerRole}>{role} معتمد · {agentCode}</Text>
                    <View style={s.verifiedBadge}>
                        <Icon name="checkmark-circle" size={14} color={C.white} />
                        <Text style={s.verifiedTxt}>حساب موثق</Text>
                    </View>
                </View>

                {/* STATS */}
                <View style={s.statsRow}>
                    <View style={s.statBox}>
                        <Text style={s.statLbl}>الوكالات</Text>
                        <Text style={s.statVal}>{agencyCount}</Text>
                    </View>
                    <View style={[s.statBox, s.statBorder]}>
                        <Text style={s.statLbl}>المعاملات</Text>
                        <Text style={[s.statVal, { color: C.primary }]}>{txCount.toLocaleString('ar-MA')}</Text>
                    </View>
                    <View style={s.statBox}>
                        <Text style={s.statLbl}>الرصيد</Text>
                        <Text style={[s.statVal, { color: C.orange }]}>{balance.toLocaleString('ar-MA')}</Text>
                    </View>
                </View>

                {/* MENU الحساب */}
                <View style={s.section}>
                    <Text style={s.sectionTitle}>الحساب</Text>
                    <View style={s.menuCard}>
                        <MenuItem
                            icon="person-outline" iconBg="#EEF0FF" iconColor={C.primary}
                            label="تعديل المعلومات الشخصية"
                            onPress={() => navigation.navigate('EditProfile')}
                        />
                        <View style={s.menuDivider} />
                        <MenuItem
                            icon="shield-checkmark-outline" iconBg="#E6FAF0" iconColor={C.green}
                            label="الأمان وكلمة المرور"
                            onPress={() => navigation.navigate('Security')}
                        />
                        <View style={s.menuDivider} />
                        {/* ✅ زر الرصيد الأولي */}
                        <MenuItem
                            icon="wallet-outline" iconBg="#FFF8F0" iconColor={C.orange}
                            label="إعداد الرصيد الأولي"
                            onPress={() => navigation.navigate('InitialBalance')}
                        />
                        <View style={s.menuDivider} />
                        <MenuItem
                            icon="notifications-outline" iconBg="#FFF8F0" iconColor={C.orange}
                            label="إشعارات التنبيهات"
                            onPress={() => navigation.navigate('Notifications')}
                        />
                    </View>
                </View>

                {/* MENU الوثائق */}
                <View style={s.section}>
                    <Text style={s.sectionTitle}>الوثائق</Text>
                    <View style={s.menuCard}>
                        <MenuItem
                            icon="ribbon-outline" iconBg="#F5F0FF" iconColor="#9B59B6"
                            label="شهادة الوكيل المعتمد"
                        />
                        <View style={s.menuDivider} />
                        <MenuItem
                            icon="document-text-outline" iconBg="#EEF0FF" iconColor={C.primary}
                            label="كشف الحساب الشهري"
                            onPress={() => navigation.navigate('Transactions')}
                        />
                    </View>
                </View>

                {/* تسجيل الخروج */}
                <View style={s.section}>
                    <View style={s.menuCard}>
                        <MenuItem
                            icon="log-out-outline" iconBg="#FFF0F0" iconColor={C.red}
                            label="تسجيل الخروج"
                            onPress={handleLogout}
                            danger
                        />
                    </View>
                </View>

                <Text style={s.version}>الإصدار 1.0.0 · جميع الحقوق محفوظة</Text>
                <View style={s.bottomSpacer} />
            </ScrollView>

            {/* BOTTOM NAV */}
            <View style={s.bottomNav}>
                {([
                    { icon: 'person',            label: 'الملف',     active: true,  sc: ''             },
                    { icon: 'bar-chart-outline', label: 'التقارير',  active: false, sc: 'Reports'      },
                    { icon: 'business-outline',  label: 'الوكالات',  active: false, sc: 'Agencies'     },
                    { icon: 'receipt-outline',   label: 'المعاملات', active: false, sc: 'Transactions' },
                    { icon: 'wallet-outline',    label: 'العمولات',  active: false, sc: 'commission'   },
                    { icon: 'home-outline',      label: 'الرئيسية',  active: false, sc: 'Dashboard'    },
                ] as { icon: string; label: string; active: boolean; sc: string }[]).map((tab, i) => (
                    <TouchableOpacity key={i} style={s.navTab}
                                      onPress={() => tab.sc ? navigation.navigate(tab.sc) : undefined}>
                        {tab.active && <View style={s.navIndicator} />}
                        <Icon name={tab.icon} size={20} color={tab.active ? C.primary : C.textGray} />
                        <Text style={[s.navLabel, tab.active && s.navActive]}>{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },
    scroll: { paddingBottom: 100 },
    header:       { backgroundColor: C.primary, paddingTop: 52, paddingBottom: 32, alignItems: 'center', paddingHorizontal: 20 },
    avatarWrap:   { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)' },
    avatarTxt:    { color: C.white, fontSize: 26, fontWeight: '800' },
    headerName:   { color: C.white, fontSize: 22, fontWeight: '800', marginBottom: 6 },
    headerRole:   { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginBottom: 12 },
    verifiedBadge:{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
    verifiedTxt:  { color: C.white, fontSize: 12, fontWeight: '600' },
    statsRow:   { flexDirection: 'row', backgroundColor: C.white, marginHorizontal: 16, marginTop: -20, borderRadius: 16, borderWidth: 0.7, borderColor: C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 5 },
    statBox:    { flex: 1, paddingVertical: 18, alignItems: 'center' },
    statBorder: { borderLeftWidth: 0.7, borderRightWidth: 0.7, borderColor: C.border },
    statLbl:    { fontSize: 10, color: C.textGray, fontWeight: '600', marginBottom: 6 },
    statVal:    { fontSize: 18, fontWeight: '800', color: C.textDark },
    section:      { paddingHorizontal: 16, marginTop: 24 },
    sectionTitle: { fontSize: 12, fontWeight: '700', color: C.textGray, textAlign: 'right', marginBottom: 10, letterSpacing: 0.5 },
    menuCard:     { backgroundColor: C.white, borderRadius: 16, borderWidth: 0.7, borderColor: C.border, overflow: 'hidden' },
    menuItem:     { flexDirection: 'row', alignItems: 'center', padding: 16 },
    menuIcon:     { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
    menuLabel:    { flex: 1, fontSize: 14, fontWeight: '600', color: C.textDark, textAlign: 'right', marginRight: 4 },
    menuLabelDanger: { color: C.red },
    menuDivider:  { height: 0.7, backgroundColor: C.border, marginHorizontal: 16 },
    version:      { fontSize: 11, color: C.textGray, textAlign: 'center', marginTop: 24 },
    bottomSpacer: { height: 20 },
    bottomNav:    { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 0.7, borderTopColor: C.border, paddingBottom: 24, paddingTop: 10, elevation: 12 },
    navTab:       { flex: 1, alignItems: 'center', position: 'relative' },
    navIndicator: { width: 20, height: 2.5, borderRadius: 2, backgroundColor: C.primary, position: 'absolute', top: -10 },
    navLabel:     { fontSize: 9, color: C.textGray, marginTop: 2 },
    navActive:    { color: C.primary, fontWeight: '700' },
});