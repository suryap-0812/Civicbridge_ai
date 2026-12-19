import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
  SafeAreaView,
  StatusBar,
  TextInput,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import apiClient from '../api/client';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';

const C = {
  navy: '#1B2B5B',
  orange: '#F5A623',
  bg: '#F0F2FA',
  white: '#FFFFFF',
  border: '#E4E7F0',
  bodyText: '#6B7280',
  salmon: '#FDDEDE',
  salmonText: '#E11D48',
  green: '#D1FAE5',
  greenText: '#059669',
};

export default function VoiceInteractionScreen({ route, navigation }) {
  const { session_id, fields, total_fields, language = 'en', editFieldIndex } = route.params;

  const [currentIndex, setCurrentIndex] = useState(
    editFieldIndex !== undefined ? editFieldIndex : 0
  );
  const [recording, setRecording] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [promptPlaying, setPromptPlaying] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [listeningText, setListeningText] = useState('');
  const [typeModalVisible, setTypeModalVisible] = useState(false);
  const [typedText, setTypedText] = useState('');

  const soundRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const dotAnim = useRef(new Animated.Value(0)).current;

  const currentField = fields[currentIndex];
  const isEditing = editFieldIndex !== undefined;

  // Dot animation for "Listening..."
  useEffect(() => {
    let anim;
    if (recording) {
      anim = Animated.loop(
        Animated.sequence([
          Animated.timing(dotAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(dotAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
        ])
      );
      anim.start();
      // Pulse ring
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.25, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      ).start();
    } else {
      anim && anim.stop();
      pulseAnim.setValue(1);
    }
    return () => anim && anim.stop();
  }, [recording]);

  useEffect(() => {
    playPrompt();
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, [currentIndex]);

  const playPrompt = useCallback(async () => {
    if (!currentField) return;
    soundRef.current && await soundRef.current.unloadAsync().catch(() => {});
    soundRef.current = null;
    setPromptPlaying(true);
    try {
      const response = await apiClient.post(
        '/tts/speak',
        { text: currentField.explanation || currentField.label, language, slow: false },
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
  }, [currentIndex, language]);

  async function startRecording() {
    setLastResult(null);
    setListeningText('');
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') { Alert.alert('Permission required', 'Allow microphone access.'); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(rec);
      setListeningText('Listening...');
    } catch (err) {
      Alert.alert('Error', 'Could not start recording.');
    }
  }

  async function stopRecording() {
    if (!recording) return;
    const rec = recording;
    setRecording(null);
    setListeningText('');
    try {
      await rec.stopAndUnloadAsync();
      await submitResponse(rec.getURI());
    } catch {
      Alert.alert('Error', 'Recording failed. Please try again.');
    }
  }

  async function submitResponse(audioUri, skipField = false, manualText = null) {
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append('field_index', String(currentField.field_index));
      if (manualText) {
        formData.append('text_response', manualText);
      } else if (skipField || !audioUri) {
        formData.append('text_response', 'Skipped');
      } else {
        formData.append('audio', { uri: audioUri, name: `field_${currentField.field_index}.m4a`, type: 'audio/m4a' });
      }
      const res = await apiClient.post(`/sessions/${session_id}/respond`, formData);
      const { extracted_value, is_valid, validation_message, next_field_index } = res.data;
      setLastResult({ extracted_value, is_valid, validation_message });
      await new Promise((r) => setTimeout(r, is_valid ? 700 : 1400));
      if (next_field_index >= total_fields || isEditing) {
        navigation.replace('Review', { session_id });
      } else {
        setCurrentIndex(next_field_index);
        setLastResult(null);
      }
    } catch {
      Alert.alert('Error', 'Failed to process. Please try again.');
    } finally {
      setProcessing(false);
    }
  }

  const handleTypeSubmit = () => {
    if (!typedText.trim()) return;
    setTypeModalVisible(false);
    submitResponse(null, false, typedText.trim());
    setTypedText('');
  };

  if (!currentField) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
        <ActivityIndicator color={C.navy} size="large" style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  const progress = ((currentIndex + 1) / total_fields) * 100;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.headerSideBtn}>
          <Ionicons name="close" size={22} color={C.navy} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.navy }]}>DocVoice</Text>
        <TouchableOpacity style={s.headerSideBtn}>
          <Ionicons name="person-circle-outline" size={26} color={C.navy} />
        </TouchableOpacity>
      </View>

      {/* Progress bar */}
      <View style={s.progressWrap}>
        <View style={s.progressMeta}>
          <Text style={[s.progressLabel, { color: C.bodyText }]}>
            {currentField.label || 'Form Field'}
          </Text>
          <Text style={[s.progressStep, { color: C.navy }]}>
            Step {currentIndex + 1} of {total_fields}
          </Text>
        </View>
        <View style={[s.progressTrack, { backgroundColor: C.border }]}>
          <View style={[s.progressFill, { width: `${progress}%`, backgroundColor: C.navy }]} />
        </View>
      </View>

      <View style={s.body}>
        {/* Field card */}
        <View style={s.fieldCard}>
          {/* Badges row */}
          <View style={s.badgeRow}>
            <View style={[s.typeBadge, { backgroundColor: C.navy }]}>
              <Text style={s.typeBadgeText}>{currentField.data_type || 'Text'}</Text>
            </View>
            {currentField.is_mandatory && (
              <View style={[s.reqBadge, { backgroundColor: C.salmon }]}>
                <Text style={[s.reqBadgeText, { color: C.salmonText }]}>Required</Text>
              </View>
            )}
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={playPrompt} disabled={promptPlaying}>
              {promptPlaying
                ? <ActivityIndicator size="small" color={C.bodyText} />
                : <Ionicons name="volume-medium-outline" size={22} color={C.bodyText} />
              }
            </TouchableOpacity>
          </View>

          {/* Field label */}
          <Text style={[s.fieldLabel, { color: C.navy }]}>{currentField.label}</Text>

          {/* Hint text */}
          <Text style={[s.fieldHint, { color: C.bodyText }]}>
            {currentField.explanation || `Please state your ${currentField.label?.toLowerCase() || 'answer'}.`}
          </Text>

          {/* Listening box */}
          <View style={s.listeningBox}>
            {lastResult ? (
              <Text style={[s.listeningText, {
                color: lastResult.is_valid ? C.greenText : C.salmonText,
                fontStyle: 'normal',
                fontWeight: '600',
              }]}>
                {lastResult.is_valid
                  ? `✓  ${lastResult.extracted_value}`
                  : `⚠  ${lastResult.validation_message}`}
              </Text>
            ) : (
              <Text style={[s.listeningText, { color: '#C7CCE0' }]}>
                {listeningText || 'Tap mic to begin...'}
              </Text>
            )}
          </View>
        </View>

        <View style={{ flex: 1 }} />

        {/* Mic button */}
        {processing ? (
          <View style={s.processingWrap}>
            <ActivityIndicator color={C.navy} size="large" />
            <Text style={[s.tapLabel, { color: C.bodyText, marginTop: 12 }]}>Processing...</Text>
          </View>
        ) : (
          <>
            <View style={s.micWrap}>
              {/* Outer ring */}
              <Animated.View
                style={[
                  s.micRing,
                  {
                    borderColor: recording ? '#C7CCE0' : '#DDE0EC',
                    transform: [{ scale: pulseAnim }],
                  },
                ]}
              />
              {/* Mic button */}
              <TouchableOpacity
                onPress={recording ? stopRecording : startRecording}
                activeOpacity={0.85}
                style={[s.micBtn, { backgroundColor: C.navy }]}
              >
                <Ionicons name={recording ? 'stop' : 'mic'} size={36} color={C.white} />
              </TouchableOpacity>
            </View>

            <Text style={[s.tapLabel, { color: C.bodyText }]}>
              {recording ? 'Tap to stop recording' : 'Tap to start recording'}
            </Text>

            {/* Skip / Type row */}
            <View style={s.actionRow}>
              <TouchableOpacity
                onPress={() => submitResponse(null, true)}
                style={[s.actionBtn, { borderColor: C.navy, borderWidth: 1.5 }]}
              >
                <Text style={[s.actionBtnText, { color: C.navy }]}>Skip Field</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTypeModalVisible(true)}
                style={[s.actionBtn, { backgroundColor: '#E4E7F0', borderColor: 'transparent' }]}
              >
                <Ionicons name="keypad-outline" size={16} color={C.bodyText} style={{ marginRight: 6 }} />
                <Text style={[s.actionBtnText, { color: C.bodyText }]}>Type</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Type Modal */}
      <Modal visible={typeModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <TouchableOpacity style={s.modalOverlay} onPress={() => setTypeModalVisible(false)} />
          <View style={s.modalCard}>
            <Text style={[s.modalTitle, { color: C.navy }]}>Type your answer</Text>
            <Text style={[s.modalSub, { color: C.bodyText }]}>{currentField.label}</Text>
            <TextInput
              style={[s.modalInput, { borderColor: C.border, color: C.navy }]}
              placeholder="Enter your answer..."
              placeholderTextColor="#C7CCE0"
              value={typedText}
              onChangeText={setTypedText}
              autoFocus
              multiline
            />
            <View style={s.modalBtns}>
              <TouchableOpacity onPress={() => setTypeModalVisible(false)} style={s.modalCancel}>
                <Text style={{ color: C.bodyText, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleTypeSubmit}
                style={[s.modalSubmit, { backgroundColor: C.navy }]}
              >
                <Text style={{ color: C.white, fontWeight: '700' }}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4E7F0',
  },
  headerSideBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  progressWrap: { paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF' },
  progressMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 12, fontWeight: '600' },
  progressStep: { fontSize: 12, fontWeight: '700' },
  progressTrack: { height: 5, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },
  fieldCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  typeBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  typeBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  reqBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  reqBadgeText: { fontSize: 12, fontWeight: '700' },
  fieldLabel: { fontSize: 22, fontWeight: '800', marginBottom: 8, lineHeight: 28 },
  fieldHint: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
  listeningBox: {
    borderWidth: 1.5,
    borderColor: '#DDE0EC',
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 14,
    minHeight: 52,
    justifyContent: 'center',
  },
  listeningText: { fontSize: 14, fontStyle: 'italic' },
  processingWrap: { alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  micWrap: { alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  micRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 12,
  },
  micBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  tapLabel: { textAlign: 'center', fontSize: 13, fontWeight: '500', marginBottom: 28 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 14, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  modalSub: { fontSize: 13, marginBottom: 16 },
  modalInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  modalBtns: { flexDirection: 'row', gap: 12 },
  modalCancel: {
    flex: 1, paddingVertical: 14, borderRadius: 50, borderWidth: 1.5,
    borderColor: '#E4E7F0', alignItems: 'center',
  },
  modalSubmit: { flex: 1, paddingVertical: 14, borderRadius: 50, alignItems: 'center' },
});
