import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  StyleSheet,
} from 'react-native';

const C = {
  navy: '#1B2B5B',
  orange: '#F5A623',
  bg: '#F0F2FA',
  white: '#FFFFFF',
  border: '#E4E7F0',
  bodyText: '#6B7280',
};

const LANGUAGES = [
  { code: 'en', label: 'English', script: 'A' },
  { code: 'hi', label: 'Hindi',   script: 'अ' },
  { code: 'ta', label: 'Tamil',   script: 'அ' },
  { code: 'te', label: 'Telugu',  script: 'అ' },
];

export default function WelcomeScreen({ navigation, route }) {
  const [language, setLanguage] = useState(
    route?.params?.language || 'en'
  );

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={s.container}>
        {/* Hero Icon */}
        <View style={[s.heroBox, { backgroundColor: C.navy }]}>
          <Text style={s.heroIcon}>📄</Text>
        </View>

        {/* App name + tagline */}
        <Text style={[s.appName, { color: C.navy }]}>DocVoice</Text>
        <Text style={[s.tagline, { color: C.bodyText }]}>
          Your documents, spoken in your language.
        </Text>

        {/* Language section */}
        <Text style={[s.sectionTitle, { color: C.navy }]}>Select Language</Text>

        <View style={s.grid}>
          {LANGUAGES.map((lang) => {
            const selected = language === lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                onPress={() => setLanguage(lang.code)}
                activeOpacity={0.75}
                style={[
                  s.langCard,
                  {
                    backgroundColor: C.white,
                    borderColor: selected ? C.navy : C.border,
                    borderWidth: selected ? 2 : 1.5,
                  },
                ]}
              >
                <Text style={[s.langScript, { color: C.navy }]}>{lang.script}</Text>
                <Text style={[s.langName, { color: C.navy }]}>{lang.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* CTA */}
        <TouchableOpacity
          onPress={() => navigation.navigate('Upload', { language })}
          activeOpacity={0.85}
          style={[s.ctaBtn, { backgroundColor: C.orange }]}
        >
          <Text style={s.ctaText}>Start  →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 48,
    paddingBottom: 32,
  },
  heroBox: {
    width: 88,
    height: 88,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heroIcon: { fontSize: 40 },
  appName: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5, marginBottom: 8 },
  tagline: { fontSize: 15, textAlign: 'center', marginBottom: 44, lineHeight: 22 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 20 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
    justifyContent: 'space-between',
    marginBottom: 44,
  },
  langCard: {
    width: '47%',
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  langScript: { fontSize: 26, fontWeight: '700', marginBottom: 6 },
  langName: { fontSize: 14, fontWeight: '600' },
  ctaBtn: {
    width: '100%',
    paddingVertical: 18,
    borderRadius: 50,
    alignItems: 'center',
  },
  ctaText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
