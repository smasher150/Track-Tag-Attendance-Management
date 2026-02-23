import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from './authService';

// Storage keys
const ATTENDANCE_RECORDS_KEY = 'attendance_records';
const CURRENT_SESSION_KEY = 'current_attendance_session';
const ATTENDANCE_SETTINGS_KEY = 'attendance_settings';

class AttendanceService {
  constructor() {
    this.currentSession = null;
    this.attendanceRecords = [];
    this.isAutoTrackingEnabled = true;
  }

  // Initialize attendance service
  async initialize() {
    try {
      await this.loadAttendanceRecords();
      await this.loadCurrentSession();
      await this.loadSettings();
    } catch (error) {
      console.error('Error initializing attendance service:', error);
    }
  }

  // Load attendance records from storage
  async loadAttendanceRecords() {
    try {
      const stored = await AsyncStorage.getItem(ATTENDANCE_RECORDS_KEY);
      this.attendanceRecords = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading attendance records:', error);
      this.attendanceRecords = [];
    }
  }

  // Save attendance records to storage
  async saveAttendanceRecords() {
    try {
      await AsyncStorage.setItem(
        ATTENDANCE_RECORDS_KEY,
        JSON.stringify(this.attendanceRecords),
      );
    } catch (error) {
      console.error('Error saving attendance records:', error);
    }
  }

  // Load current session
  async loadCurrentSession() {
    try {
      const stored = await AsyncStorage.getItem(CURRENT_SESSION_KEY);
      this.currentSession = stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Error loading current session:', error);
      this.currentSession = null;
    }
  }

  // Save current session
  async saveCurrentSession() {
    try {
      if (this.currentSession) {
        await AsyncStorage.setItem(
          CURRENT_SESSION_KEY,
          JSON.stringify(this.currentSession),
        );
      } else {
        await AsyncStorage.removeItem(CURRENT_SESSION_KEY);
      }
    } catch (error) {
      console.error('Error saving current session:', error);
    }
  }

  // Load settings
  async loadSettings() {
    try {
      const stored = await AsyncStorage.getItem(ATTENDANCE_SETTINGS_KEY);
      const settings = stored ? JSON.parse(stored) : {};
      this.isAutoTrackingEnabled = settings.autoTrackingEnabled !== false;
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  }

  // Save settings
  async saveSettings() {
    try {
      const settings = {
        autoTrackingEnabled: this.isAutoTrackingEnabled,
      };
      await AsyncStorage.setItem(
        ATTENDANCE_SETTINGS_KEY,
        JSON.stringify(settings),
      );
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  }

  // Generate unique ID for attendance record
  generateId() {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  }

  // Check if user is currently checked in
  isCheckedIn() {
    return this.currentSession !== null;
  }

  // Get current session
  getCurrentSession() {
    return this.currentSession;
  }

  // Automatic check-in when entering geofence
  async autoCheckIn(location, office) {
    if (!this.isAutoTrackingEnabled || this.isCheckedIn()) {
      return null;
    }

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const checkInRecord = {
        id: this.generateId(),
        userId: user.id,
        type: 'auto',
        action: 'check_in',
        timestamp: Date.now(),
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
        },
        office: office,
        method: 'geofence',
      };

      this.currentSession = {
        ...checkInRecord,
        checkOutId: null,
      };

      await this.saveCurrentSession();

      console.log('Auto check-in successful:', checkInRecord);
      return checkInRecord;
    } catch (error) {
      console.error('Error during auto check-in:', error);
      throw error;
    }
  }

  // Automatic check-out when leaving geofence
  async autoCheckOut(location) {
    if (!this.isAutoTrackingEnabled || !this.isCheckedIn()) {
      return null;
    }

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const checkOutRecord = {
        id: this.generateId(),
        userId: user.id,
        type: 'auto',
        action: 'check_out',
        timestamp: Date.now(),
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
        },
        method: 'geofence',
        checkInId: this.currentSession.id,
      };

