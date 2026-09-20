// src/screens/NotificationsListScreen.tsx — قائمة الإشعارات (من الداشبورد)
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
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
    teal:     '#17C2C2',
};

// Types de notifications
type NotifType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'EXPENSE' | 'SECURITY' | 'SYSTEM';

interface Notif {
    id: number | string;
    type: NotifType;
    title: string;
    message: string;
    amount?: number;
    date: string;
    read: boolean;
}

const TYPE_CONFIG: Record<NotifType, { icon: string; bg: string; color: string }> = {
    DEPOSIT:    { icon: 'arrow-down-circle',   bg: '#E6FAF0', color: C.green   },
    WITHDRAWAL: { icon: 'arrow-up-circle',     bg: '#FFF0F0', color: C.red     },
    TRANSFER:   { icon: 'swap-horizontal',     bg: '#FFF8F0', color: C.orange  },
    EXPENSE:    { icon: 'cart',                bg: '#F0FFFE', color: C.teal    },
    SECURITY:   { icon: 'shield-checkmark',    bg: '#E6FAF0', color: C.green   },
    SYSTEM:     { icon: 'information-circle',  bg: '#EEF0FF', color: C.primary },
};

interface Props {
    navigation: { goBack: () => void };
}

export default function NotificationsListScreen({ navigation }: Props) {
    const [notifications, setNotifications] = useState<Notif[]>([]);
    const [loading, setLoading]             = useState(true);
    const [filter, setFilter]               = useState<'all' | 'unread'>('all');

    const load = useCallback(async () => {
        setLoading(true);
        const token = getGlobalToken();

        if (!token) {
            setLoading(false);
            return;
        }

        const MOCK: Notif[] = [
            { id: 1, type: 'DEPOSIT',    title: 'تم الإيداع بنجاح',    message: 'تم إيداع 1,000 أوقية عبر بنكيلي', amount: 1000,  date: 'منذ 5 دقائق', read: false },
            { id: 2, type: 'WITHDRAWAL', title: 'سحب ناجح',             message: 'تم سحب 500 أوقية من حساب مصرفي', amount: -500,  date: 'منذ 2 ساعة',  read: false },
            { id: 3, type: 'TRANSFER',   title: 'تعبئة رصيد',           message: 'تمت تعبئة 20,000 أوقية بنجاح',  amount: 20000, date: 'اليوم 14:07',  read: true  },
            { id: 4, type: 'EXPENSE',    title: 'تم تسجيل مصروف',       message: 'فاتورة كهرباء - 1,200 أوقية',   amount: -1200, date: 'اليوم 10:30',  read: true  },
            { id: 5, type: 'SECURITY',   title: 'تسجيل دخول جديد',      message: 'تم تسجيل الدخول من جهاز جديد',             date: 'أمس 18:45',   read: true  },
            { id: 6, type: 'SYSTEM',     title: 'تحديث التطبيق متاح',   message: 'الإصدار 1.1.0 متاح للتحديث الآن',           date: 'أمس 09:00',   read: true  },
            { id: 7, type: 'DEPOSIT',    title: 'إيداع جديد',           message: 'تم إيداع 3,500 أوقية من عميل', amount: 3500,  date: '28/05 14:19', read: true  },
        ];

        try {
            const res = await fetch('http://infosoft-api.duckdns.org/api/notifications', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setNotifications(Array.isArray(data) && data.length > 0 ? data : MOCK);
            } else {
                setNotifications(MOCK);
            }
        } catch {
            // Backend non disponible → données mock
            setNotifications(MOCK);
        } finally {
            setLoading(false); // ✅ TOUJOURS appelé
        }
    }, []);

    useFocusEffect(useCallback(() => {
        load().catch(console.warn);
    }, [load]));

    // Marquer tout comme lu
    const markAllRead = async () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        const token = getGlobalToken();
        if (!token) { return; }
        await fetch('http://infosoft-api.duckdns.org/api/notifications/read-all', {
            method: 'PUT',
            headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
    };

    const markRead = async (id: number | string) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
        const token = getGlobalToken();
        await fetch(`http://infosoft-api.duckdns.org/api/notifications/${id}/read`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
    };

    const filtered = filter === 'unread'
        ? notifications.filter(n => !n.read)
        : notifications;

    const unreadCount = notifications.filter(n => !n.read).length;

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />

            {/* Header */}
            <View style={s.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                    <Icon name="arrow-back" size={22} color={C.white} />
                    <Text style={s.backTxt}>رجوع</Text>
                </TouchableOpacity>
                <View style={s.headerCenter}>
                    <Text style={s.headerTitle}>الإشعارات</Text>
                    {unreadCount > 0 && (
                        <View style={s.headerBadge}>
                            <Text style={s.headerBadgeTxt}>{unreadCount}</Text>
                        </View>
                    )}
                </View>
                <TouchableOpacity onPress={markAllRead} style={s.readAllBtn}>
                    <Text style={s.readAllTxt}>قراءة الكل</Text>
                </TouchableOpacity>
            </View>

            {/* Filtres */}
            <View style={s.filterRow}>
                <TouchableOpacity
                    style={[s.filterBtn, filter === 'all' && s.filterBtnSel]}
                    onPress={() => setFilter('all')}
                >
                    <Text style={[s.filterTxt, filter === 'all' && s.filterTxtSel]}>
                        الكل ({notifications.length})
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[s.filterBtn, filter === 'unread' && s.filterBtnSel]}
                    onPress={() => setFilter('unread')}
                >
                    <Text style={[s.filterTxt, filter === 'unread' && s.filterTxtSel]}>
                        غير مقروءة ({unreadCount})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Liste */}
            {loading ? (
                <ActivityIndicator color={C.primary} style={s.loader} size="large" />
            ) : filtered.length === 0 ? (
                <View style={s.empty}>
                    <Icon name="notifications-off-outline" size={56} color={C.textGray} />
                    <Text style={s.emptyTxt}>
                        {filter === 'unread' ? 'لا توجد إشعارات غير مقروءة' : 'لا توجد إشعارات'}
                    </Text>
                </View>
            ) : (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
                    {filtered.map(notif => {
                        const cfg = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.SYSTEM;
                        return (
                            <TouchableOpacity
                                key={String(notif.id)}
                                style={[s.notifCard, !notif.read && s.notifCardUnread]}
                                onPress={() => markRead(notif.id)}
                                activeOpacity={0.8}
                            >
                                {/* Dot unread */}
                                {!notif.read && <View style={s.unreadDot} />}

                                {/* Icône */}
                                <View style={[s.notifIcon, { backgroundColor: cfg.bg }]}>
                                    <Icon name={cfg.icon} size={22} color={cfg.color} />
                                </View>

                                {/* Contenu */}
                                <View style={s.notifContent}>
                                    <View style={s.notifTop}>
                                        {notif.amount !== undefined && (
                                            <Text style={[
                                                s.notifAmount,
                                                { color: notif.amount > 0 ? C.green : C.red }
                                            ]}>
                                                {notif.amount > 0 ? '+' : ''}{Math.abs(notif.amount).toLocaleString('ar-MA')}
                                            </Text>
                                        )}
                                        <Text style={[s.notifTitle, !notif.read && s.notifTitleBold]}>
                                            {notif.title}
                                        </Text>
                                    </View>
                                    <Text style={s.notifMessage}>{notif.message}</Text>
                                    <Text style={s.notifDate}>{notif.date}</Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                    <View style={s.bottomSpacer} />
                </ScrollView>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    root:   { flex: 1, backgroundColor: C.bg },

    // Header
    header: { backgroundColor: C.primary, paddingTop: 52, paddingBottom: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
    backBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, width: 80 },
    backTxt:     { color: C.white, fontSize: 14 },
    headerCenter:{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    headerTitle: { color: C.white, fontSize: 18, fontWeight: '800' },
    headerBadge: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
    headerBadgeTxt: { color: C.white, fontSize: 11, fontWeight: '800' },
    readAllBtn:  { width: 80, alignItems: 'flex-end' },
    readAllTxt:  { color: 'rgba(255,255,255,0.85)', fontSize: 12 },

    // Filtres
    filterRow:    { flexDirection: 'row', backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderBottomWidth: 0.7, borderBottomColor: C.border },
    filterBtn:    { borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, backgroundColor: '#EEF0FF' },
    filterBtnSel: { backgroundColor: C.primary },
    filterTxt:    { fontSize: 12, fontWeight: '700', color: C.textGray },
    filterTxtSel: { color: C.white },

    loader:  { marginTop: 60 },
    scroll:  { padding: 12 },

    // Notification card
    notifCard: {
        flexDirection: 'row', alignItems: 'flex-start',
        backgroundColor: C.white, borderRadius: 16,
        padding: 14, marginBottom: 10,
        borderWidth: 0.7, borderColor: C.border,
        position: 'relative',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    notifCardUnread: {
        borderColor: C.primary + '40',
        backgroundColor: '#FAFBFF',
    },
    unreadDot: {
        position: 'absolute', top: 14, left: 14,
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: C.primary,
    },
    notifIcon:    { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginLeft: 12, flexShrink: 0 },
    notifContent: { flex: 1, alignItems: 'flex-end' },
    notifTop:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 4 },
    notifTitle:   { fontSize: 13, color: C.textDark, textAlign: 'right', flex: 1 },
    notifTitleBold: { fontWeight: '700' },
    notifAmount:  { fontSize: 14, fontWeight: '800', marginLeft: 8 },
    notifMessage: { fontSize: 11, color: C.textGray, textAlign: 'right', marginBottom: 6, lineHeight: 16 },
    notifDate:    { fontSize: 10, color: C.textGray },

    // Empty
    empty:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
    emptyTxt: { fontSize: 15, color: C.textGray },

    bottomSpacer: { height: 20 },
});