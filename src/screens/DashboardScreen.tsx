// ============================================================
// src/screens/DashboardScreen.tsx
// ✅ Carte solde : affichage exclusif du solde cash (cashBalance)
// ✅ useFocusEffect → recharge à chaque retour sur l'écran
// ============================================================
import React, { useState, useCallback } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    StyleSheet, StatusBar, ActivityIndicator,
    RefreshControl, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { fetchDashboard } from '../services/api';

const C = {
    primary: '#4147D5', white: '#FFFFFF', bg: '#F4F5FA',
    green: '#18C96A', red: '#F05151', orange: '#FFA826',
    teal: '#17C2C2', blue: '#4D7FFF',
    textDark: '#1A1A2E', textGray: '#9A9AB0',
    border: '#EBEBF0', card: '#FFFFFF',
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

const LOGO_MAP: Record<string, ReturnType<typeof require>> = {
    'بنكيلي':   LOGOS.bankily,
    'مصرفي':    LOGOS.masrvi,
    'موف موني': LOGOS.moov,
    'السداد':   LOGOS.sedad,
    'بيم بنك':  LOGOS.bimbank,
    'أمانتي':   LOGOS.amanty,
    'كليك':     LOGOS.click,
};

const BG_MAP: Record<string, string> = {
    'بنكيلي':   '#EEF0FF',
    'مصرفي':    '#E6FBF7',
    'موف موني': '#FFF0E8',
    'السداد':   '#FDF6E3',
    'بيم بنك':  '#FFE8EE',
    'أمانتي':   '#FFF1EC',
    'كليك':     '#E8F8FC',
};

interface AgencyData { id?: number; name: string; balance: number; todayChange?: number; todayDeposits?: number; todayWithdrawals?: number; }
interface TxData     { id?: number | string; name: string; amount: number; agency: string; date: string; type?: string; }
interface StatsData  { deposits: number; depositCount: number; withdrawals: number; withdrawalCount: number; pending: number; delegations: number; delegationCount?: number; }
interface DashboardData {
    totalBalance:     number;
    cashBalance?:     number;
    totalDeposits?:   number;
    totalWithdrawals?:number;
    todayDeposits:    number;
    todayWithdrawals: number;
    transactionCount: number;
    agencies:         AgencyData[];
    stats:            StatsData;
    recentTransactions: TxData[];
}
interface Props { navigation: { navigate: (s: string) => void }; }

const ActionBtn: React.FC<{iconName:string;label:string;sublabel:string;bg:string;onPress?:()=>void}> =
    ({ iconName, label, sublabel, bg, onPress }) => (
        <TouchableOpacity style={[s.actionBtn, { backgroundColor: bg }]} onPress={onPress} activeOpacity={0.85}>
            <View style={s.actionIconWrap}><Icon name={iconName} size={22} color={C.white} /></View>
            <View style={s.actionText}>
                <Text style={s.actionLabel}>{label}</Text>
                <Text style={s.actionSub}>{sublabel}</Text>
            </View>
        </TouchableOpacity>
    );

const AgencyCard: React.FC<AgencyData> = ({ name, balance, todayDeposits, todayWithdrawals }) => {
    const dep  = todayDeposits  ?? 0;
    const wit  = todayWithdrawals ?? 0;
    const logo = LOGO_MAP[name];
    const bg   = BG_MAP[name] ?? '#EEF0FF';
    return (
        <View style={s.agencyCard}>
            <View style={s.agencyTopRow}>
                <View style={[s.agencyDot, dep > 0 ? s.dotGreen : wit > 0 ? s.dotRed : s.dotGray]} />
                <View style={[s.agencyLogoBox, { backgroundColor: bg }]}>
                    {logo ? <Image source={logo} style={s.agencyLogoImg} resizeMode="contain" />
                        : <Icon name="business" size={24} color={C.primary} />}
                </View>
            </View>
            <Text style={s.agencyName}>{name}</Text>
            <View style={s.agencyBalRow}>
                <Text style={s.agencyUnit}>أوقية</Text>
                <Text style={s.agencyBal}>{(balance ?? 0).toLocaleString('ar-MA')} </Text>
            </View>
            {dep > 0 && <Text style={[s.agencyChange, s.changeGreen]}>▲ +{dep.toLocaleString('ar-MA')} اليوم</Text>}
            {wit > 0 && <Text style={[s.agencyChange, s.changeRed]}>▼ -{wit.toLocaleString('ar-MA')} اليوم</Text>}
            {dep === 0 && wit === 0 && <Text style={[s.agencyChange, s.changeGray]}>لا عمليات اليوم</Text>}
        </View>
    );
};

const StatCard: React.FC<{label:string;value:number;count:string;color:string;iconName:string}> =
    ({ label, value, count, color, iconName }) => (
        <View style={s.statCard}>
            <View style={s.statTop}><Icon name={iconName} size={16} color={color} /><Text style={s.statLabel}>{label}</Text></View>
            <Text style={[s.statValue, { color }]}>{(value ?? 0).toLocaleString('ar-MA')}</Text>
            <Text style={s.statCount}>{count}</Text>
            <View style={[s.statBar, { backgroundColor: color }]} />
        </View>
    );

const TxRow: React.FC<TxData> = ({ name, amount, agency, date, type }) => {
    const pos        = amount > 0;
    const isExpense  = type === 'EXPENSE';
    const isTransfer = type === 'TRANSFER';
    const logo       = LOGO_MAP[agency];
    const amtColor   = isExpense ? C.teal : isTransfer ? C.orange : (pos ? '#00A362' : '#E84040');
    return (
        <View style={s.txRow}>
            <View style={[s.txTypeIcon, s.txIconBg]}>
                <Icon name={isExpense ? 'cart-outline' : isTransfer ? 'swap-horizontal-outline' : (pos ? 'arrow-down' : 'arrow-up')} size={16} color={amtColor} />
            </View>
            {!isExpense && logo && (
                <View style={s.txLogoBox}><Image source={logo} style={s.txLogoImg} resizeMode="contain" /></View>
            )}
            <View style={[s.txMid, (!logo || isExpense) && s.txMidNoLogo]}>
                <Text style={s.txName}>{name}</Text>
                <Text style={s.txMeta}>{agency} · {date}</Text>
            </View>
            <View style={s.txRight}>
                <Text style={[s.txAmount, { color: amtColor }]}>{pos ? '+' : ''}{(amount ?? 0).toLocaleString('ar-MA')}</Text>
                <Text style={s.txTime}>{date.split(' · ')[0]}</Text>
            </View>
        </View>
    );
};

const EMPTY_DATA: DashboardData = {
    totalBalance: 0, cashBalance: 0, todayDeposits: 0, todayWithdrawals: 0, transactionCount: 0,
    agencies: [], recentTransactions: [],
    stats: { deposits: 0, depositCount: 0, withdrawals: 0, withdrawalCount: 0, pending: 0, delegations: 0 },
};

export default function DashboardScreen({ navigation }: Props): React.JSX.Element {
    const { user, logout }            = useAuth();
    const [data, setData]             = useState<DashboardData | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [firstLoad, setFirstLoad]   = useState(true);

    const load = useCallback(async (isRefresh = false): Promise<void> => {
        try {
            const result = await fetchDashboard() as DashboardData;
            setData(result);
        } catch (err) {
            console.warn('[Dashboard] Erreur:', err);
            setData(prev => prev ?? EMPTY_DATA);
        } finally {
            setFirstLoad(false);
            if (isRefresh) { setRefreshing(false); }
        }
    }, []);

    useFocusEffect(useCallback(() => { load().catch(console.warn); }, [load]));

    const getInitials = (name?: string): string => {
        if (!name) { return 'و'; }
        const parts = name.trim().split(' ');
        return parts.length >= 2 ? parts[0][0] + '.' + parts[1][0] : parts[0][0];
    };

    const d = data ?? EMPTY_DATA;

    // ✅ Modification : Affichage exclusif du solde cash (cashBalance)
    const displayBalance = d.cashBalance ?? 0;
    const balLabel       = 'الرصيد النقدي';

    const stats = [
        { label: 'الإيداعات', value: d.stats.deposits ?? 0,    count: (d.stats.depositCount ?? 0) + ' عملية',    color: C.green,  iconName: 'arrow-down-circle' },
        { label: 'السحوبات',  value: d.stats.withdrawals ?? 0, count: (d.stats.withdrawalCount ?? 0) + ' عملية', color: C.red,    iconName: 'arrow-up-circle'   },
        { label: 'المعلق',    value: d.stats.pending ?? 0,     count: 'تجديد اليوم',                              color: C.blue,   iconName: 'time'              },
    ];

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); load(true).catch(console.warn); }}
                        colors={[C.primary]}
                    />
                }
            >
                {/* ══ HEADER ══ */}
                <View style={s.header}>
                    <TouchableOpacity style={s.notifBtn} onPress={() => navigation.navigate('NotificationsList')}>
                        <Icon name="notifications-outline" size={24} color={C.white} />
                        <View style={s.notifBadge} />
                    </TouchableOpacity>
                    <View style={s.headerCenter}>
                        <Text style={s.headerName}>{user?.name ?? 'مرحباً'}</Text>
                        <Text style={s.headerRole}>{user?.role ?? 'وكيل'}</Text>
                    </View>
                    <TouchableOpacity style={s.avatar} onPress={logout}>
                        <Text style={s.avatarTxt}>{getInitials(user?.name)}</Text>
                    </TouchableOpacity>
                </View>

                {/* ══ CARTE SOLDE ══ */}
                <View style={s.balCard}>
                    <View style={s.balLabelRow}>
                        <Icon name="wallet-outline" size={15} color="rgba(255,255,255,0.7)" />
                        <Text style={s.balLabel}>  {balLabel}</Text>
                    </View>
                    {firstLoad ? (
                        <ActivityIndicator color={C.white} style={s.balLoader} />
                    ) : (
                        <Text style={s.balAmount}>
                            <Text style={s.balNum}>{displayBalance.toLocaleString('ar-MA')}</Text>
                            {'  '}<Text style={s.balUnit}>أوقية</Text>
                        </Text>
                    )}
                    <View style={s.balDivider} />
                    <View style={s.balRow}>
                        <View style={s.balStat}>
                            <Icon name="swap-horizontal-outline" size={13} color="rgba(255,255,255,0.7)" />
                            <Text style={s.bsLabel}>إجمالي العمليات</Text>
                            <Text style={s.bsVal}>{d.transactionCount}</Text>
                        </View>
                        <View style={s.balStat}>
                            <Icon name="arrow-up-outline" size={13} color="#FF8FA0" />
                            <Text style={s.bsLabel}>إجمالي السحوبات</Text>
                            <Text style={[s.bsVal, s.colorRed]}>- {(d.totalWithdrawals ?? d.todayWithdrawals).toLocaleString('ar-MA')}</Text>
                        </View>
                        <View style={s.balStat}>
                            <Icon name="arrow-down-outline" size={13} color="#7DFFB8" />
                            <Text style={s.bsLabel}>إجمالي الإيداعات</Text>
                            <Text style={[s.bsVal, s.colorGreen]}>+ {(d.totalDeposits ?? d.todayDeposits).toLocaleString('ar-MA')}</Text>
                        </View>
                    </View>
                </View>

                {/* ══ ACTIONS ══ */}
                <View style={s.actionsWrap}>
                    <View style={s.actionsRow}>
                        <ActionBtn iconName="arrow-down-circle-outline" label="إيداع"  sublabel="إضافة أموال"   bg={C.green}  onPress={() => navigation.navigate('Deposit')}  />
                        <ActionBtn iconName="arrow-up-circle-outline"   label="سحب"    sublabel="سحب الأموال"   bg={C.red}    onPress={() => navigation.navigate('Withdraw')} />
                    </View>
                    <View style={s.actionsRow}>
                        <ActionBtn iconName="cart-outline"   label="مصاريف" sublabel="تتبع المصاريف" bg={C.teal}   onPress={() => navigation.navigate('Expenses')} />
                        <ActionBtn iconName="briefcase-outline" label="ودائع" sublabel="إضافة ودائع" bg={C.teal} onPress={() => navigation.navigate('Deposits')} />
                    </View>
                    <View style={s.actionsRow}>
                        <ActionBtn iconName="swap-horizontal"   label="إرسال أموال"    sublabel="تحويل بين الوكلاء" bg={C.teal} onPress={() => navigation.navigate('transfert')} />
                        <ActionBtn iconName="globe-outline"     label="أموال الأجنبية" sublabel="تتبع أموال"         bg={C.teal} onPress={() => navigation.navigate('devise')} /></View>
                </View>

                {/* ══ AGENCES ══ */}
                {d.agencies.length > 0 && (
                    <View style={s.sectionWrap}>
                        <View style={s.sectionHead}>
                            <TouchableOpacity onPress={() => navigation.navigate('Agencies')}>
                                <Text style={s.seeAll}>عرض الكل</Text>
                            </TouchableOpacity>
                            <View style={s.sectionTitleRow}>
                                <Text style={s.sectionTitle}>وكالاتي</Text>
                                <Icon name="business-outline" size={18} color={C.textDark} style={s.sectionIcon} />
                            </View>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.agenciesScroll}>
                            {d.agencies.map((a: AgencyData, i: number) => <AgencyCard key={i} {...a} />)}
                        </ScrollView>
                    </View>
                )}

                {/* ══ STATS ══ */}
                <View style={s.sectionWrap}>
                    <View style={[s.sectionTitleRow, s.statsTitle]}>
                        <Text style={s.sectionTitle}>إحصاليات اليوم</Text>
                        <Icon name="bar-chart-outline" size={18} color={C.textDark} style={s.sectionIcon} />
                    </View>
                    <View style={s.statsGrid}>
                        {stats.map((st, i) => <StatCard key={i} {...st} />)}
                    </View>
                </View>

                {/* ══ TRANSACTIONS ══ */}
                {d.recentTransactions.length > 0 && (
                    <View style={s.sectionWrap}>
                        <View style={s.sectionHead}>
                            <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
                                <Text style={s.seeAll}>عرض الكل</Text>
                            </TouchableOpacity>
                            <View style={s.sectionTitleRow}>
                                <Text style={s.sectionTitle}>آخر المعاملات</Text>
                                <Icon name="receipt-outline" size={18} color={C.textDark} style={s.sectionIcon} />
                            </View>
                        </View>
                        <View style={s.txCard}>
                            {d.recentTransactions.map((t: TxData, i: number) => (
                                <View key={t.id ?? i}>
                                    <TxRow {...t} />
                                    {i < d.recentTransactions.length - 1 && <View style={s.txDivider} />}
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ══ VIDE ══ */}
                {!firstLoad && d.recentTransactions.length === 0 && (
                    <View style={s.emptyWrap}>
                        <Icon name="wallet-outline" size={52} color={C.textGray} />
                        <Text style={s.emptyTitle}>مرحباً {user?.name?.split(' ')[0]} 👋</Text>
                        <Text style={s.emptyText}>لا توجد معاملات بعد. ابدأ أول إيداع!</Text>
                    </View>
                )}

                <View style={s.bottomSpacer} />
            </ScrollView>

            {/* ══ BOTTOM NAV ══ */}
            <View style={s.bottomNav}>
                {([
                    { iconName: 'person-outline',    label: 'الملف',     active: false, onPress: () => navigation.navigate('Profile')      },
                    { iconName: 'bar-chart-outline', label: 'التقارير',  active: false, onPress: () => navigation.navigate('Reports')       },
                    { iconName: 'business-outline',  label: 'الوكالات',  active: false, onPress: () => navigation.navigate('Agencies')      },
                    { iconName: 'receipt-outline',   label: 'المعاملات', active: false, onPress: () => navigation.navigate('Transactions')  },
                    { iconName: 'wallet-outline',    label: 'العمولات',  active: false, onPress: () => navigation.navigate('commission')    },
                    { iconName: 'home',              label: 'الرئيسية',  active: true,  onPress: undefined                                  },
                ] as { iconName: string; label: string; active: boolean; onPress?: () => void }[]).map((tab, i) => (
                    <TouchableOpacity key={i} style={s.navTab} onPress={tab.onPress} activeOpacity={0.7}>
                        {tab.active && <View style={s.navIndicator} />}
                        <Icon name={tab.iconName} size={22} color={tab.active ? C.primary : C.textGray} />
                        <Text style={[s.navLabel, tab.active && s.navLabelActive]}>{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    header: { backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 18 },
    avatar:       { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.22)', justifyContent: 'center', alignItems: 'center' },
    avatarTxt:    { color: C.white, fontWeight: 'bold', fontSize: 15 },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerName:   { color: C.white, fontSize: 18, fontWeight: '700' },
    headerRole:   { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
    notifBtn:     { padding: 4, width: 46 },
    notifBadge:   { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E03030', position: 'absolute', top: 2, right: 2, borderWidth: 1.5, borderColor: '#4147D5' },
    balCard:      { backgroundColor: C.primary, marginHorizontal: 16, marginTop: 12, borderRadius: 20, padding: 22, shadowColor: C.primary, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 18, elevation: 12 },
    balLabelRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
    balLabel:     { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
    balLoader:    { marginVertical: 16 },
    balAmount:    { textAlign: 'right', marginTop: 8 },
    balNum:       { color: C.white, fontSize: 34, fontWeight: '800' },
    balUnit:      { color: 'rgba(255,255,255,0.9)', fontSize: 20 },
    balDivider:   { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 16 },
    balRow:       { flexDirection: 'row', justifyContent: 'space-between' },
    balStat:      { alignItems: 'center', flex: 1, gap: 3 },
    bsLabel:      { color: 'rgba(255,255,255,0.65)', fontSize: 10 },
    bsVal:        { color: C.white, fontSize: 15, fontWeight: '700' },
    colorRed:     { color: '#FF8FA0' },
    colorGreen:   { color: '#7DFFB8' },
    actionsWrap:  { paddingHorizontal: 16, marginTop: 18, gap: 10 },
    actionsRow:   { flexDirection: 'row', gap: 10 },
    actionBtn:    { flex: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 8, elevation: 5 },
    actionIconWrap:{ width: 42, height: 42, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
    actionText:   { flex: 1, alignItems: 'flex-end' },
    actionLabel:  { color: C.white, fontSize: 15, fontWeight: '700' },
    actionSub:    { color: 'rgba(255,255,255,0.8)', fontSize: 10, marginTop: 2 },
    sectionWrap:  { paddingHorizontal: 16, marginTop: 24 },
    sectionHead:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    sectionTitleRow:{ flexDirection: 'row', alignItems: 'center' },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: C.textDark },
    sectionIcon:  { marginLeft: 6 },
    statsTitle:   { marginBottom: 14 },
    seeAll:       { fontSize: 13, color: C.primary, fontWeight: '500' },
    agenciesScroll:{ paddingVertical: 8 },
    agencyCard:   { backgroundColor: C.card, borderRadius: 18, padding: 14, marginRight: 12, width: 128, alignItems: 'flex-end', shadowColor: '#3A63F5', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 5, elevation: 3, borderWidth: 0.7, borderColor: '#E8ECF5' },
    agencyDot:    { width: 8, height: 8, borderRadius: 4 },
    agencyLogoBox:{ width: 52, height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 10, padding: 6 },
    agencyLogoImg:{ width: '100%', height: '100%' },
    agencyName:   { fontSize: 13, fontWeight: '700', color: C.textDark },
    agencyBal:    { fontSize: 18, fontWeight: '800', color: C.textDark, marginTop: 6 },
    agencyUnit:   { fontSize: 11, color: C.textGray },
    statsGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    statCard:     { backgroundColor: C.card, borderRadius: 16, padding: 16, width: '47.5%', alignItems: 'flex-end', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
    statTop:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    statLabel:    { fontSize: 12, color: C.textGray, fontWeight: '500' },
    statValue:    { fontSize: 24, fontWeight: '800' },
    statCount:    { fontSize: 11, color: C.textGray, marginTop: 4 },
    statBar:      { height: 4, width: '100%', borderRadius: 2, marginTop: 12, opacity: 0.4 },
    txCard:       { backgroundColor: C.card, borderRadius: 16, marginTop: 10, shadowColor: '#3A63F5', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, borderWidth: 0.7, borderColor: '#E8ECF5' },
    txRow:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
    txLogoBox:    { width: 46, height: 46, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginLeft: 12, padding: 6 },
    txLogoImg:    { width: '100%', height: '100%' },
    txMid:        { flex: 1, alignItems: 'flex-end' },
    txName:       { fontSize: 14, fontWeight: '600', color: C.textDark },
    txMeta:       { fontSize: 10, color: C.textGray, marginTop: 3 },
    txAmount:     { fontSize: 15, fontWeight: '800' },
    txDivider:    { height: 1, backgroundColor: C.border, marginHorizontal: 16 },
    emptyWrap:    { alignItems: 'center', paddingTop: 40, paddingHorizontal: 40, gap: 12 },
    emptyTitle:   { fontSize: 20, fontWeight: '700', color: C.textDark },
    emptyText:    { fontSize: 14, color: C.textGray, textAlign: 'center' },
    bottomSpacer: { height: 100 },
    bottomNav:    { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 24, paddingTop: 10, shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 12 },
    navTab:       { flex: 1, alignItems: 'center', position: 'relative' },
    navIndicator: { width: 24, height: 3, borderRadius: 2, backgroundColor: C.primary, position: 'absolute', top: -10 },
    navLabel:     { fontSize: 11, color: C.textGray, marginTop: 3 },
    navLabelActive:{ color: C.primary, fontWeight: '700' },
    agencyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 10 },
    agencyBalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', marginTop: 6 },
    agencyChange: { fontSize: 10, fontWeight: '700', textAlign: 'right', marginTop: 6 },
    txTypeIcon:   { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
    txRight:      { alignItems: 'flex-start', minWidth: 50 },
    txTime:       { fontSize: 10, color: '#9A9AB0', marginTop: 3 },
    dotGreen:     { backgroundColor: '#00D4A0' },
    dotRed:       { backgroundColor: '#FF6B6B' },
    dotGray:      { backgroundColor: '#D0D5E8' },
    changeGreen:  { color: '#00C97A' },
    changeRed:    { color: '#FF4444' },
    changeGray:   { color: '#9AA3BE', fontSize: 9 },
    txIconBg:     { backgroundColor: '#F0F4FF' },
    txMidNoLogo:  { marginRight: 8 },
});