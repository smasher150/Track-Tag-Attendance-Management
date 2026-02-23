import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from './authService';
import attendanceService from './attendanceService';
import locationService from './locationService';
import faceVerificationService from './faceVerificationService';

// Storage keys
const SCANNER_PROFILES_KEY = 'scanner_profiles';
const SCANNER_SETTINGS_KEY = 'scanner_settings';
const ID_SCAN_RECORDS_KEY = 'id_scan_records';

class ScannerProfileService {
  constructor() {
    this.scannerProfiles = [];
    this.currentSettings = {
      idScanEnabled: true,
      faceRecognitionRequired: true,
      autoMarkPresent: true,
      locationValidation: true
    };
    this.idScanRecords = [];
  }

  // Initialize service
  async initialize() {
    try {
      await this.loadScannerProfiles();
      await this.loadSettings();
      await this.loadIdScanRecords();
      await this.createDefaultProfile();
    } catch (error) {
      console.error('Error initializing scanner profile service:', error);
    }
  }

  // Load scanner profiles from storage
  async loadScannerProfiles() {
    try {
      const stored = await AsyncStorage.getItem(SCANNER_PROFILES_KEY);
      this.scannerProfiles = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading scanner profiles:', error);
      this.scannerProfiles = [];
    }
  }

  // Save scanner profiles to storage
  async saveScannerProfiles() {
    try {
      await AsyncStorage.setItem(SCANNER_PROFILES_KEY, JSON.stringify(this.scannerProfiles));
    } catch (error) {
      console.error('Error saving scanner profiles:', error);
    }
  }

  // Load settings
  async loadSettings() {
    try {
      const stored = await AsyncStorage.getItem(SCANNER_SETTINGS_KEY);
      this.currentSettings = stored ? { ...this.currentSettings, ...JSON.parse(stored) } : this.currentSettings;
    } catch (error) {
      console.error('Error loading scanner settings:', error);
    }
  }

  // Save settings
  async saveSettings() {
    try {
      await AsyncStorage.setItem(SCANNER_SETTINGS_KEY, JSON.stringify(this.currentSettings));
    } catch (error) {
      console.error('Error saving scanner settings:', error);
    }
  }

  // Load ID scan records
  async loadIdScanRecords() {
    try {
      const stored = await AsyncStorage.getItem(ID_SCAN_RECORDS_KEY);
      this.idScanRecords = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading ID scan records:', error);
      this.idScanRecords = [];
    }
  }

  // Save ID scan records
  async saveIdScanRecords() {
    try {
      await AsyncStorage.setItem(ID_SCAN_RECORDS_KEY, JSON.stringify(this.idScanRecords));
    } catch (error) {
      console.error('Error saving ID scan records:', error);
    }
  }

  // Create default scanner profile
  async createDefaultProfile() {
    if (this.scannerProfiles.length === 0) {
      const defaultProfile = {
        id: 'default-student-scanner',
        name: 'Student ID Scanner',
        description: 'Scans student ID after face recognition for automatic attendance marking',
        type: 'student_id',
        enabled: true,
        config: {
          requireFaceRecognition: true,
          autoMarkPresent: true,
          requireLocationValidation: true,
          allowedLocations: ['office', 'college'],
          scanTimeout: 30000, // 30 seconds
          retryAttempts: 3
        },
        createdAt: Date.now(),
        createdBy: 'system'
      };
      
      this.scannerProfiles.push(defaultProfile);
      await this.saveScannerProfiles();
    }
  }

  // Get all scanner profiles
  getScannerProfiles() {
    return this.scannerProfiles.filter(profile => profile.enabled);
  }

  // Get scanner profile by ID
  getScannerProfileById(profileId) {
    return this.scannerProfiles.find(profile => profile.id === profileId);
  }

