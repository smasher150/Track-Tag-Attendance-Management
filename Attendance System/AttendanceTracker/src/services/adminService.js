import AsyncStorage from '@react-native-async-storage/async-storage';
import attendanceService from './attendanceService';
import locationService from './locationService';
import authService from './authService';
import teamService from './teamService';

// Storage keys
const USER_LOCATIONS_KEY = 'user_locations'; // Store locations per user
const ADMIN_SETTINGS_KEY = 'admin_settings';

class AdminService {
  constructor() {
    this.userLocations = {}; // Cache for user locations
  }

  // Initialize admin service
  async initialize() {
    try {
      await this.loadUserLocations();
      await attendanceService.initialize();
    } catch (error) {
      console.error('Error initializing admin service:', error);
    }
  }

  // Load user locations from storage
  async loadUserLocations() {
    try {
      const stored = await AsyncStorage.getItem(USER_LOCATIONS_KEY);
      this.userLocations = stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Error loading user locations:', error);
      this.userLocations = {};
    }
  }

  // Save user locations to storage
  async saveUserLocations() {
    try {
      await AsyncStorage.setItem(USER_LOCATIONS_KEY, JSON.stringify(this.userLocations));
    } catch (error) {
      console.error('Error saving user locations:', error);
    }
  }

  // Update location for a specific user (called when user's location updates)
  async updateUserLocation(userId, location) {
    try {
      this.userLocations[userId] = {
        ...location,
        lastUpdated: Date.now()
      };
      await this.saveUserLocations();
    } catch (error) {
      console.error('Error updating user location:', error);
    }
  }

  // Get location for a specific user
  async getUserLocation(userId) {
    try {
      const userLocation = this.userLocations[userId];
      if (!userLocation) {
        return null;
      }

      // Check if location is stale (older than 5 minutes)
      const isStale = Date.now() - userLocation.lastUpdated > 5 * 60 * 1000;
      if (isStale) {
        return { ...userLocation, isStale: true };
      }

      return userLocation;
    } catch (error) {
      console.error('Error getting user location:', error);
      return null;
    }
  }

