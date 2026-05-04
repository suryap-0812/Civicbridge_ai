import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Alert,
  StyleSheet,
} from 'react-native';
import apiClient from '../api/client';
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
  salmonBorder: '#FBBEC8',
  blue: '#EFF6FF',
  blueText: '#2563EB',
  blueBorder: '#BFDBFE',
};

const FIELD_ICONS = {
  name: 'person-outline',
  date: 'calendar-outline',
  dob: 'calendar-outline',
  phone: 'call-outline',
  mobile: 'call-outline',
  address: 'home-outline',
  aadhaar: 'card-outline',
  pin: 'location-outline',
  email: 'mail-outline',
  gender: 'people-outline',
  diagnosis: 'medical-outline',
  medication: 'medkit-outline',
};

function getFieldIcon(label = '') {
  const l = label.toLowerCase();
  for (const [key, icon] of Object.entries(FIELD_ICONS)) {
    if (l.includes(key)) return icon;
  }
  return 'document-text-outline';
}

export default function ReviewScreen({ route, navigation }) {
  const { session_id } = route.params;
  const [responses, setResponses] = useState([]);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingIndex, setEditingIndex] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', fetchAll);
    return unsub;
  }, [navigation]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [rev, fld] = await Promise.all([
        apiClient.get(`/sessions/${session_id}/review`),
        apiClient.get(`/sessions/${session_id}/fields`).catch(() => ({ data: { fields: [] } })),
      ]);
      setResponses(rev.data.responses || []);
      setFields(fld.data.fields || []);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (resp) => {
    Alert.alert(
      'Re-record Field',
      `Re-record "${resp.field_label}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Re-record',
          style: 'destructive',
          onPress: async () => {
            setEditingIndex(resp.field_index);
            try {
              await apiClient.delete(`/sessions/${session_id}/respond/${resp.field_index}`);
            } catch { /* non-fatal */ } finally {
              setEditingIndex(null);
            }
            navigation.navigate('VoiceInteraction', {
              session_id,
              fields,
              total_fields: fields.length,
              language: route.params?.language || 'en',
              editFieldIndex: resp.field_index,
            });
          },
        },
      ]
    );
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await apiClient.post(`/sessions/${session_id}/complete`);
      navigation.replace('Confirmation', { session_id });
    } catch {
      Alert.alert('Error', 'Could not submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDiscard = () => {
    Alert.alert('Discard Session', 'This will cancel the current form. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => navigation.navigate('Welcome') },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
        <ActivityIndicator color={C.navy} size="large" style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  const issueCount = responses.filter((r) => r.is_valid === false).length;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.navy} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.navy }]}>Review Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Section header */}
        <View style={s.sectionHeader}>
          <Text style={[s.sectionTitle, { color: C.navy }]}>Extraction Results</Text>
          {issueCount > 0 && (
            <View style={[s.issueBadge, { backgroundColor: C.salmon }]}>
              <Ionicons name="information-circle-outline" size={13} color={C.salmonText} />
              <Text style={[s.issueBadgeText, { color: C.salmonText }]}>
                {issueCount} Issue{issueCount > 1 ? 's' : ''} Found
              </Text>
            </View>
          )}
        </View>

        {/* Info banner */}
        <View style={s.infoBanner}>
          <Ionicons name="information-circle-outline" size={16} color={C.bodyText} />
          <Text style={[s.infoText, { color: C.bodyText }]}>
            Tap the pencil icon on any field to re-record or manually edit the extracted information.
          </Text>
        </View>

        {/* Field cards */}
        {responses.length === 0 && (
          <View style={s.emptyWrap}>
            <Ionicons name="document-outline" size={48} color={C.border} />
            <Text style={[s.emptyText, { color: C.bodyText }]}>No details found.</Text>
          </View>
        )}

        {responses.map((resp, idx) => {
          const hasIssue = resp.is_valid === false;
          const isEditing = editingIndex === resp.field_index;

          return (
            <View
              key={idx}
              style={[
                s.fieldCard,
                hasIssue ? { borderColor: C.salmonText, borderWidth: 1.5 } : { borderColor: C.border, borderWidth: 1 },
              ]}
            >
              {/* Top row: icon + label + badge */}
              <View style={s.cardTopRow}>
                <Ionicons
                  name={getFieldIcon(resp.field_label)}
                  size={16}
                  color={hasIssue ? C.salmonText : C.bodyText}
                  style={{ marginRight: 6 }}
                />
                <Text style={[s.cardLabel, { color: hasIssue ? C.salmonText : C.bodyText }]}>
                  {(resp.field_label || '').toUpperCase()}
                </Text>
                <View style={{ flex: 1 }} />
                {hasIssue ? (
                  <View style={[s.statusBadge, { backgroundColor: C.salmonText }]}>
                    <Ionicons name="warning-outline" size={11} color={C.white} />
                    <Text style={[s.statusBadgeText, { color: C.white }]}>Review</Text>
                  </View>
                ) : (
                  <View style={[s.statusBadge, { backgroundColor: C.blue, borderWidth: 1, borderColor: C.blueBorder }]}>
                    <Ionicons name="checkmark-circle-outline" size={11} color={C.blueText} />
                    <Text style={[s.statusBadgeText, { color: C.blueText }]}>Valid</Text>
                  </View>
                )}
              </View>

              {/* Error message */}
              {hasIssue && resp.validation_message ? (
                <Text style={[s.errorMsg, { color: C.salmonText }]}>
                  {resp.validation_message}
                </Text>
              ) : null}

              {/* Value row */}
              <View style={s.valueRow}>
                <Text
                  style={[
                    s.valueText,
                    { color: hasIssue ? '#9CA3AF' : C.navy },
                    hasIssue ? s.strikethrough : null,
                  ]}
                >
                  {resp.extracted_value || '—'}
                </Text>
                {isEditing ? (
                  <ActivityIndicator size="small" color={C.navy} />
                ) : (
                  <TouchableOpacity onPress={() => handleEdit(resp)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons
                      name="pencil"
                      size={16}
                      color={hasIssue ? C.salmonText : '#9CA3AF'}
                    />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Bottom action bar */}
      <View style={s.bottomBar}>
        <TouchableOpacity onPress={handleDiscard} style={s.discardBtn}>
          <Text style={[s.discardText, { color: C.bodyText }]}>Discard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleConfirm}
          disabled={submitting || responses.length === 0}
          style={[
            s.confirmBtn,
            { backgroundColor: responses.length > 0 ? C.navy : '#C7CCE0' },
          ]}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <>
              <Text style={s.confirmText}>Confirm &{'\n'}Submit</Text>
              <Ionicons name="send" size={16} color={C.white} style={{ marginLeft: 8 }} />
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4E7F0',
  },
  backBtn: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800', flex: 1 },
  issueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  issueBadgeText: { fontSize: 12, fontWeight: '700' },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F4F5FA',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  infoText: { flex: 1, fontSize: 13, lineHeight: 19 },
  emptyWrap: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { marginTop: 10, fontSize: 14 },
  fieldCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  errorMsg: { fontSize: 12, marginBottom: 8, fontStyle: 'italic' },
  valueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  valueText: { fontSize: 18, fontWeight: '700', flex: 1, marginRight: 8 },
  strikethrough: { textDecorationLine: 'line-through' },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E4E7F0',
  },
  discardBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#F0F2FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: { fontSize: 15, fontWeight: '600' },
  confirmBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', textAlign: 'center', lineHeight: 18 },
});
