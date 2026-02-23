import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Switch
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
// import * as LocalAuthentication from 'expo-local-authentication';

const BiometricSettings = ({ visible, onClose }) => {
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleBiometricToggle = async (value) => {
    try {
      setLoading(true);
      setBiometricEnabled(value);
      Alert.alert(
        'Biometric Settings',
        value ? 'Biometric authentication has been enabled.' : 'Biometric authentication has been disabled.',
        [{ text: 'OK', style: 'default' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to update biometric settings');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Modal visible={visible} animationType="slide" transparent={true}>
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
          <View style={[styles.loadingContainer, { backgroundColor: '#ffffff' }]}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={[styles.loadingText, { color: '#333333' }]}>
              Configuring biometric settings...
            </Text>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.modalContent, { backgroundColor: '#ffffff' }]}>
          <View style={[styles.modalHeader, { borderBottomColor: '#e0e0e0' }]}>
            <Text style={[styles.modalTitle, { color: '#333333' }]}>
              Security Settings
            </Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666666" />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <Text style={[styles.sectionTitle, { color: '#333333' }]}>
              Biometric Authentication
            </Text>
            <Text style={[styles.sectionDescription, { color: '#666666' }]}>
              Enable biometric authentication for faster and more secure sign-in
            </Text>

            <View style={styles.toggleContainer}>
              <Text style={[styles.toggleLabel, { color: '#333333' }]}>
                Enable Biometric Login
              </Text>
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ true: '#667eea', false: '#e0e0e0' }}
                thumbColor="#667eea"
                disabled={loading}
              />
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#667eea' }]}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={styles.actionButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    borderRadius: 20,
    margin: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  toggleLabel: {
    fontSize: 16,
    flex: 1,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  actionButton: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default BiometricSettings;
