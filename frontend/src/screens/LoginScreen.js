import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { setAuthToken } from '../api/client';

const C = {
  navy: '#1B2B5B',
  orange: '#F5A623',
  bg: '#F0F2FA',
  white: '#FFFFFF',
  inputBorder: '#E4E7F0',
  bodyText: '#6B7280',
  labelText: '#9CA3AF',
};

export default function LoginScreen({ navigation }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [language, setLanguage] = useState('en');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === 'register';

  const langOptions = [
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'HI' },
    { code: 'ta', label: 'TA' },
    { code: 'te', label: 'TE' },
  ];

  const handleSubmit = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your username and password.');
      return;
    }
    if (isRegister && password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const payload = isRegister
        ? { username, password, language, full_name: fullName }
        : { username, password };
      const res = await apiClient.post(endpoint, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      setAuthToken(res.data.access_token);
      navigation.replace('Welcome', { language: res.data.language || language });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) Alert.alert('Username taken', 'Please choose a different username.');
      else if (status === 401) Alert.alert('Login failed', 'Invalid username or password.');
      else Alert.alert('Error', err?.response?.data?.detail || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[s.safeArea, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* App title */}
          <Text style={[s.appTitle, { color: C.navy }]}>DocVoice</Text>

          {/* Card */}
          <View style={s.card}>
            <Text style={[s.cardHeading, { color: C.navy }]}>
              {isRegister ? 'Create Account' : 'Welcome Back'}
            </Text>
            <Text style={[s.cardSubtitle, { color: C.bodyText }]}>
              Sign in to continue or create a new account.
            </Text>

            {/* Mode toggle */}
            <View style={s.toggleRow}>
              {['login', 'register'].map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMode(m)}
                  style={[
                    s.toggleBtn,
                    mode === m
                      ? { backgroundColor: C.navy }
                      : { backgroundColor: 'transparent' },
                  ]}
                >
                  <Text
                    style={[
                      s.toggleText,
                      { color: mode === m ? C.white : C.bodyText },
                    ]}
                  >
                    {m === 'login' ? 'Login' : 'Register'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Full name (register) */}
            {isRegister && (
              <View style={s.fieldWrap}>
                <Text style={[s.fieldLabel, { color: C.labelText }]}>FULL NAME</Text>
                <View style={[s.inputRow, { borderColor: C.inputBorder }]}>
                  <Ionicons name="person-outline" size={18} color={C.labelText} style={s.inputIcon} />
                  <TextInput
                    style={s.input}
                    placeholder="Your full name"
                    placeholderTextColor={C.inputBorder}
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                  />
                </View>
              </View>
            )}

            {/* Username */}
            <View style={s.fieldWrap}>
              <Text style={[s.fieldLabel, { color: C.labelText }]}>USERNAME</Text>
              <View style={[s.inputRow, { borderColor: C.inputBorder }]}>
                <Ionicons name="person-circle-outline" size={18} color={C.labelText} style={s.inputIcon} />
                <TextInput
                  style={s.input}
                  placeholder="Enter username"
                  placeholderTextColor={C.inputBorder}
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            {/* Password */}
            <View style={s.fieldWrap}>
              <Text style={[s.fieldLabel, { color: C.labelText }]}>PASSWORD</Text>
              <View style={[s.inputRow, { borderColor: C.inputBorder }]}>
                <Ionicons name="lock-closed-outline" size={18} color={C.labelText} style={s.inputIcon} />
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="••••••••"
                  placeholderTextColor={C.inputBorder}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ paddingRight: 4 }}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={C.labelText}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Preferred language */}
            <View style={[s.langBox, { borderColor: C.inputBorder }]}>
              <Text style={[s.fieldLabel, { color: C.labelText, marginBottom: 10 }]}>
                PREFERRED LANGUAGE
              </Text>
              <View style={s.langRow}>
                {langOptions.map((l) => (
                  <TouchableOpacity
                    key={l.code}
                    onPress={() => setLanguage(l.code)}
                    style={[
                      s.langBtn,
                      language === l.code
                        ? { backgroundColor: C.navy, borderColor: C.navy }
                        : { backgroundColor: C.white, borderColor: C.inputBorder },
                    ]}
                  >
                    <Text
                      style={[
                        s.langBtnText,
                        { color: language === l.code ? C.white : C.navy },
                      ]}
                    >
                      {l.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* CTA */}
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              style={[s.ctaBtn, { backgroundColor: C.orange }]}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <Text style={s.ctaBtnText}>
                  Continue {'→'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', paddingVertical: 32, paddingHorizontal: 20 },
  appTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginBottom: 28 },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  cardHeading: { fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  cardSubtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F0F2FA',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  toggleText: { fontSize: 14, fontWeight: '700' },
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#FAFBFF',
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 14, color: '#1B2B5B', fontWeight: '500' },
  langBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
    backgroundColor: '#FAFBFF',
  },
  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  langBtnText: { fontSize: 13, fontWeight: '700' },
  ctaBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