  // Get all students (users with role 'employee' or all users except admin)
  async getAllStudents() {
    try {
      // Get approved users from auth service (only admin-approved users)
      const approvedUsers = await authService.getApprovedUsers();
      
      // Filter to get only students/employees (exclude admin users)
      const students = approvedUsers.filter(member => 
        member.role === 'employee' || member.role === 'student'
      );
      
      // Map to expected format with additional fields
      return students.map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        department: user.department || 'General',
        isActive: user.profileActivated || true,
        profileActivated: user.profileActivated || false,
        activatedAt: user.activatedAt || null
      }));
    } catch (error) {
      console.error('Error getting all students:', error);
      return [];
    }
  }

  // Get attendance status for a student
  async getStudentAttendanceStatus(studentId, date = null) {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      // Get all attendance records
      await attendanceService.loadAttendanceRecords();
      const allRecords = attendanceService.attendanceRecords || [];

      // Filter records for this student and date
      const studentRecords = allRecords.filter(record => 
        record.userId === studentId && record.date === targetDate
      );

      if (studentRecords.length === 0) {
        return {
          status: 'absent',
          hasCheckIn: false,
          hasCheckOut: false,
          checkInTime: null,
          checkOutTime: null,
          totalHours: 0,
          method: null
        };
      }

      // Get today's record (most recent)
      const todayRecord = studentRecords[0];
      
      // Check if admin has marked as absent
      if (todayRecord.markedAbsent || (todayRecord.checkIn && todayRecord.checkIn.invalidated)) {
        return {
          status: 'absent',
          hasCheckIn: false,
          hasCheckOut: false,
          checkInTime: null,
          checkOutTime: null,
          totalHours: 0,
          method: 'admin',
          adminOverride: true
        };
      }

      const hasCheckIn = !!todayRecord.checkIn && !todayRecord.checkIn.invalidated;
      const hasCheckOut = !!todayRecord.checkOut;
      const isCheckedIn = attendanceService.getCurrentSession()?.userId === studentId;

      // Determine status
      let status = 'absent';
      if (hasCheckIn && !hasCheckOut && isCheckedIn) {
        status = 'present'; // Currently checked in
      } else if (hasCheckIn && hasCheckOut) {
        status = 'present'; // Was present today
      } else if (hasCheckIn) {
        status = 'present'; // Checked in but not out yet
      }
      
      // Check if admin override marked as present
      if (todayRecord.adminOverride && !todayRecord.markedAbsent && hasCheckIn) {
        status = 'present';
      }

      return {
        status,
        hasCheckIn,
        hasCheckOut,
        checkInTime: todayRecord.checkIn?.timestamp || null,
        checkOutTime: todayRecord.checkOut?.timestamp || null,
        totalHours: todayRecord.totalHours || 0,
        method: todayRecord.checkIn?.method || todayRecord.type || 'unknown',
        location: todayRecord.checkIn?.location || null,
        adminOverride: todayRecord.adminOverride || false
      };
    } catch (error) {
      console.error('Error getting student attendance status:', error);
      return {
        status: 'unknown',
        hasCheckIn: false,
        hasCheckOut: false,
        checkInTime: null,
        checkOutTime: null,
        totalHours: 0,
        method: null
      };
    }
  }

  // Check if student is inside geofence
  async checkStudentGeofence(studentId) {
    try {
      const userLocation = await this.getUserLocation(studentId);
      if (!userLocation || !userLocation.latitude || !userLocation.longitude) {
        return {
          isInside: false,
          office: null,
          distance: null,
          hasLocation: false
        };
      }

      const geofenceResult = locationService.checkGeofence(
        userLocation.latitude,
        userLocation.longitude
      );

      return {
        ...geofenceResult,
        hasLocation: true,
        location: userLocation
      };
    } catch (error) {
      console.error('Error checking student geofence:', error);
      return {
        isInside: false,
        office: null,
        distance: null,
        hasLocation: false
      };
    }
  }

  // Get comprehensive student data for admin view
  async getStudentAdminData(studentId) {
    try {
      const students = await this.getAllStudents();
      const student = students.find(s => s.id === studentId);
      
      if (!student) {
        return null;
      }

      const attendanceStatus = await this.getStudentAttendanceStatus(studentId);
      const geofenceStatus = await this.checkStudentGeofence(studentId);
      const userLocation = await this.getUserLocation(studentId);

      // Determine overall status
      let overallStatus = 'absent';
      if (attendanceStatus.status === 'present') {
        overallStatus = 'present';
      } else if (geofenceStatus.isInside) {
        overallStatus = 'present'; // Inside geofence but not checked in yet
      }

      return {
        student,
        attendance: attendanceStatus,
        geofence: geofenceStatus,
        location: userLocation,
        overallStatus,
        lastUpdated: userLocation?.lastUpdated || null
      };
    } catch (error) {
      console.error('Error getting student admin data:', error);
      return null;
    }
  }

  // Get all students with admin data
  async getAllStudentsWithAdminData() {
    try {
      const students = await this.getAllStudents();
      const studentsData = await Promise.all(
        students.map(async (student) => {
          return await this.getStudentAdminData(student.id);
        })
      );

      return studentsData.filter(data => data !== null);
    } catch (error) {
      console.error('Error getting all students with admin data:', error);
      return [];
    }
  }

  // Get attendance summary for all students
  async getAttendanceSummary(date = null) {
    try {
      const studentsData = await this.getAllStudentsWithAdminData();
      const targetDate = date || new Date().toISOString().split('T')[0];

      const summary = {
        total: studentsData.length,
        present: 0,
        absent: 0,
        insideGeofence: 0,
        manualCheckIn: 0,
        autoCheckIn: 0,
        checkedIn: 0,
        checkedOut: 0
      };

      studentsData.forEach(data => {
        if (data.overallStatus === 'present') {
          summary.present++;
        } else {
          summary.absent++;
        }

        if (data.geofence.isInside) {
          summary.insideGeofence++;
        }

        if (data.attendance.hasCheckIn) {
          summary.checkedIn++;
          if (data.attendance.method === 'manual') {
            summary.manualCheckIn++;
          } else if (data.attendance.method === 'geofence' || data.attendance.method === 'auto') {
            summary.autoCheckIn++;
          }
        }

        if (data.attendance.hasCheckOut) {
          summary.checkedOut++;
        }
      });

      return summary;
    } catch (error) {
      console.error('Error getting attendance summary:', error);
      return {
        total: 0,
        present: 0,
        absent: 0,
        insideGeofence: 0,
        manualCheckIn: 0,
        autoCheckIn: 0,
        checkedIn: 0,
        checkedOut: 0
      };
    }
  }

  // Simulate location update for a student (for demo purposes)
  // In a real app, this would come from the student's device
  async simulateLocationUpdate(userId, location) {
    await this.updateUserLocation(userId, location);
  }

  // Admin override: Manually change student attendance status
  async updateStudentAttendanceStatus(studentId, status, date = null, adminId = null, reason = '') {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      await attendanceService.loadAttendanceRecords();
      
      // Get current attendance status
      const currentStatus = await this.getStudentAttendanceStatus(studentId, targetDate);
      
      if (status === 'present' && currentStatus.status === 'present') {
        throw new Error('Student is already marked as present');
      }
      
      if (status === 'absent' && currentStatus.status === 'absent') {
        throw new Error('Student is already marked as absent');
      }

      // Get user location if available
      const userLocation = await this.getUserLocation(studentId);
      const defaultLocation = userLocation || {
        latitude: 12.970500,
        longitude: 80.042806,
        accuracy: 0,
        timestamp: Date.now()
      };

      if (status === 'present') {
        // Mark as present - create check-in record
        const checkInRecord = {
          id: attendanceService.generateId(),
          userId: studentId,
          type: 'admin',
          action: 'check_in',
          timestamp: Date.now(),
          location: {
            latitude: defaultLocation.latitude,
            longitude: defaultLocation.longitude,
            accuracy: defaultLocation.accuracy || 0
          },
          locationName: 'Admin Override',
          method: 'admin',
          adminId: adminId,
          reason: reason || 'Marked present by admin',
          adminOverride: true
        };

        // Check if there's an existing record for today
        const existingRecord = attendanceService.attendanceRecords.find(
          record => record.userId === studentId && record.date === targetDate
        );

        if (existingRecord) {
          // Update existing record
          existingRecord.checkIn = checkInRecord;
          existingRecord.type = 'admin';
          if (!existingRecord.checkOut) {
            // If no check-out, calculate hours from check-in to now
            existingRecord.totalHours = attendanceService.calculateHours(
              checkInRecord.timestamp,
              Date.now()
            );
          }
        } else {
          // Create new record
          const newRecord = {
            id: attendanceService.generateId(),
            userId: studentId,
            date: targetDate,
            checkIn: checkInRecord,
            checkOut: null,
            totalHours: 0,
            type: 'admin',
            adminOverride: true
          };
          attendanceService.attendanceRecords.push(newRecord);
        }

        await attendanceService.saveAttendanceRecords();
        return { success: true, message: 'Student marked as present' };
      } else if (status === 'absent') {
        // Mark as absent - remove or mark check-in as invalid
        const existingRecordIndex = attendanceService.attendanceRecords.findIndex(
          record => record.userId === studentId && record.date === targetDate
        );

        if (existingRecordIndex !== -1) {
          const existingRecord = attendanceService.attendanceRecords[existingRecordIndex];
          
          // If there's a check-in, mark it as invalid
          if (existingRecord.checkIn) {
            existingRecord.checkIn.adminOverride = true;
            existingRecord.checkIn.invalidated = true;
            existingRecord.checkIn.invalidationReason = reason || 'Marked absent by admin';
            existingRecord.checkIn.invalidatedBy = adminId;
            existingRecord.checkIn.invalidatedAt = Date.now();
          }
          
          // Remove check-out if exists
          existingRecord.checkOut = null;
          existingRecord.totalHours = 0;
          existingRecord.adminOverride = true;
          existingRecord.markedAbsent = true;
          existingRecord.absentReason = reason || 'Marked absent by admin';
          
          await attendanceService.saveAttendanceRecords();
        } else {
          // Create absent record
          const absentRecord = {
            id: attendanceService.generateId(),
            userId: studentId,
            date: targetDate,
            checkIn: null,
            checkOut: null,
            totalHours: 0,
            type: 'admin',
            adminOverride: true,
            markedAbsent: true,
            absentReason: reason || 'Marked absent by admin'
          };
          attendanceService.attendanceRecords.push(absentRecord);
          await attendanceService.saveAttendanceRecords();
        }

        return { success: true, message: 'Student marked as absent' };
      }

      throw new Error('Invalid status. Use "present" or "absent"');
    } catch (error) {
      console.error('Error updating student attendance status:', error);
      throw error;
    }
  }

  // Get attendance records for a specific student
  async getStudentAttendanceRecords(studentId, startDate = null, endDate = null) {
    try {
      await attendanceService.loadAttendanceRecords();
      let records = attendanceService.attendanceRecords.filter(
        record => record.userId === studentId
      );

      if (startDate) {
        records = records.filter(record => record.date >= startDate);
      }

      if (endDate) {
        records = records.filter(record => record.date <= endDate);
      }

      return records.sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch (error) {
      console.error('Error getting student attendance records:', error);
      return [];
    }
  }

  // Get pending registration requests
  async getPendingRegistrationRequests() {
    try {
      return await authService.getPendingRequests();
    } catch (error) {
      console.error('Error getting pending registration requests:', error);
      return [];
    }
  }

  // Accept a registration request
  async acceptRegistrationRequest(requestId) {
    try {
      const result = await authService.acceptRegistrationRequest(requestId);
      
      // Also add the user to team service
      if (result.user) {
        try {
          await teamService.addMember(result.user);
        } catch (teamError) {
          // If user already exists in team, that's okay
          if (!teamError.message.includes('already exists')) {
            console.error('Error adding user to team:', teamError);
          }
        }
      }
      
      return result;
    } catch (error) {
      console.error('Error accepting registration request:', error);
      throw error;
    }
  }

  // Reject a registration request
  async rejectRegistrationRequest(requestId) {
    try {
      return await authService.rejectRegistrationRequest(requestId);
    } catch (error) {
      console.error('Error rejecting registration request:', error);
      throw error;
    }
  }

  // Delete a user profile
  async deleteUser(userId) {
    try {
      // Delete from auth service
      await authService.deleteUser(userId);

      // Delete from team service
      try {
        const members = await teamService.getMembers();
        const updatedMembers = members.filter(m => m.id !== userId);
        await AsyncStorage.setItem('team_members', JSON.stringify(updatedMembers));
      } catch (teamError) {
        console.error('Error removing user from team:', teamError);
      }

      // Delete user location
      if (this.userLocations[userId]) {
        delete this.userLocations[userId];
        await this.saveUserLocations();
      }

      // Delete attendance records
      await attendanceService.loadAttendanceRecords();
      attendanceService.attendanceRecords = attendanceService.attendanceRecords.filter(
        record => record.userId !== userId
      );
      await attendanceService.saveAttendanceRecords();

      return { success: true };
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }
}

export default new AdminService();

