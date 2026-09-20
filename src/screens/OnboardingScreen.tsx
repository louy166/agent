// src/screens/OnboardingScreen.tsx — premier lancement uniquement
import React, { useState, useRef } from 'react';
import {
    View, Text, StyleSheet, StatusBar, TouchableOpacity,
    Dimensions, Animated, FlatList,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

const { width } = Dimensions.get('window');

const C = {
    primary:  '#3A63F5',
    white:    '#FFFFFF',
    bg:       '#F7F8FC',
    textDark: '#1E2A45',
    textGray: '#9AA3BE',
    green:    '#00A362',
    orange:   '#FF9800',
    teal:     '#17C2C2',
};

interface Slide {
    id: string; icon: string;
    iconBg: string; iconColor: string;
    title: string; subtitle: string;
}

const SLIDES: Slide[] = [
    { id: '1', icon: 'wallet',           iconBg: '#EEF0FF', iconColor: C.primary,
        title: 'إدارة رصيدك بسهولة',
        subtitle: 'تابع جميع عملياتك المالية من إيداع وسحب وتحويل في مكان واحد' },
    { id: '2', icon: 'bar-chart',        iconBg: '#E6FAF0', iconColor: C.green,
        title: 'تقارير مفصلة',
        subtitle: 'احصل على تقارير يومية وشهرية لجميع معاملاتك ووكالاتك' },
    { id: '3', icon: 'business',         iconBg: '#FFF8F0', iconColor: C.orange,
        title: 'إدارة وكالاتك',
        subtitle: 'أدر جميع وكالاتك من بنكيلي ومصرفي وسداد وموف موني' },
    { id: '4', icon: 'shield-checkmark', iconBg: '#F0FFFE', iconColor: C.teal,
        title: 'آمن وموثوق',
        subtitle: 'بياناتك محمية بأعلى معايير الأمان مع رمز PIN ومصادقة ثنائية' },
];

interface Props {
    navigation: { replace: (s: string) => void };
    onDone: () => void; // ✅ callback → marque AsyncStorage + cache l'onboarding
}

export default function OnboardingScreen({onDone }: Props) {
    const [current, setCurrent] = useState(0);
    const flatRef  = useRef<FlatList>(null);
    const scrollX  = useRef(new Animated.Value(0)).current;

    const finish = () => {
        onDone(); // ← marque comme vu dans AsyncStorage
    };

    const goNext = () => {
        if (current < SLIDES.length - 1) {
            flatRef.current?.scrollToIndex({ index: current + 1 });
            setCurrent(current + 1);
        } else {
            finish();
        }
    };

    const renderSlide = ({ item }: { item: Slide }) => (
        <View style={s.slide}>
            <View style={s.illustrationWrap}>
                <View style={[s.illustrationCircle, { backgroundColor: item.iconBg }]}>
                    <View style={[s.illustrationInner, { backgroundColor: item.iconBg }]}>
                        <Icon name={item.icon} size={72} color={item.iconColor} />
                    </View>
                </View>
                <View style={[s.decoCircle1, { borderColor: item.iconColor + '22' }]} />
                <View style={[s.decoCircle2, { borderColor: item.iconColor + '11' }]} />
            </View>
            <Text style={s.slideTitle}>{item.title}</Text>
            <Text style={s.slideSubtitle}>{item.subtitle}</Text>
        </View>
    );

    return (
        <View style={s.root}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

            {/* Skip — seulement si pas dernier slide */}
            {current < SLIDES.length - 1 && (
                <TouchableOpacity style={s.skipBtn} onPress={finish}>
                    <Text style={s.skipTxt}>تخطي</Text>
                </TouchableOpacity>
            )}

            {/* Logo */}
            <View style={s.logoRow}>
                <View style={s.logoMini}>
                    <Icon name="wallet" size={20} color={C.white} />
                </View>
                <Text style={s.logoText}>وكيلي</Text>
            </View>

            {/* Slides */}
            <Animated.FlatList
                ref={flatRef}
                data={SLIDES}
                renderItem={renderSlide}
                keyExtractor={item => item.id}
                horizontal pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    { useNativeDriver: false }
                )}
                onMomentumScrollEnd={e => {
                    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
                    setCurrent(idx);
                }}
            />

            {/* Dots */}
            <View style={s.dotsRow}>
                {SLIDES.map((_, i) => {
                    const inputRange = [(i-1)*width, i*width, (i+1)*width];
                    const dotWidth   = scrollX.interpolate({ inputRange, outputRange: [8, 24, 8], extrapolate: 'clamp' });
                    const dotOpacity = scrollX.interpolate({ inputRange, outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' });
                    return <Animated.View key={i} style={[s.dot, { width: dotWidth, opacity: dotOpacity }]} />;
                })}
            </View>

            {/* Boutons */}
            <View style={s.btnWrap}>
                <TouchableOpacity style={s.btnNext} onPress={goNext}>
                    <Text style={s.btnNextTxt}>
                        {current === SLIDES.length - 1 ? 'ابدأ الآن' : 'التالي'}
                    </Text>
                    <Icon
                        name={current === SLIDES.length - 1 ? 'checkmark' : 'arrow-back'}
                        size={18} color={C.white}
                    />
                </TouchableOpacity>

                {current === SLIDES.length - 1 && (
                    <TouchableOpacity style={s.btnLogin} onPress={finish}>
                        <Text style={s.btnLoginTxt}>لديّ حساب بالفعل</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    root:    { flex: 1, backgroundColor: C.bg },
    skipBtn: { position: 'absolute', top: 56, left: 20, zIndex: 10, paddingHorizontal: 16, paddingVertical: 8 },
    skipTxt: { fontSize: 14, color: C.textGray, fontWeight: '600' },
    logoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 52, gap: 10 },
    logoMini:{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
    logoText:{ fontSize: 22, fontWeight: '900', color: C.textDark },
    slide:   { width, alignItems: 'center', paddingTop: 40, paddingHorizontal: 32 },
    illustrationWrap:   { position: 'relative', marginBottom: 48, alignItems: 'center', justifyContent: 'center' },
    illustrationCircle: { width: 200, height: 200, borderRadius: 100, justifyContent: 'center', alignItems: 'center' },
    illustrationInner:  { width: 160, height: 160, borderRadius: 80,  justifyContent: 'center', alignItems: 'center' },
    decoCircle1: { position: 'absolute', width: 230, height: 230, borderRadius: 115, borderWidth: 1.5 },
    decoCircle2: { position: 'absolute', width: 270, height: 270, borderRadius: 135, borderWidth: 1   },
    slideTitle:    { fontSize: 26, fontWeight: '800', color: C.textDark, textAlign: 'center', marginBottom: 16 },
    slideSubtitle: { fontSize: 15, color: C.textGray, textAlign: 'center', lineHeight: 24 },
    dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 32, marginBottom: 24 },
    dot:     { height: 8, borderRadius: 4, backgroundColor: C.primary },
    btnWrap:     { paddingHorizontal: 24, paddingBottom: 48, gap: 12 },
    btnNext:     { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, shadowColor: C.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 10 },
    btnNextTxt:  { color: C.white, fontSize: 17, fontWeight: '700' },
    btnLogin:    { backgroundColor: C.white, borderRadius: 16, paddingVertical: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: C.primary + '40' },
    btnLoginTxt: { color: C.primary, fontSize: 15, fontWeight: '600' },
});