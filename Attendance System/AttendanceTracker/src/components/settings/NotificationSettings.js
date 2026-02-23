import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import notificationService from '../../services/notificationService';

const NotificationSettings = ({ visible, onClose }) => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempTime, setTempTime] = useState('09:00');

  useEffect(() => {
    if (visible) {
      loadSettings();
    }
  }, [visible]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const notificationSettings = notificationService.getSettings();
      setSettings(notificationSettings);
      setTempTime(notificationSettings.reminderTime);
    } catch (error) {
      console.error('Error loading notification settings:', error);
      Alert.alert('Error', 'Failed to load notification settings');
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key, value) => {
    try {
      await notificationService.updateSetting(key, value);
      setSettings(prev => ({ ...prev, [key]: value }));
      
      // Reschedule notifications if needed
      if (key === 'reminderTime' || key.includes('Reminder') || key.includes('Report')) {
        await notificationService.rescheduleAllNotifications();
      }
    } catch (error) {
      console.error('Error updating setting:', error);
      Alert.alert('Error', 'Failed to update setting');
    }
  };

  const handleTimeChange = () => {
    updateSetting('reminderTime', tempTime);
    setShowTimePicker(false);
  };

  const handleTestNotification = async () => {
    try {
      await notificationService.sendTestNotification();
      Alert.alert('Test Sent', 'A test notification has been sent to your device');
    } catch (error) {
      Alert.alert('Error', 'Failed to send test notification');
    }
  };

  const handleResetSettings = () => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all notification settings to default?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await notificationService.cancelAllNotifications();
              await loadSettings();
              Alert.alert('Success', 'Settings have been reset to default');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset settings');
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <Modal visible={visible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading settings...</Text>
          </View>
        </View>
      </Modal>
    );
  }

  if (!settings) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Notification Settings</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
            {/* General Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>General</Text>
              
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="volume-high" size={24} color="#667eea" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Sound</Text>
                    <Text style={styles.settingDescription}>
                      Play sound for notifications
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.soundEnabled}
                  onValueChange={(value) => updateSetting('soundEnabled', value)}
                  trackColor={{ false: '#ccc', true: '#667eea' }}
                  thumbColor={settings.soundEnabled ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="phone-portrait" size={24} color="#667eea" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Vibration</Text>
                    <Text style={styles.settingDescription}>
                      Vibrate for notifications
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.vibrationEnabled}
                  onValueChange={(value) => updateSetting('vibrationEnabled', value)}
                  trackColor={{ false: '#ccc', true: '#667eea' }}
                  thumbColor={settings.vibrationEnabled ? '#fff' : '#f4f3f4'}
                />
              </View>
            </View>

            {/* Reminder Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Reminders</Text>
              
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="log-in" size={24} color="#4CAF50" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Check-In Reminder</Text>
                    <Text style={styles.settingDescription}>
                      Remind me to check in daily
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.checkInReminder}
                  onValueChange={(value) => updateSetting('checkInReminder', value)}
                  trackColor={{ false: '#ccc', true: '#4CAF50' }}
                  thumbColor={settings.checkInReminder ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="log-out" size={24} color="#FF5722" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Check-Out Reminder</Text>
                    <Text style={styles.settingDescription}>
                      Remind me to check out daily
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.checkOutReminder}
                  onValueChange={(value) => updateSetting('checkOutReminder', value)}
                  trackColor={{ false: '#ccc', true: '#FF5722' }}
                  thumbColor={settings.checkOutReminder ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="pause-circle" size={24} color="#FF9800" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Break Reminder</Text>
                    <Text style={styles.settingDescription}>
                      Remind me to take breaks
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.breakReminder}
                  onValueChange={(value) => updateSetting('breakReminder', value)}
                  trackColor={{ false: '#ccc', true: '#FF9800' }}
                  thumbColor={settings.breakReminder ? '#fff' : '#f4f3f4'}
                />
              </View>

              <TouchableOpacity
                style={styles.timeSettingItem}
                onPress={() => setShowTimePicker(true)}
              >
                <View style={styles.settingInfo}>
                  <Ionicons name="time" size={24} color="#667eea" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Reminder Time</Text>
                    <Text style={styles.settingDescription}>
                      Daily reminder time
                    </Text>
                  </View>
                </View>
                <View style={styles.timeValue}>
                  <Text style={styles.timeText}>{settings.reminderTime}</Text>
                  <Ionicons name="chevron-forward" size={20} color="#ccc" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Alert Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Alerts</Text>
              
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="warning" size={24} color="#FF5722" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Long Break Alert</Text>
                    <Text style={styles.settingDescription}>
                      Alert when break is too long
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.longBreakAlert}
                  onValueChange={(value) => updateSetting('longBreakAlert', value)}
                  trackColor={{ false: '#ccc', true: '#FF5722' }}
                  thumbColor={settings.longBreakAlert ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Ionicons name="bar-chart" size={24} color="#9C27B0" />
                  <View style={styles.settingDetails}>
                    <Text style={styles.settingTitle}>Weekly Report</Text>
                    <Text style={styles.settingDescription}>
                      Get weekly attendance reports
                    </Text>
                  </View>
                </View>
                <Switch
                  value={settings.weeklyReport}
                  onValueChange={(value) => updateSetting('weeklyReport', value)}
                  trackColor={{ false: '#ccc', true: '#9C27B0' }}
                  thumbColor={settings.weeklyReport ? '#fff' : '#f4f3f4'}
                />
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsSection}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleTestNotification}
              >
                <Ionicons name="notifications" size={20} color="#667eea" />
                <Text style={styles.actionButtonText}>Send Test Notification</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.resetButton]}
                onPress={handleResetSettings}
              >
                <Ionicons name="refresh" size={20} color="#FF5722" />
                <Text style={[styles.actionButtonText, styles.resetButtonText]}>
                  Reset to Default
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>

      {/* Time Picker Modal */}
      <Modal
        visible={showTimePicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTimePicker(false)}
      >
        <View style={styles.timePickerOverlay}>
          <View style={styles.timePickerContent}>
            <Text style={styles.timePickerTitle}>Set Reminder Time</Text>
            <TextInput
              style={styles.timeInput}
              value={tempTime}
              onChangeText={setTempTime}
              placeholder="HH:MM"
              keyboardType="numeric"
              maxLength={5}
            />
            <View style={styles.timePickerButtons}>
              <TouchableOpacity
                style={styles.timePickerButton}
                onPress={() => setShowTimePicker(false)}
              >
                <Text style={styles.timePickerButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.timePickerButton, styles.timePickerButtonPrimary]}
                onPress={handleTimeChange}
              >
                <Text style={[styles.timePickerButtonText, styles.timePickerButtonTextPrimary]}>
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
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
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  scrollContainer: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  timeSettingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingDetails: {
    marginLeft: 15,
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 2,
  },
  settingDescription: {
    fontSize: 14,
    color: '#666',
  },
  timeValue: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    fontSize: 16,
    color: '#667eea',
    fontWeight: '500',
    marginRight: 8,
  },
  actionsSection: {
    marginTop: 20,
    marginBottom: 30,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#667eea',
    marginBottom: 10,
  },
  actionButtonText: {
    color: '#667eea',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  resetButton: {
    borderColor: '#FF5722',
  },
  resetButtonText: {
    color: '#FF5722',
  },
  timePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timePickerContent: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  timePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  timeInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    width: '100%',
    marginBottom: 20,
  },
  timePickerButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  timePickerButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  timePickerButtonPrimary: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  timePickerButtonText: {
    fontSize: 16,
    color: '#666',
  },
  timePickerButtonTextPrimary: {
    color: '#fff',
  },
});

export default NotificationSettings;
