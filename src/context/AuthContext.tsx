import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = '@wekily_token';
const USER_KEY  = '@wekily_user';
const NEW_USER_KEY = '@wekily_new_user';

interface AuthUser {
    agentId: number;
    name:    string;
    role:    string;
    token:   string;
}

interface AuthContextType {
    user:      AuthUser | null;
    isNewUser: boolean;
    login:     (userData: AuthUser, isFirstTime?: boolean) => void;
    setIsNewUser: (val: boolean) => void;
    logout:    () => void;
    isLoggedIn: boolean;
    loading:   boolean;
    getToken:  () => string | null; // ✅ Ajouté au type
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isNewUser: false,
    login: () => {},
    setIsNewUser: () => {},
    logout: () => {},
    isLoggedIn: false,
    loading: true,
    getToken: () => null, // ✅ Valeur par défaut
});

export const useAuth = () => useContext(AuthContext);

let _globalToken: string | null = null;
export const getGlobalToken = () => _globalToken;

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isNewUser, setIsNewUserLocal] = useState<boolean>(false);
    const [loading, setLoading] = useState(true);

    // ── Restaurer la session au démarrage ────────────────────────
    useEffect(() => {
        const restore = async () => {
            try {
                const storedUser = await AsyncStorage.getItem(USER_KEY);
                const storedNewUser = await AsyncStorage.getItem(NEW_USER_KEY);

                if (storedUser) {
                    const parsed: AuthUser = JSON.parse(storedUser);
                    _globalToken = parsed.token;
                    setUser(parsed);
                }

                if (storedNewUser === 'true') {
                    setIsNewUserLocal(true);
                }
            } catch (e) {
                console.warn('[AuthContext] restore error:', e);
            } finally {
                setLoading(false);
            }
        };
        restore();
    }, []);

    // ── Login & Register Flux ───────────────────────────────────
    const login = (userData: AuthUser, isFirstTime = false): void => {
        _globalToken = userData.token;

        setIsNewUserLocal(isFirstTime);
        setUser(userData);

        if (isFirstTime) {
            AsyncStorage.setItem(NEW_USER_KEY, 'true').catch(console.warn);
        } else {
            AsyncStorage.removeItem(NEW_USER_KEY).catch(console.warn);
        }
        AsyncStorage.setItem(USER_KEY, JSON.stringify(userData)).catch(console.warn);
        AsyncStorage.setItem(TOKEN_KEY, userData.token).catch(console.warn);
    };

    const setIsNewUser = (val: boolean): void => {
        setIsNewUserLocal(val);
        if (!val) {
            AsyncStorage.removeItem(NEW_USER_KEY).catch(console.warn);
        } else {
            AsyncStorage.setItem(NEW_USER_KEY, 'true').catch(console.warn);
        }
    };

    const logout = (): void => {
        _globalToken = null;
        setUser(null);
        setIsNewUserLocal(false);
        AsyncStorage.removeItem(USER_KEY).catch(console.warn);
        AsyncStorage.removeItem(TOKEN_KEY).catch(console.warn);
        AsyncStorage.removeItem(NEW_USER_KEY).catch(console.warn);
    };

    // ✅ Fonction qui extrait proprement le token de l'état actuel
    const getToken = () => user?.token ?? null;

    return (
        <AuthContext.Provider value={{
            user, isNewUser, login, setIsNewUser, logout,
            isLoggedIn: user !== null,
            loading,
            getToken, // ✅ Injecté dans le Provider
        }}>
            {children}
        </AuthContext.Provider>
    );
}