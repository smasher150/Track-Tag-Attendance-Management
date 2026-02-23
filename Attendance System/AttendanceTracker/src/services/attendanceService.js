import AsyncStorage from '@react-native-async-storage/async-storage';
import locationService from './locationService';
import authService from './authService';
import offlineService from './offlineService';
import realtimeService from './realtimeService';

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

  // Clamp hours to a realistic daily range and round to 2 decimals
  clampTotalHours(hours) {
    const safe = Math.min(Math.max(hours || 0, 0), 24);
    return Math.round(safe * 100) / 100;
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
      const parsed = stored ? JSON.parse(stored) : [];

      // Normalize any existing records that may have unrealistic totalHours
      this.attendanceRecords = parsed.map(record => {
        if (record && typeof record.totalHours === 'number') {
          return {
            ...record,
            totalHours: this.clampTotalHours(record.totalHours),
          };
        }
        return record;
      });
    } catch (error) {
      console.error('Error loading attendance records:', error);
      this.attendanceRecords = [];
    }
  }

  // Save attendance records to storage
  async saveAttendanceRecords() {
    try {
      await AsyncStorage.setItem(ATTENDANCE_RECORDS_KEY, JSON.stringify(this.attendanceRecords));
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
        await AsyncStorage.setItem(CURRENT_SESSION_KEY, JSON.stringify(this.currentSession));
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
        autoTrackingEnabled: this.isAutoTrackingEnabled
      };
      await AsyncStorage.setItem(ATTENDANCE_SETTINGS_KEY, JSON.stringify(settings));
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
  async autoCheckIn(location = null, office = null) {
    if (!this.isAutoTrackingEnabled || this.isCheckedIn()) {
      return null;
    }

    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Use provided location or get current location
      const currentLocation = location || await locationService.getCurrentLocation();
      
      if (!currentLocation || !currentLocation.latitude || !currentLocation.longitude) {
        throw new Error('Unable to get current location. Please ensure location services are enabled.');
      }
      
      // Use provided office or check geofence
      const officeInfo = office || locationService.checkGeofence(
        currentLocation.latitude,
        currentLocation.longitude
      );

      const checkInRecord = {
        id: this.generateId(),
        userId: user.id,
        type: 'auto',
        action: 'check_in',
        timestamp: Date.now(),
        location: {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          accuracy: currentLocation.accuracy
        },
        office: officeInfo,
        method: 'geofence'
      };

      this.currentSession = {
        ...checkInRecord,
        checkOutId: null
      };

      await this.saveCurrentSession();
      // Queue for offline sync
      await offlineService.addToQueue({
        type: 'ATTENDANCE_CHECK_IN',
        data: { record: checkInRecord }
      });
      
      // Emit real-time event
      realtimeService.emit('attendance-change', {
        type: 'check-in',
        userId: user.id,
        record: checkInRecord,
        timestamp: new Date()
      });
      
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
          accuracy: location.accuracy
        },
        method: 'geofence',
        checkInId: this.currentSession.id
      };

      // Create complete attendance record
      const completeRecord = {
        id: this.generateId(),
        userId: user.id,
        date: new Date().toISOString().split('T')[0],
        checkIn: this.currentSession,
        checkOut: checkOutRecord,
        totalHours: this.clampTotalHours(
          this.calculateHours(this.currentSession.timestamp, checkOutRecord.timestamp)
        ),
        type: 'auto'
      };

      this.attendanceRecords.push(completeRecord);
      await this.saveAttendanceRecords();

      this.currentSession = null;
      await this.saveCurrentSession();

      // Queue for offline sync
      await offlineService.addToQueue({
        type: 'ATTENDANCE_CHECK_OUT',
        data: { record: completeRecord }
      });

      // Emit real-time event
      realtimeService.emit('attendance-change', {
        type: 'check-out',
        userId: user.id,
        record: completeRecord,
        timestamp: new Date()
      });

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

      const currentLocation = await locationService.getCurrentLocation();
      
      if (!currentLocation || !currentLocation.latitude || !currentLocation.longitude) {
        throw new Error('Unable to get current location. Please ensure location services are enabled.');
      }
      
      const office = locationService.checkGeofence(
        currentLocation.latitude,
        currentLocation.longitude
      );

      const checkInRecord = {
        userId: user.id,
        type: 'manual',
        action: 'check_in',
        timestamp: Date.now(),
        location: {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          accuracy: currentLocation.accuracy || 0
        },
        locationName: locationName,
        method: 'manual'
      };

      this.currentSession = {
        ...checkInRecord,
        checkOutId: null
      };

      await this.saveCurrentSession();
      // Queue for offline sync
      await offlineService.addToQueue({
        type: 'ATTENDANCE_CHECK_IN',
        data: { record: checkInRecord }
      });
      
      // Emit real-time event
      realtimeService.emit('attendance-change', {
        type: 'check-in',
        userId: user.id,
        record: checkInRecord,
        timestamp: new Date()
      });
      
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
          accuracy: location.accuracy || 0
        },
        locationName: locationName,
        method: 'manual',
        checkInId: this.currentSession.id
      };

      // Validate location before proceeding
      if (!location.latitude || !location.longitude) {
        throw new Error('Invalid location coordinates. Please ensure location services are enabled.');
      }

      // Create complete attendance record
      const completeRecord = {
        id: this.generateId(),
        userId: user.id,
        date: new Date().toISOString().split('T')[0],
        checkIn: this.currentSession,
        checkOut: checkOutRecord,
        totalHours: this.clampTotalHours(
          this.calculateHours(this.currentSession.timestamp, checkOutRecord.timestamp)
        ),
        type: 'manual'
      };

      this.attendanceRecords.push(completeRecord);
      await this.saveAttendanceRecords();

      this.currentSession = null;
      await this.saveCurrentSession();

      // Queue for offline sync
      await offlineService.addToQueue({
        type: 'ATTENDANCE_CHECK_OUT',
        data: { record: completeRecord }
      });

      // Emit real-time event
      realtimeService.emit('attendance-change', {
        type: 'check-out',
        userId: user.id,
        record: completeRecord,
        timestamp: new Date()
      });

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
    // Align to calendar week: Monday as start, Sunday as end
    const day = startOfWeek.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day; // Sunday -> -6, Mon -> 0, etc.
    startOfWeek.setDate(startOfWeek.getDate() + diffToMonday);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startDate = startOfWeek.toISOString().split('T')[0];
    const endDate = endOfWeek.toISOString().split('T')[0];

    const weeklyRecords = this.getAttendanceRecords(startDate, endDate);
    const totalHours = weeklyRecords.reduce(
      (sum, record) => sum + this.clampTotalHours(record.totalHours),
      0
    );

    return {
      records: weeklyRecords,
      totalHours: Math.round(totalHours * 100) / 100,
      daysWorked: weeklyRecords.length,
      startDate,
      endDate
    };
  }

  // Get monthly attendance summary
  getMonthlyAttendance(year = null, month = null) {
    const now = new Date();
    const targetYear = year || now.getFullYear();
    const targetMonth = month || now.getMonth();

    const startDate = new Date(targetYear, targetMonth, 1).toISOString().split('T')[0];
    const endDate = new Date(targetYear, targetMonth + 1, 0).toISOString().split('T')[0];

    const monthlyRecords = this.getAttendanceRecords(startDate, endDate);
    const totalHours = monthlyRecords.reduce(
      (sum, record) => sum + this.clampTotalHours(record.totalHours),
      0
    );

    return {
      records: monthlyRecords,
      totalHours: Math.round(totalHours * 100) / 100,
      daysWorked: monthlyRecords.length,
      startDate,
      endDate,
      month: targetMonth + 1,
      year: targetYear
    };
  }

  // Enable/disable auto tracking
  async setAutoTracking(enabled) {
    this.isAutoTrackingEnabled = enabled;
    await this.saveSettings();
  }

  // Get auto tracking status
  getAutoTrackingStatus() {
    return this.isAutoTrackingEnabled;
  }

  // Force check-out (admin function or emergency)
  async forceCheckOut(reason = 'Force checkout') {
    if (!this.isCheckedIn()) {
      return null;
    }

    try {
      const currentLocation = await locationService.getCurrentLocation();
      
      if (!currentLocation || !currentLocation.latitude || !currentLocation.longitude) {
        throw new Error('Unable to get current location. Please ensure location services are enabled.');
      }
      
      const checkOutRecord = await this.manualCheckOut(currentLocation, reason);
      return checkOutRecord;
    } catch (error) {
      console.error('Error during force check-out:', error);
      throw error;
    }
  }

  // Clear all attendance data (for testing/reset)
  async clearAllData() {
    this.attendanceRecords = [];
    this.currentSession = null;
    await this.saveAttendanceRecords();
    await this.saveCurrentSession();
  }

  // Generate dummy attendance data for testing
  async generateDummyData() {
    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const dummyRecords = [];
      const now = Date.now();
      const offices = [
        { id: 'office1', name: 'Main Office', address: '123 Main St, City' },
        { id: 'office2', name: 'Branch Office', address: '456 Oak Ave, Town' },
        { id: 'office3', name: 'Remote Office', address: '789 Pine Rd, Village' }
      ];

      // Generate data for the last 30 days
      for (let i = 0; i < 30; i++) {
        const date = new Date(now - (i * 24 * 60 * 60 * 1000));
        const dateStr = date.toISOString().split('T')[0];
        
        // Skip weekends (Saturday = 6, Sunday = 0)
        if (date.getDay() === 0 || date.getDay() === 6) {
          continue;
        }

        // Random check-in time between 8:00 AM - 10:00 AM
        const checkInHour = 8 + Math.random() * 2;
        const checkInTime = new Date(date);
        checkInTime.setHours(checkInHour, Math.floor(Math.random() * 60), 0, 0);
        
        // Random check-out time between 4:00 PM - 7:00 PM
        const checkOutHour = 16 + Math.random() * 3;
        const checkOutTime = new Date(date);
        checkOutTime.setHours(checkOutHour, Math.floor(Math.random() * 60), 0, 0);

        // Random office
        const office = offices[Math.floor(Math.random() * offices.length)];

        // Random location near office
        const officeLocation = {
          latitude: office.id === 'office1' ? 40.7128 : office.id === 'office2' ? 40.7589 : 40.7831,
          longitude: office.id === 'office1' ? -74.0060 : office.id === 'office2' ? -73.9851 : -73.9712
        };

        const checkInRecord = {
          id: this.generateId(),
          userId: user.id,
          type: Math.random() > 0.3 ? 'auto' : 'manual',
          action: 'check_in',
          timestamp: checkInTime.getTime(),
          location: {
            latitude: officeLocation.latitude + (Math.random() - 0.5) * 0.001,
            longitude: officeLocation.longitude + (Math.random() - 0.5) * 0.001,
            accuracy: Math.floor(Math.random() * 20) + 5
          },
          office: office,
          method: Math.random() > 0.5 ? 'geofence' : 'manual'
        };

        const checkOutRecord = {
          id: this.generateId(),
          userId: user.id,
          type: checkInRecord.type,
          action: 'check_out',
          timestamp: checkOutTime.getTime(),
          location: {
            latitude: officeLocation.latitude + (Math.random() - 0.5) * 0.001,
            longitude: officeLocation.longitude + (Math.random() - 0.5) * 0.001,
            accuracy: Math.floor(Math.random() * 20) + 5
          },
          method: checkInRecord.method,
          checkInId: checkInRecord.id
        };

        const totalHours = this.clampTotalHours(
          this.calculateHours(checkInTime.getTime(), checkOutTime.getTime())
        );

        const attendanceRecord = {
          id: this.generateId(),
          userId: user.id,
          date: dateStr,
          checkIn: checkInRecord,
          checkOut: checkOutRecord,
          totalHours: totalHours,
          type: checkInRecord.type
        };

        dummyRecords.push(attendanceRecord);
      }

      // Sort by date (newest first)
      dummyRecords.sort((a, b) => new Date(b.date) - new Date(a.date));

      // Add to existing records or replace
      this.attendanceRecords = [...dummyRecords, ...this.attendanceRecords];
      
      // Keep only last 60 days of records
      const sixtyDaysAgo = new Date(now - (60 * 24 * 60 * 60 * 1000));
      this.attendanceRecords = this.attendanceRecords.filter(record => 
        new Date(record.date) >= sixtyDaysAgo
      );

      await this.saveAttendanceRecords();
      
      console.log(`Generated ${dummyRecords.length} dummy attendance records`);
      return dummyRecords;
    } catch (error) {
      console.error('Error generating dummy data:', error);
      throw error;
    }
  }

  // Get attendance history for map display
  async getAttendanceHistory() {
    const records = this.getAttendanceRecords();
    const historyItems = [];
    
    records.forEach(record => {
      if (record.checkIn) {
        historyItems.push({
          id: `${record.id}_checkin`,
          type: 'check-in',
          timestamp: record.checkIn.timestamp,
          location: record.checkIn.location,
          locationName: record.checkIn.locationName || (record.checkIn.office ? record.checkIn.office.name : 'Unknown Location'),
          userId: record.userId
        });
      }
      
      if (record.checkOut) {
        historyItems.push({
          id: `${record.id}_checkout`,
          type: 'check-out',
          timestamp: record.checkOut.timestamp,
          location: record.checkOut.location,
          locationName: record.checkOut.locationName || 'Checkout Location',
          userId: record.userId
        });
      }
    });
    
    return historyItems.sort((a, b) => b.timestamp - a.timestamp);
  }

  // Export attendance data
  exportAttendanceData() {
    return {
      records: this.attendanceRecords,
      currentSession: this.currentSession,
      exportDate: new Date().toISOString()
    };
  }
}

export default new AttendanceService();
