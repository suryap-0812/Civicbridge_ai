import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  SafeAreaView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import apiClient from '../api/client';

const C = { navy: '#1B2B5B', bg: '#F0F2FA', white: '#FFFFFF', bodyText: '#6B7280', border: '#E4E7F0' };

const STEPS = [
  { id: 1, label: 'Uploading document', icon: '📤' },
  { id: 2, label: 'Running OCR & layout detection', icon: '🔍' },
  { id: 3, label: 'Extracting form fields', icon: '📋' },
];

export default function ProcessingScreen({ route, navigation }) {
  const { formData } = route.params;
  const [step, setStep] = useState(1);

  const spinAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Spin animation
    Animated.loop(
      Animated.timing(spinAnim, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true })
    ).start();

    // Fade in
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();

    let mounted = true;
    const run = async () => {
      try {
        const createRes = await apiClient.post('/sessions/create', formData);
        const { session_id } = createRes.data;
        if (!mounted) return;

        setStep(2);
        await new Promise((r) => setTimeout(r, 1000));

        const fieldsRes = await apiClient.get(`/sessions/${session_id}/fields`);
        const { fields, total_fields, form_summary } = fieldsRes.data;
        if (!mounted) return;

        setStep(3);
        await new Promise((r) => setTimeout(r, 800));

        const language = formData?._parts?.find?.(([ k]) => k === 'language')?.[1] || 'en';
        navigation.replace('FormOverview', { session_id, fields, total_fields, language, form_summary });
      } catch (err) {
        if (mounted) {
          Alert.alert('Processing Failed', 'Could not process the form. Make sure the backend is running.', [
            { text: 'Go Back', onPress: () => navigation.goBack() },
          ]);
        }
      }
    };
    run();
    return () => { mounted = false; };
  }, []);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <Animated.View style={[s.container, { opacity: fadeAnim }]}>
        {/* Spinner */}
        <View style={s.spinnerWrap}>
          <Animated.View style={[s.spinnerRing, { transform: [{ rotate: spin }] }]} />
          <View style={[s.spinnerCore, { backgroundColor: C.navy }]}>
            <Text style={{ fontSize: 28 }}>📄</Text>
          </View>
        </View>

        {/* Title */}
        <Text style={[s.title, { color: C.navy }]}>Analysing your form</Text>
        <Text style={[s.subtitle, { color: C.bodyText }]}>
          Our AI is reading your document to construct a custom voice-guided form.
        </Text>

        {/* Steps */}
        <View style={s.stepsCard}>
          {STEPS.map((st) => {
            const done = step > st.id;
            const active = step === st.id;
            return (
              <View key={st.id} style={[s.stepRow, st.id < STEPS.length && s.stepRowBorder]}>
                <View style={[
                  s.stepDot,
                  done ? { backgroundColor: '#22C55E', borderColor: '#22C55E' } :
                  active ? { backgroundColor: C.navy, borderColor: C.navy } :
                  { backgroundColor: C.white, borderColor: C.border },
                ]}>
                  {done
                    ? <Text style={{ fontSize: 10, color: C.white }}>✓</Text>
                    : active
                    ? <ActivityIndicator size="small" color={C.white} />
                    : null
                  }
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[s.stepLabel, {
                    color: done || active ? C.navy : '#C7CCE0',
                    fontWeight: done || active ? '700' : '500',
                  }]}>
                    {st.icon}  {st.label}
                  </Text>
                </View>
                {done && <Text style={{ color: '#22C55E', fontSize: 12, fontWeight: '600' }}>Done</Text>}
                {active && <Text style={{ color: C.navy, fontSize: 12, fontWeight: '600' }}>Running...</Text>}
              </View>
            );
          })}
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  spinnerWrap: { width: 100, height: 100, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  spinnerRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#1B2B5B',
    borderTopColor: 'transparent',
  },
  spinnerCore: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 40 },
  stepsCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  stepRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F2FA' },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 13, lineHeight: 18 },
});
