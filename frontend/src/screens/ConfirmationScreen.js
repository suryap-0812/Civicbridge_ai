import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Animated,
  Easing,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const C = { navy: '#1B2B5B', orange: '#F5A623', bg: '#F0F2FA', white: '#FFFFFF', bodyText: '#6B7280' };

export default function ConfirmationScreen({ route, navigation }) {
  const session_id = route?.params?.session_id;
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Pop-in sequence
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1, tension: 80, friction: 6, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(checkAnim, { toValue: 1, duration: 400, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={s.container}>
        {/* Success icon */}
        <Animated.View style={[s.iconWrap, { transform: [{ scale: scaleAnim }] }]}>
          <View style={[s.iconCircle, { backgroundColor: '#DCFCE7' }]}>
            <Animated.View style={{ transform: [{ scale: checkAnim }] }}>
              <Ionicons name="checkmark" size={56} color="#16A34A" />
            </Animated.View>
          </View>
        </Animated.View>

        {/* Text */}
        <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
          <Text style={[s.heading, { color: C.navy }]}>Submitted!</Text>
          <Text style={[s.subtext, { color: C.bodyText }]}>
            Your form has been successfully completed and securely submitted.
          </Text>

          {/* What's next card */}
          <View style={s.nextCard}>
            <Text style={[s.nextTitle, { color: C.navy }]}>What's next?</Text>
            {[
              { icon: 'document-text-outline', text: 'Your responses have been saved to the database.' },
              { icon: 'cloud-download-outline', text: 'Download the PDF summary from the export section.' },
              { icon: 'checkmark-circle-outline', text: 'A government officer will review your submission.' },
            ].map((item, i) => (
              <View key={i} style={s.nextRow}>
                <View style={[s.nextDot, { backgroundColor: '#EEF0F8' }]}>
                  <Ionicons name={item.icon} size={16} color={C.navy} />
                </View>
                <Text style={[s.nextText, { color: C.bodyText }]}>{item.text}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        <View style={{ flex: 1 }} />

        {/* Actions */}
        <Animated.View style={[s.btnGroup, { opacity: fadeAnim }]}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Welcome')}
            activeOpacity={0.85}
            style={[s.primaryBtn, { backgroundColor: C.orange }]}
          >
            <Ionicons name="add-circle-outline" size={20} color={C.white} />
            <Text style={s.primaryBtnText}>Start New Application</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 36 },
  iconWrap: { marginBottom: 28 },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#16A34A',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  heading: { fontSize: 32, fontWeight: '800', marginBottom: 10, letterSpacing: -0.5 },
  subtext: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 28, paddingHorizontal: 12 },
  nextCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  nextTitle: { fontSize: 15, fontWeight: '800', marginBottom: 16 },
  nextRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  nextDot: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  nextText: { flex: 1, fontSize: 13, lineHeight: 19, paddingTop: 6 },
  btnGroup: { width: '100%', gap: 12 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
    borderRadius: 50,
    width: '100%',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
