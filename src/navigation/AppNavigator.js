// src/navigation/AppNavigator.js
import React, { useState, useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';

import SplashScreen            from '../screens/SplashScreen';
import OnboardingScreen        from '../screens/OnboardingScreen';

import RegisterScreen          from '../screens/Registerscreen';
import DashboardScreen         from '../screens/DashboardScreen';


import AddFundsScreen          from '../screens/AddFundsScreen';
import ExpensesScreen          from '../screens/ExpensesScreen';
import TransactionsScreen      from '../screens/TransactionsScreen';
import ReportsScreen           from '../screens/ReportsScreen';

import ProfileScreen           from '../screens/ProfileScreen';
import EditProfileScreen       from '../screens/EditProfileScreen';
import SecurityScreen          from '../screens/SecurityScreen';
import NotificationsScreen     from '../screens/NotificationsScreen';
import NotificationsListScreen from '../screens/NotificationsListScreen';

import DepositsScreen          from '../screens/DepositsScreen';
import InitialBalanceScreen    from '../screens/InitialBalanceScreen';
import AgenciesScreen          from "../screens/Agenciesscreen";
import LoginScreen             from "../screens/ Loginscreen";
import Deposit2Screen from "../screens/Deposit2screen";
import Withdraw2Screen from "../screens/Withdraw2screen";
import Commission2Screen from "../screens/Commission2screen";
import TransfertScreen from "../screens/TransfertScreen";
import DeviseBalanceScreen from "../screens/Devisebalancescreen";

const Stack = createNativeStackNavigator();
const ONBOARD_KEY  = '@wekily_onboarding_done';

export default function AppNavigator() {
    // ✅ CORRECTION : On utilise directement l'état global partagé et atomique du contexte
    const { isLoggedIn, loading, isNewUser, setIsNewUser } = useAuth();

    const [showSplash,     setShowSplash]     = useState(true);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const [checkingStore,  setCheckingStore]  = useState(true);

    // ── Vérifier AsyncStorage uniquement pour l'Onboarding ────────────────────
    useEffect(() => {
        const check = async () => {
            try {
                const done = await AsyncStorage.getItem(ONBOARD_KEY);
                setShowOnboarding(done === null);
            } catch {
                setShowOnboarding(false);
            } finally {
                setCheckingStore(false);
            }
        };
        check();
    }, []);

    // ✅ Attendre la restauration globale du contexte de l'application
    if (checkingStore || loading) { return null; }

    // ══ SPLASH ════════════════════════════════════════════════
    if (showSplash) {
        return (
            <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Splash">
                    {() => <SplashScreen onFinish={() => setShowSplash(false)} />}
                </Stack.Screen>
            </Stack.Navigator>
        );
    }

    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            {isLoggedIn ? (
                <>
                    {/* ✅ FLUX GARANTI : Si le contexte indique un nouvel utilisateur,
                        InitialBalance est injecté à l'index 0 de manière 100% synchrone avec le login.
                        Aucun risque de race condition avec AsyncStorage ici. */}
                    {isNewUser ? (
                        <Stack.Screen name="InitialBalance">
                            {(props) => (
                                <InitialBalanceScreen
                                    {...props}
                                    onDone={() => setIsNewUser(false)}
                                />
                            )}
                        </Stack.Screen>
                    ) : (
                        // Quand isNewUser est false, le Dashboard prend la première place automatiquement
                        <Stack.Screen name="Dashboard" component={DashboardScreen} />
                    )}

                    {/* Écrans secondaires et de secours */}
                    {!isNewUser && <Stack.Screen name="InitialBalance" component={InitialBalanceScreen} />}
                    {isNewUser && <Stack.Screen name="Dashboard" component={DashboardScreen} />}
                    <Stack.Screen name="devise"           component={DeviseBalanceScreen}           />
                    <Stack.Screen name="transfert"           component={TransfertScreen}           />
                    <Stack.Screen name="Withdraw"           component={Withdraw2Screen}           />
                    <Stack.Screen name="Deposit"            component={Deposit2Screen}            />
                    <Stack.Screen name="AddFunds"           component={AddFundsScreen}           />
                    <Stack.Screen name="Expenses"           component={ExpensesScreen}           />
                    <Stack.Screen name="Transactions"       component={TransactionsScreen}       />
                    <Stack.Screen name="Reports"            component={ReportsScreen}            />
                    <Stack.Screen name="Agencies"           component={AgenciesScreen}           />
                    <Stack.Screen name="Profile"            component={ProfileScreen}            />
                    <Stack.Screen name="EditProfile"        component={EditProfileScreen}        />
                    <Stack.Screen name="Security"           component={SecurityScreen}           />
                    <Stack.Screen name="Notifications"      component={NotificationsScreen}      />
                    <Stack.Screen name="NotificationsList"  component={NotificationsListScreen}  />
                    <Stack.Screen name="commission"         component={Commission2Screen}         />
                    <Stack.Screen name="Deposits"           component={DepositsScreen}           />
                </>
            ) : (
                <>
                    {showOnboarding && (
                        <Stack.Screen name="Onboarding">
                            {(props) => (
                                <OnboardingScreen
                                    {...props}
                                    onDone={async () => {
                                        await AsyncStorage.setItem(ONBOARD_KEY, 'done');
                                        setShowOnboarding(false);
                                    }}
                                />
                            )}
                        </Stack.Screen>
                    )}
                    <Stack.Screen name="Login"    component={LoginScreen}    />
                    <Stack.Screen name="Register" component={RegisterScreen} />
                </>
            )}
        </Stack.Navigator>
    );
}