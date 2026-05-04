import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Alert,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';

const C = {
  navy: '#1B2B5B',
  orange: '#F5A623',
  bg: '#F0F2FA',
  white: '#FFFFFF',
  border: '#E4E7F0',
  bodyText: '#6B7280',
  disabledBg: '#E4E7F0',
  disabledText: '#9CA3AF',
};

export default function UploadScreen({ route, navigation }) {
  const { language } = route.params;
  const [image, setImage] = useState(null);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });
    if (!result.canceled) setImage(result.assets[0]);
  };

  const takePhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 1,
    });
    if (!result.canceled) setImage(result.assets[0]);
  };

  const handleUpload = async () => {
    if (!image) return;
    const formData = new FormData();
    formData.append('user_id', 'user_123');
    formData.append('language', language);
    
    if (Platform.OS === 'web') {
      const res = await fetch(image.uri);
      const blob = await res.blob();
      formData.append('form_image', blob, 'form.jpg');
    } else {
      formData.append('form_image', { uri: image.uri, name: 'form.jpg', type: 'image/jpeg' });
    }
    
    navigation.navigate('Processing', { formData });
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.navy} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.navy }]}>Upload Document</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={s.body}>
        {/* Heading */}
        <Text style={[s.heading, { color: C.navy }]}>Capture your document</Text>
        <Text style={[s.subtext, { color: C.bodyText }]}>
          Take a clear photo of the document you want to process, or upload an existing image from your gallery. Ensure good lighting for best results.
        </Text>

        {/* Drop zone */}
        <TouchableOpacity
          onPress={image ? undefined : pickImage}
          activeOpacity={0.8}
          style={s.dropZone}
        >
          {image ? (
            <>
              <Image source={{ uri: image.uri }} style={s.previewImage} resizeMode="cover" />
              <TouchableOpacity
                onPress={() => setImage(null)}
                style={s.removeBtn}
              >
                <Ionicons name="close" size={16} color={C.white} />
              </TouchableOpacity>
            </>
          ) : (
            <View style={s.dropContent}>
              <View style={s.dropIconCircle}>
                <Ionicons name="image-outline" size={28} color={C.navy} />
              </View>
              <Text style={[s.dropTitle, { color: C.navy }]}>Tap to select area</Text>
              <Text style={[s.dropSub, { color: C.bodyText }]}>or use the buttons below</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={{ flex: 1 }} />

        {/* Camera / Gallery buttons */}
        <View style={s.actionRow}>
          <TouchableOpacity
            onPress={takePhoto}
            activeOpacity={0.75}
            style={[s.actionCard, { backgroundColor: C.white, borderColor: C.border }]}
          >
            <Ionicons name="camera-outline" size={30} color={C.navy} />
            <Text style={[s.actionLabel, { color: C.navy }]}>Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={pickImage}
            activeOpacity={0.75}
            style={[s.actionCard, { backgroundColor: C.white, borderColor: C.border }]}
          >
            <Ionicons name="image-outline" size={30} color={C.navy} />
            <Text style={[s.actionLabel, { color: C.navy }]}>Gallery</Text>
          </TouchableOpacity>
        </View>

        {/* Process button */}
        <TouchableOpacity
          onPress={handleUpload}
          disabled={!image}
          activeOpacity={0.85}
          style={[
            s.ctaBtn,
            image
              ? { backgroundColor: C.navy }
              : { backgroundColor: C.disabledBg },
          ]}
        >
          <Text style={[s.ctaText, { color: image ? C.white : C.disabledText }]}>
            Process Document  →
          </Text>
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
    borderBottomWidth: 1,
    borderBottomColor: '#E4E7F0',
    backgroundColor: '#FFFFFF',
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700' },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24 },
  heading: { fontSize: 24, fontWeight: '800', marginBottom: 10, lineHeight: 30 },
  subtext: { fontSize: 14, lineHeight: 21, marginBottom: 24 },
  dropZone: {
    height: 200,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#C7CCE0',
    borderStyle: 'dashed',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dropContent: { alignItems: 'center', paddingHorizontal: 24 },
  dropIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EEF0F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dropTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  dropSub: { fontSize: 13 },
  previewImage: { width: '100%', height: '100%' },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: { flexDirection: 'row', gap: 14, marginBottom: 20 },
  actionCard: {
    flex: 1,
    paddingVertical: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#1B2B5B',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  actionLabel: { fontSize: 14, fontWeight: '600' },
  ctaBtn: {
    paddingVertical: 17,
    borderRadius: 50,
    alignItems: 'center',
  },
  ctaText: { fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
});