  // Create new scanner profile
  async createScannerProfile(profileData) {
    try {
      const profile = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        name: profileData.name,
        description: profileData.description || '',
        type: profileData.type || 'student_id',
        enabled: profileData.enabled !== false,
        config: {
          requireFaceRecognition: profileData.config?.requireFaceRecognition !== false,
          autoMarkPresent: profileData.config?.autoMarkPresent !== false,
          requireLocationValidation: profileData.config?.requireLocationValidation !== false,
          allowedLocations: profileData.config?.allowedLocations || ['office', 'college'],
          scanTimeout: profileData.config?.scanTimeout || 30000,
          retryAttempts: profileData.config?.retryAttempts || 3,
          ...profileData.config
        },
        createdAt: Date.now(),
        createdBy: 'user'
      };

      this.scannerProfiles.push(profile);
      await this.saveScannerProfiles();
      
      return { success: true, profile };
    } catch (error) {
      console.error('Error creating scanner profile:', error);
      throw error;
    }
  }

  // Update scanner profile
  async updateScannerProfile(profileId, updates) {
    try {
      const profileIndex = this.scannerProfiles.findIndex(profile => profile.id === profileId);
      if (profileIndex === -1) {
        throw new Error('Scanner profile not found');
      }

      this.scannerProfiles[profileIndex] = {
        ...this.scannerProfiles[profileIndex],
        ...updates,
        updatedAt: Date.now()
      };

      await this.saveScannerProfiles();
      
      return { success: true, profile: this.scannerProfiles[profileIndex] };
    } catch (error) {
      console.error('Error updating scanner profile:', error);
      throw error;
    }
  }

  // Delete scanner profile
  async deleteScannerProfile(profileId) {
    try {
      const profileIndex = this.scannerProfiles.findIndex(profile => profile.id === profileId);
      if (profileIndex === -1) {
        throw new Error('Scanner profile not found');
      }

      // Don't allow deleting default profile
      if (this.scannerProfiles[profileIndex].id === 'default-student-scanner') {
        throw new Error('Cannot delete default scanner profile');
      }

      this.scannerProfiles.splice(profileIndex, 1);
      await this.saveScannerProfiles();
      
      return { success: true };
    } catch (error) {
      console.error('Error deleting scanner profile:', error);
      throw error;
    }
  }

  // Process student scan (face recognition + ID scan)
  async processStudentScan(profileId, studentData, location) {
    try {
      const profile = this.getScannerProfileById(profileId);
      if (!profile) {
        throw new Error('Scanner profile not found');
      }

      if (!profile.enabled) {
        throw new Error('Scanner profile is disabled');
      }

      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Validate location if required
      if (profile.config.requireLocationValidation) {
        const currentLocation = await locationService.getCurrentLocation();
        if (!currentLocation) {
          throw new Error('Unable to get current location');
        }

        const office = locationService.checkGeofence(
          currentLocation.latitude,
          currentLocation.longitude
        );

        if (!office) {
          throw new Error('Not within designated office or college location');
        }
      }

      // Create ID scan record
      const scanRecord = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        profileId: profileId,
        profileName: profile.name,
        userId: user.id,
        studentId: studentData.studentId,
        studentName: studentData.studentName,
        faceVerified: studentData.faceVerified || false,
        faceSimilarity: studentData.faceSimilarity || null,
        location: location,
        timestamp: Date.now(),
        scanType: 'face_recognition_plus_id',
        status: 'scanned'
      };

      // Auto mark attendance as present if enabled
      if (profile.config.autoMarkPresent) {
        try {
          // Check if already checked in
          if (!attendanceService.isCheckedIn()) {
            await attendanceService.autoCheckIn();
            scanRecord.attendanceMarked = true;
            scanRecord.attendanceStatus = 'present';
            scanRecord.attendanceTimestamp = Date.now();
          } else {
            scanRecord.attendanceMarked = false;
            scanRecord.attendanceStatus = 'already_checked_in';
          }
        } catch (attendanceError) {
          console.error('Error marking attendance:', attendanceError);
          scanRecord.attendanceMarked = false;
          scanRecord.attendanceError = attendanceError.message;
        }
      }

      // Save scan record
      this.idScanRecords.push(scanRecord);
      await this.saveIdScanRecords();

      return {
        success: true,
        scanRecord,
        message: profile.config.autoMarkPresent && scanRecord.attendanceMarked 
          ? 'Student ID scanned successfully and attendance marked as present'
          : 'Student ID scanned successfully'
      };
    } catch (error) {
      console.error('Error processing student scan:', error);
      throw error;
    }
  }

  // Get ID scan records for a specific date range
  getIdScanRecords(startDate = null, endDate = null) {
    let records = [...this.idScanRecords];

    if (startDate) {
      records = records.filter(record => new Date(record.timestamp).toISOString().split('T')[0] >= startDate);
    }

    if (endDate) {
      records = records.filter(record => new Date(record.timestamp).toISOString().split('T')[0] <= endDate);
    }

    return records.sort((a, b) => b.timestamp - a.timestamp);
  }

  // Get today's ID scan records
  getTodayIdScanRecords() {
    const today = new Date().toISOString().split('T')[0];
    return this.idScanRecords.filter(record => 
      new Date(record.timestamp).toISOString().split('T')[0] === today
    );
  }

  // Get scanner statistics
  getScannerStatistics(profileId = null, days = 7) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    const cutoffTimestamp = cutoffDate.getTime();

    let relevantRecords = this.idScanRecords.filter(record => 
      record.timestamp >= cutoffTimestamp
    );

    if (profileId) {
      relevantRecords = relevantRecords.filter(record => record.profileId === profileId);
    }

    const stats = {
      totalScans: relevantRecords.length,
      successfulScans: relevantRecords.filter(record => record.status === 'scanned').length,
      attendanceMarked: relevantRecords.filter(record => record.attendanceMarked).length,
      faceVerified: relevantRecords.filter(record => record.faceVerified).length,
      averageFaceSimilarity: 0,
      scansByDay: {},
      uniqueStudents: new Set(relevantRecords.map(record => record.studentId)).size
    };

    // Calculate average face similarity
    const faceVerifiedRecords = relevantRecords.filter(record => record.faceSimilarity !== null);
    if (faceVerifiedRecords.length > 0) {
      stats.averageFaceSimilarity = faceVerifiedRecords.reduce((sum, record) => 
        sum + record.faceSimilarity, 0) / faceVerifiedRecords.length;
    }

    // Group scans by day
    relevantRecords.forEach(record => {
      const day = new Date(record.timestamp).toISOString().split('T')[0];
      stats.scansByDay[day] = (stats.scansByDay[day] || 0) + 1;
    });

    return stats;
  }

  // Update scanner settings
  async updateSettings(settings) {
    try {
      this.currentSettings = { ...this.currentSettings, ...settings };
      await this.saveSettings();
      return { success: true, settings: this.currentSettings };
    } catch (error) {
      console.error('Error updating scanner settings:', error);
      throw error;
    }
  }

  // Get current settings
  getSettings() {
    return this.currentSettings;
  }

  // Clear all ID scan records (for testing/reset)
  async clearIdScanRecords() {
    this.idScanRecords = [];
    await this.saveIdScanRecords();
  }

  // Export scanner data
  exportScannerData() {
    return {
      profiles: this.scannerProfiles,
      settings: this.currentSettings,
      records: this.idScanRecords,
      exportDate: new Date().toISOString()
    };
  }
}

export default new ScannerProfileService();
