import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Image,
  ActivityIndicator,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import authService from '../../services/authService';
import attendanceService from '../../services/attendanceService';
import dataService from '../../services/dataService';
import notificationService from '../../services/notificationService';
import faceVerificationService from '../../services/faceVerificationService';
import NotificationSettings from '../settings/NotificationSettings';
import FaceVerificationModal from '../face/FaceVerificationModal';
import * as ImagePicker from 'expo-image-picker';

const ProfileScreen = ({ onLogout, navigation }) => {
  const [user, setUser] = useState(null);
  const [autoTrackingEnabled, setAutoTrackingEnabled] = useState(true);
  const [syncStatus, setSyncStatus] = useState(null);
  const [monthlyStats, setMonthlyStats] = useState(null);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState(null);
    const [showFaceRegistration, setShowFaceRegistration] = useState(false);
  const [faceRegistered, setFaceRegistered] = useState(false);
  const [profilePhotoUri, setProfilePhotoUri] = useState(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  useEffect(() => {
    loadProfileData();
    checkFaceRegistration();
  }, []);

  useEffect(() => {
    faceVerificationService.initialize();
  }, []);

  const checkFaceRegistration = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        const hasFace = faceVerificationService.hasRegisteredFace(currentUser.id);
        setFaceRegistered(hasFace);
      }
    } catch (error) {
      console.error('Error checking face registration:', error);
    }
  };

  const loadProfileData = async () => {
    try {
      // Get current user
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      setProfilePhotoUri(currentUser?.profilePhotoUri || null);

      // Get auto tracking status
      const autoTracking = attendanceService.getAutoTrackingStatus();
      setAutoTrackingEnabled(autoTracking);

      // Get sync status
      const status = dataService.getSyncStatus();
      setSyncStatus(status);

      // Get monthly stats
      const monthly = attendanceService.getMonthlyAttendance();
      setMonthlyStats(monthly);

      // Get notification settings
      const notificationSettingsData = notificationService.getSettings();
      setNotificationSettings(notificationSettingsData);

      // Check face registration status
      await checkFaceRegistration();
    } catch (error) {
      console.error('Error loading profile data:', error);
    }
  };

  const handleFaceRegistrationSuccess = async () => {
    await checkFaceRegistration();
    Alert.alert(
      'Success', 
      'Your face has been registered successfully!\n\nFace verification will now be required when you enter the office area for automatic check-in.',
      [
        {
          text: 'OK',
          onPress: () => {
            // Navigate back to home to test the functionality
            navigation?.navigate('Home');
          }
        }
      ]
    );
  };

  const promptProfilePhotoOptions = () => {
    Alert.alert(
      'Profile Photo',
      'Add a clear photo so we can verify your attendance automatically when you arrive at the office.',
      [
        {
          text: 'Take Photo',
          onPress: () => handleProfilePhotoUpdate('camera'),
        },
        {
          text: 'Choose from Gallery',
          onPress: () => handleProfilePhotoUpdate('library'),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const handleProfilePhotoUpdate = async (source = 'library') => {
    try {
      const permissionFn =
        source === 'camera'
          ? ImagePicker.requestCameraPermissionsAsync
          : ImagePicker.requestMediaLibraryPermissionsAsync;

      const permission = await permissionFn();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          `Please allow ${source === 'camera' ? 'camera' : 'photo library'} access to add a profile photo.`
        );
        return;
      }

      const pickerFn =
        source === 'camera'
          ? ImagePicker.launchCameraAsync
          : ImagePicker.launchImageLibraryAsync;

      const result = await pickerFn({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.length > 0) {
        await saveProfilePhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error updating profile photo:', error);
      Alert.alert('Photo Error', 'Unable to update profile photo. Please try again.');
    }
  };

  const saveProfilePhoto = async (uri) => {
    if (!user) {
      Alert.alert('Profile', 'User information unavailable. Please log in again.');
      return;
    }

    try {
      setPhotoUploading(true);
      const updatedUser = await authService.updateProfilePhoto(uri);
      setUser(updatedUser);
      setProfilePhotoUri(uri);

      try {
        await faceVerificationService.registerFace(uri, updatedUser.id);
        setFaceRegistered(true);
        Alert.alert(
          'Profile Updated',
          'Photo saved and linked to automatic face-based attendance.'
        );
      } catch (faceError) {
        console.error('Face registration failed:', faceError);
        Alert.alert(
          'Photo Saved',
          faceError.message || 'Photo saved, but face verification setup could not be completed. Please try registering again.'
        );
      }
    } catch (error) {
      console.error('Error saving profile photo:', error);
      Alert.alert('Photo Error', 'Failed to save profile photo. Please try again.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleAutoTrackingToggle = async (value) => {
    try {
      await attendanceService.setAutoTracking(value);
      setAutoTrackingEnabled(value);
      
      Alert.alert(
        'Auto Tracking Updated',
        value 
          ? 'Automatic attendance tracking is now enabled'
          : 'Automatic attendance tracking is now disabled'
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to update auto tracking setting');
    }
  };

  const handleForceSync = async () => {
    try {
      await dataService.forcSync();
      Alert.alert('Success', 'Data synchronized successfully');
      await loadProfileData();
    } catch (error) {
      Alert.alert('Sync Failed', error.message);
    }
  };

  const handleExportData = () => {
    try {
      const exportData = attendanceService.exportAttendanceData();
      const records = exportData.records || [];

      if (!records.length) {
        Alert.alert('Export Data', 'No attendance records available to export.');
        return;
      }

      // Build CSV header
      const header = ['date', 'checkIn', 'checkOut', 'totalHours', 'type', 'location'];

      const formatTime = (ts) => {
        if (!ts) return '';
        return new Date(ts).toISOString();
      };

      const escapeCsv = (value) => {
        if (value == null) return '';
        const str = String(value);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      };

      const rows = records.map(record => {
        const date = record.date || '';
        const checkIn = formatTime(record.checkIn?.timestamp);
        const checkOut = formatTime(record.checkOut?.timestamp);
        const totalHours = record.totalHours != null ? record.totalHours : '';
        const type = record.type || '';
        const location =
          (record.checkIn?.office?.name) ||
          record.checkIn?.locationName ||
          (record.checkOut?.office?.name) ||
          record.checkOut?.locationName ||
          '';

        return [date, checkIn, checkOut, totalHours, type, location]
          .map(escapeCsv)
          .join(',');
      });

      const csv = [header.join(','), ...rows].join('\n');

      Share.share({
        title: 'Attendance Export',
        message: csv,
      }).catch(() => {
        Alert.alert('Export Data', 'Attendance exported, but sharing was cancelled or failed.');
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to export data');
    }
  };

  const handleClearData = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all attendance records. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await attendanceService.clearAllData();
              Alert.alert('Success', 'All attendance data has been cleared');
              await loadProfileData();
            } catch (error) {
              Alert.alert('Error', 'Failed to clear data');
            }
          }
        }
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await authService.logout();
              onLogout();
            } catch (error) {
              Alert.alert('Error', 'Failed to logout');
            }
          }
        }
      ]
    );
  };

  const formatLastSync = (timestamp) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.profileInfo}>
          <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
              {profilePhotoUri ? (
                <Image source={{ uri: profilePhotoUri }} style={styles.avatarImage} />
              ) : (
            <Text style={styles.avatarText}>
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </Text>
              )}
            </View>
            <TouchableOpacity
              style={[styles.avatarCameraButton, photoUploading && styles.avatarButtonDisabled]}
              onPress={promptProfilePhotoOptions}
              disabled={photoUploading}
            >
              {photoUploading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="camera" size={16} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.userName}>{user?.name || 'User'}</Text>
            <Text style={styles.userEmail}>{user?.email || 'No email'}</Text>
            <Text style={styles.userDepartment}>{user?.department || 'No department'}</Text>
          </View>
        </View>
      </View>

      {/* Photo Actions */}
      <View style={styles.photoActions}>
        <TouchableOpacity
          style={styles.photoActionButton}
          onPress={() => handleProfilePhotoUpdate('camera')}
          disabled={photoUploading}
        >
          <Ionicons name="camera" size={18} color="#fff" />
          <Text style={styles.photoActionText}>
            {photoUploading ? 'Saving...' : 'Take Photo'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.photoActionButton, styles.photoActionSecondary]}
          onPress={() => handleProfilePhotoUpdate('library')}
          disabled={photoUploading}
        >
          <Ionicons name="image-outline" size={18} color="#667eea" />
          <Text style={[styles.photoActionText, styles.photoActionSecondaryText]}>
            Choose Image
          </Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.photoHelperText}>
        {faceRegistered
          ? 'Your profile photo is ready for automatic face attendance whenever you enter the office.'
          : 'Add a clear front-facing photo to let the app verify you automatically when you arrive at a tracked location.'}
      </Text>

      {/* Monthly Stats */}
      {monthlyStats && (
        <View style={styles.statsCard}>
          <Text style={styles.cardTitle}>This Month</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{monthlyStats.daysWorked}</Text>
              <Text style={styles.statLabel}>Days Worked</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{`${monthlyStats.totalHours}h`}</Text>
              <Text style={styles.statLabel}>Total Hours</Text>
            </View>
          </View>
        </View>
      )}

      {/* Settings */}
      <View style={styles.settingsCard}>
        <Text style={styles.cardTitle}>Settings</Text>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Ionicons name="location" size={24} color="#667eea" />
            <View style={styles.settingDetails}>
              <Text style={styles.settingTitle}>Auto Tracking</Text>
              <Text style={styles.settingDescription}>
                Automatically track attendance when entering/leaving office
              </Text>
            </View>
          </View>
          <Switch
            value={autoTrackingEnabled}
            onValueChange={handleAutoTrackingToggle}
            trackColor={{ false: '#ccc', true: '#667eea' }}
            thumbColor={autoTrackingEnabled ? '#fff' : '#f4f3f4'}
          />
        </View>

        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => setShowNotificationSettings(true)}
        >
          <View style={styles.settingInfo}>
            <Ionicons name="notifications" size={24} color="#FF9800" />
            <View style={styles.settingDetails}>
              <Text style={styles.settingTitle}>Notifications</Text>
              <Text style={styles.settingDescription}>
                Manage notification preferences and reminders
              </Text>
            </View>
          </View>
          <View style={styles.settingValue}>
            <Text style={styles.settingValueText}>
              {notificationSettings?.checkInReminder ? 'On' : 'Off'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#ccc" />
          </View>
        </TouchableOpacity>

        
        <TouchableOpacity
          style={styles.settingItem}
          onPress={() => setShowFaceRegistration(true)}
        >
          <View style={styles.settingInfo}>
            <Ionicons name="person-circle-outline" size={24} color={faceRegistered ? "#4CAF50" : "#FF9800"} />
            <View style={styles.settingDetails}>
              <Text style={styles.settingTitle}>Face Verification</Text>
              <Text style={styles.settingDescription}>
                {faceRegistered 
                  ? 'Face registered - Required for check-in' 
                  : 'Register your face for attendance verification'}
              </Text>
            </View>
          </View>
          <View style={styles.settingValue}>
            <Text style={[styles.settingValueText, { color: faceRegistered ? "#4CAF50" : "#FF9800" }]}>
              {faceRegistered ? 'Registered' : 'Not Registered'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#ccc" />
          </View>
        </TouchableOpacity>

        {user && user.role === 'admin' && (
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => navigation?.navigate('Admin')}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="shield-checkmark" size={24} color="#667eea" />
              <View style={styles.settingDetails}>
                <Text style={styles.settingTitle}>Admin Dashboard</Text>
                <Text style={styles.settingDescription}>
                  View all student attendance and locations
                </Text>
              </View>
            </View>
            <View style={styles.settingValue}>
              <Ionicons name="chevron-forward" size={20} color="#ccc" />
            </View>
          </TouchableOpacity>
        )}
      </View>

      {/* Sync Status */}
      <View style={styles.syncCard}>
        <Text style={styles.cardTitle}>Data Sync</Text>
        
        <View style={styles.syncInfo}>
          <View style={styles.syncItem}>
            <Text style={styles.syncLabel}>Status:</Text>
            <Text style={[
              styles.syncValue,
              { color: syncStatus?.isOnline ? '#4CAF50' : '#FF5722' }
            ]}>
              {syncStatus?.isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          
          <View style={styles.syncItem}>
            <Text style={styles.syncLabel}>Last Sync:</Text>
            <Text style={styles.syncValue}>
              {formatLastSync(syncStatus?.lastSyncTimestamp)}
            </Text>
          </View>
          
          <View style={styles.syncItem}>
            <Text style={styles.syncLabel}>Pending Items:</Text>
            <Text style={styles.syncValue}>
              {syncStatus?.queueSize || 0}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.syncButton}
          onPress={handleForceSync}
          disabled={syncStatus?.isSyncing}
        >
          <Ionicons name="sync" size={20} color="#fff" />
          <Text style={styles.syncButtonText}>
            {syncStatus?.isSyncing ? 'Syncing...' : 'Force Sync'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Data Management */}
      <View style={styles.dataCard}>
        <Text style={styles.cardTitle}>Data Management</Text>
        
        <TouchableOpacity
          style={styles.dataButton}
          onPress={handleExportData}
        >
          <Ionicons name="download" size={20} color="#667eea" />
          <Text style={styles.dataButtonText}>Export Data</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dataButton, styles.dangerButton]}
          onPress={handleClearData}
        >
          <Ionicons name="trash" size={20} color="#FF5722" />
          <Text style={[styles.dataButtonText, styles.dangerButtonText]}>
            Clear All Data
          </Text>
        </TouchableOpacity>
      </View>

      {/* Account */}
      <View style={styles.accountCard}>
        <Text style={styles.cardTitle}>Account</Text>
        
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons name="log-out" size={20} color="#fff" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* App Info */}
      <View style={styles.infoCard}>
        <Text style={styles.cardTitle}>App Information</Text>
        <Text style={styles.infoText}>Version: 1.0.0</Text>
        <Text style={styles.infoText}>Build: Demo</Text>
        <Text style={styles.infoText}>
          MarkMe - Professional attendance tracking with smart features.
        </Text>
      </View>

      {/* Notification Settings Modal */}
      <NotificationSettings
        visible={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      
      {/* Face Registration Modal */}
      <FaceVerificationModal
        visible={showFaceRegistration}
        onClose={() => setShowFaceRegistration(false)}
        onVerified={handleFaceRegistrationSuccess}
        onFailed={(result) => {
          Alert.alert('Registration Failed', result.reason || 'Failed to register face. Please try again.');
        }}
        officeName="registration"
        mode="register"
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#667eea',
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 20,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  avatarCameraButton: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarButtonDisabled: {
    opacity: 0.7,
  },
  photoActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginTop: -10,
    marginBottom: 10,
  },
  photoActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    marginRight: 10,
    backgroundColor: '#667eea',
  },
  photoActionSecondary: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dde1ff',
    marginRight: 0,
    marginLeft: 10,
  },
  photoActionText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  photoActionSecondaryText: {
    color: '#667eea',
  },
  photoHelperText: {
    marginHorizontal: 20,
    marginBottom: 20,
    color: '#666',
    fontSize: 13,
    lineHeight: 18,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
    marginBottom: 2,
  },
  userDepartment: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.8,
  },
  statsCard: {
    backgroundColor: '#fff',
    margin: 20,
    marginTop: -20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#667eea',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  settingsCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  settingValue: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingValueText: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '500',
    marginRight: 8,
  },
  syncCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  syncInfo: {
    marginBottom: 15,
  },
  syncItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  syncLabel: {
    fontSize: 14,
    color: '#666',
  },
  syncValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  syncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#667eea',
    paddingVertical: 12,
    borderRadius: 8,
  },
  syncButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  dataCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  dataButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#667eea',
    marginBottom: 10,
  },
  dataButtonText: {
    color: '#667eea',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  dangerButton: {
    borderColor: '#FF5722',
  },
  dangerButtonText: {
    color: '#FF5722',
  },
  accountCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF5722',
    paddingVertical: 12,
    borderRadius: 8,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 8,
  },
  infoCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 30,
    borderRadius: 15,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
});

export default ProfileScreen;
