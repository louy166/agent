// src/screens/SplashScreen.tsx — شاشة البداية
import React, { useEffect, useRef } from 'react';
import {
    View, StyleSheet, StatusBar,
    Animated, Dimensions, Image, // <-- Ajout de Image ici
} from 'react-native';

const { height } = Dimensions.get('window');

const C = {
    primary: '#3A63F5',
    primaryDark: '#2A4FE0',
    white: '#FFFFFF',
    gold: '#FFD700',
};

interface Props {
    onFinish: () => void; // appelé après l'animation
}

export default function SplashScreen({ onFinish }: Props) {
    const logoScale   = useRef(new Animated.Value(0)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const textOpacity = useRef(new Animated.Value(0)).current;
    const subOpacity  = useRef(new Animated.Value(0)).current;
    const circleScale = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.sequence([
            // 1. Cercle de fond
            Animated.timing(circleScale, {
                toValue: 1, duration: 600, useNativeDriver: true,
            }),
            // 2. Logo apparaît
            Animated.parallel([
                Animated.spring(logoScale, {
                    toValue: 1, friction: 5, tension: 80, useNativeDriver: true,
                }),
                Animated.timing(logoOpacity, {
                    toValue: 1, duration: 400, useNativeDriver: true,
                }),
            ]),
            // 3. Titre
            Animated.timing(textOpacity, {
                toValue: 1, duration: 400, useNativeDriver: true,
            }),
            // 4. Sous-titre
            Animated.timing(subOpacity, {
                toValue: 1, duration: 400, useNativeDriver: true,
            }),
            // 5. Attendre 1.2s avant de passer
            Animated.delay(1200),
        ]).start(() => onFinish());
    }, [circleScale, logoOpacity, logoScale, onFinish, subOpacity, textOpacity]);

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor={C.primary} />

            {/* Cercles décoratifs */}
            <Animated.View style={[s.circle1, { transform: [{ scale: circleScale }] }]} />
            <Animated.View style={[s.circle2, { transform: [{ scale: circleScale }] }]} />
            <View style={s.circle3} />

            {/* Logo + Nom */}
            <View style={s.center}>
                <Animated.View style={[s.logoWrap, {
                    opacity: logoOpacity,
                    transform: [{ scale: logoScale }],
                }]}>
                    <View style={s.logoInner}>
                        {/* Remplacement de l'icône par ton image */}
                        <Image
                            source={require('../assets/logos/logo.png')} // <-- Ajuste le chemin selon ton projet
                            style={s.logoImage}
                            resizeMode="contain"
                        />
                    </View>
                </Animated.View>

                <Animated.Text style={[s.appName, { opacity: textOpacity }]}>
                    وكيلي
                </Animated.Text>

                <Animated.Text style={[s.tagline, { opacity: subOpacity }]}>
                    نظام إدارة الوكلاء الماليين
                </Animated.Text>
            </View>

            {/* Version */}
            <Animated.Text style={[s.version, { opacity: subOpacity }]}>
                الإصدار 1.0.0
            </Animated.Text>
        </View>
    );
}

const s = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: C.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },

    // Cercles décoratifs
    circle1: {
        position: 'absolute', top: -80, right: -80,
        width: 300, height: 300, borderRadius: 150,
        backgroundColor: 'rgba(255,255,255,0.08)',
    },
    circle2: {
        position: 'absolute', bottom: -60, left: -60,
        width: 250, height: 250, borderRadius: 125,
        backgroundColor: 'rgba(255,255,255,0.06)',
    },
    circle3: {
        position: 'absolute', top: height * 0.3, left: -40,
        width: 120, height: 120, borderRadius: 60,
        backgroundColor: 'rgba(255,255,255,0.04)',
    },

    center: { alignItems: 'center' },

    // Logo Container
    logoWrap: {
        width: 110, height: 110, borderRadius: 30,
        backgroundColor: 'rgba(255,255,255,1)', // Changé en blanc opaque pour faire ressortir ton logo dégradé
        justifyContent: 'center', alignItems: 'center',
        marginBottom: 28,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.2,
        shadowRadius: 15,
        elevation: 15,
    },
    logoInner: {
        width: 90, height: 90,
        justifyContent: 'center',
        alignItems: 'center',
    },
    // Style ajouté pour l'image du logo
    logoImage: {
        width: 75,
        height: 75,
    },

    appName: {
        fontSize: 42, fontWeight: '900',
        color: C.white, marginBottom: 12,
        letterSpacing: 2,
    },
    tagline: {
        fontSize: 15, color: 'rgba(255,255,255,0.8)',
        fontWeight: '500', letterSpacing: 0.5,
    },

    version: {
        position: 'absolute', bottom: 40,
        fontSize: 12, color: 'rgba(255,255,255,0.5)',
    },
});