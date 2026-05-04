import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import apiClient from '../api/client';

const C = {
  navy: '#1B2B5B',
  bg: '#F0F2FA',
  white: '#FFFFFF',
  border: '#E4E7F0',
  bodyText: '#6B7280',
};

export default function FormOverviewScreen({ route, navigation }) {
  const { session_id, fields, total_fields, language, form_summary } = route.params;
  const [promptPlaying, setPromptPlaying] = useState(false);
  const soundRef = useRef(null);

  useEffect(() => {
    playSummary();
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const playSummary = useCallback(async () => {
    if (!form_summary) return;
    soundRef.current && await soundRef.current.unloadAsync().catch(() => {});
    soundRef.current = null;
    setPromptPlaying(true);
    try {
      const response = await apiClient.post(
        '/tts/speak',
        { text: form_summary, language, slow: false },
        { responseType: 'arraybuffer', headers: { 'Content-Type': 'application/json' } }
      );
      const bytes = new Uint8Array(response.data);
      let binary = '';
      bytes.forEach((b) => (binary += String.fromCharCode(b)));
      const base64 = btoa(binary);
      const { sound } = await Audio.Sound.createAsync({ uri: `data:audio/mpeg;base64,${base64}` });
      soundRef.current = sound;
      await sound.playAsync();
      sound.setOnPlaybackStatusUpdate((st) => { if (st.didJustFinish) setPromptPlaying(false); });
    } catch {
      setPromptPlaying(false);
    }
  }, [form_summary, language]);

  const handleBegin = () => {
    soundRef.current?.unloadAsync().catch(() => {});
    navigation.replace('VoiceInteraction', { session_id, fields, total_fields, language });
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={s.header}>
        <Text style={[s.headerTitle, { color: C.navy }]}>Form Overview</Text>
      </View>

      <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Summary Card */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Ionicons name="information-circle-outline" size={24} color={C.navy} />
            <Text style={[s.cardTitle, { color: C.navy }]}>About this Form</Text>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={playSummary} disabled={promptPlaying}>
              {promptPlaying
                ? <ActivityIndicator size="small" color={C.bodyText} />
                : <Ionicons name="volume-medium-outline" size={24} color={C.bodyText} />
              }
            </TouchableOpacity>
          </View>
          <Text style={[s.summaryText, { color: C.bodyText }]}>{form_summary}</Text>
        </View>

        {/* Fields List Card */}
        <View style={[s.card, { marginTop: 16 }]}>
          <Text style={[s.cardTitle, { color: C.navy, marginBottom: 12 }]}>Information Required ({total_fields})</Text>
          {fields.map((f, i) => (
            <View key={i} style={s.fieldItem}>
              <View style={s.fieldNumberWrap}>
                <Text style={s.fieldNumber}>{i + 1}</Text>
              </View>
              <Text style={[s.fieldLabel, { color: C.navy }]}>{f.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <View style={s.footer}>
        <TouchableOpacity
          style={[s.beginBtn, { backgroundColor: C.navy }]}
          onPress={handleBegin}
        >
          <Text style={s.beginBtnText}>Begin Filling Form</Text>
          <Ionicons name="arrow-forward" size={20} color={C.white} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4E7F0',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  body: { flex: 1, padding: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  summaryText: { fontSize: 15, lineHeight: 22 },
  fieldItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2FA',
  },
  fieldNumberWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E4E7F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fieldNumber: { fontSize: 13, fontWeight: '700', color: '#1B2B5B' },
  fieldLabel: { fontSize: 15, fontWeight: '500', flex: 1 },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 30,
    backgroundColor: 'rgba(240, 242, 250, 0.95)',
  },
  beginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 50,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
    gap: 8,
  },
  beginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