      // Create complete attendance record
      const completeRecord = {
        id: this.generateId(),
        userId: user.id,
        date: new Date().toISOString().split('T')[0],
        checkIn: this.currentSession,
        checkOut: checkOutRecord,
        totalHours: this.calculateHours(
          this.currentSession.timestamp,
          checkOutRecord.timestamp,
        ),
        type: 'auto',
      };

      this.attendanceRecords.push(completeRecord);
      await this.saveAttendanceRecords();

      this.currentSession = null;
      await this.saveCurrentSession();

      console.log('Auto check-out successful:', completeRecord);
      return completeRecord;
    } catch (error) {
      console.error('Error during auto check-out:', error);
      throw error;
    }
  }

  // Manual check-in
  async manualCheckIn(location, locationName = 'Manual Location') {
    if (this.isCheckedIn()) {
      throw new Error('Already checked in. Please check out first.');
    }

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const checkInRecord = {
        id: this.generateId(),
        userId: user.id,
        type: 'manual',
        action: 'check_in',
        timestamp: Date.now(),
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy || 0,
        },
        locationName: locationName,
        method: 'manual',
      };

      this.currentSession = {
        ...checkInRecord,
        checkOutId: null,
      };

      await this.saveCurrentSession();

      console.log('Manual check-in successful:', checkInRecord);
      return checkInRecord;
    } catch (error) {
      console.error('Error during manual check-in:', error);
      throw error;
    }
  }

  // Manual check-out
  async manualCheckOut(location, locationName = 'Manual Location') {
    if (!this.isCheckedIn()) {
      throw new Error('Not checked in. Please check in first.');
    }

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const checkOutRecord = {
        id: this.generateId(),
        userId: user.id,
        type: 'manual',
        action: 'check_out',
        timestamp: Date.now(),
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy || 0,
        },
        locationName: locationName,
        method: 'manual',
        checkInId: this.currentSession.id,
      };

      // Create complete attendance record
      const completeRecord = {
        id: this.generateId(),
        userId: user.id,
        date: new Date().toISOString().split('T')[0],
        checkIn: this.currentSession,
        checkOut: checkOutRecord,
        totalHours: this.calculateHours(
          this.currentSession.timestamp,
          checkOutRecord.timestamp,
        ),
        type: 'manual',
      };

      this.attendanceRecords.push(completeRecord);
      await this.saveAttendanceRecords();

      this.currentSession = null;
      await this.saveCurrentSession();

      console.log('Manual check-out successful:', completeRecord);
      return completeRecord;
    } catch (error) {
      console.error('Error during manual check-out:', error);
      throw error;
    }
  }

  // Calculate working hours between two timestamps
  calculateHours(checkInTime, checkOutTime) {
    const diffMs = checkOutTime - checkInTime;
    const diffHours = diffMs / (1000 * 60 * 60);
    return Math.round(diffHours * 100) / 100; // Round to 2 decimal places
  }

  // Get attendance records for a specific date range
  getAttendanceRecords(startDate = null, endDate = null) {
    let records = [...this.attendanceRecords];

    if (startDate) {
      records = records.filter(record => record.date >= startDate);
    }

    if (endDate) {
      records = records.filter(record => record.date <= endDate);
    }

    return records.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  // Get today's attendance
  getTodayAttendance() {
    const today = new Date().toISOString().split('T')[0];
    return this.attendanceRecords.find(record => record.date === today);
  }

  // Get weekly attendance summary
  getWeeklyAttendance() {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startDate = startOfWeek.toISOString().split('T')[0];
    const endDate = endOfWeek.toISOString().split('T')[0];

    const weeklyRecords = this.getAttendanceRecords(startDate, endDate);
    const totalHours = weeklyRecords.reduce(
      (sum, record) => sum + record.totalHours,
      0,
    );

    return {
      records: weeklyRecords,
      totalHours: Math.round(totalHours * 100) / 100,
      daysWorked: weeklyRecords.length,
      startDate,
      endDate,
    };
  }

  // Export attendance data
  exportAttendanceData() {
    return {
      records: this.attendanceRecords,
      currentSession: this.currentSession,
      exportDate: new Date().toISOString(),
    };
  }
}

export default new AttendanceService();
