import AsyncStorage from '@react-native-async-storage/async-storage';
import attendanceService from './attendanceService';
import offlineService from './offlineService';
import authService from './authService';

const TEAM_KEY = 'team_members';
const TEAM_ATTENDANCE_KEY = 'team_attendance_data';
const PERMISSIONS_KEY = 'user_permissions';

const DEFAULT_TEAM = [
  { 
    id: '1', 
    name: 'John Doe', 
    email: 'john.doe@company.com', 
    role: 'employee', 
    department: 'Engineering', 
    isActive: true,
    joinDate: '2024-01-15',
    phone: '+1234567890',
    avatar: null,
    lastSeen: Date.now() - 86400000, // 1 day ago
    workingHours: { start: '09:00', end: '17:00' },
    permissions: ['view_own_attendance', 'mark_attendance']
  },
  { 
    id: '3', 
    name: 'Jane Smith', 
    email: 'jane.smith@company.com', 
    role: 'employee', 
    department: 'Marketing', 
    isActive: true,
    joinDate: '2024-02-01',
    phone: '+1234567891',
    avatar: null,
    lastSeen: Date.now() - 3600000, // 1 hour ago
    workingHours: { start: '09:00', end: '17:00' },
    permissions: ['view_own_attendance', 'mark_attendance']
  },
  { 
    id: '4', 
    name: 'Sam Wilson', 
    email: 'sam.wilson@company.com', 
    role: 'manager', 
    department: 'Engineering', 
    isActive: true,
    joinDate: '2023-12-01',
    phone: '+1234567892',
    avatar: null,
    lastSeen: Date.now() - 1800000, // 30 minutes ago
    workingHours: { start: '08:30', end: '17:30' },
    permissions: ['view_own_attendance', 'mark_attendance', 'view_team_attendance', 'manage_team', 'approve_leave']
  },
  { 
    id: '5', 
    name: 'Priya Patel', 
    email: 'priya.patel@company.com', 
    role: 'employee', 
    department: 'Sales', 
    isActive: false,
    joinDate: '2024-01-20',
    phone: '+1234567893',
    avatar: null,
    lastSeen: Date.now() - 604800000, // 1 week ago
    workingHours: { start: '09:00', end: '17:00' },
    permissions: ['view_own_attendance']
  },
];

// Permission definitions
const ROLE_PERMISSIONS = {
  employee: ['view_own_attendance', 'mark_attendance', 'request_leave'],
  manager: ['view_own_attendance', 'mark_attendance', 'view_team_attendance', 'manage_team', 'approve_leave', 'view_reports'],
  admin: ['view_own_attendance', 'mark_attendance', 'view_team_attendance', 'manage_team', 'approve_leave', 'view_reports', 'manage_users', 'system_settings']
};

class TeamService {
  constructor() {
    this.attendanceCache = new Map();
    this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
  }

  async initialize() {
    const existing = await AsyncStorage.getItem(TEAM_KEY);
    if (!existing) {
      // Initialize with empty team instead of dummy users
      await AsyncStorage.setItem(TEAM_KEY, JSON.stringify([]));
    }
    
    // Initialize team attendance data if not exists
    const attendanceData = await AsyncStorage.getItem(TEAM_ATTENDANCE_KEY);
    if (!attendanceData) {
      await this.initializeTeamAttendanceData();
    }
  }

  // Initialize demo attendance data for team members
  async initializeTeamAttendanceData() {
    const members = await this.getMembers();
    const attendanceData = {};
    
    members.forEach(member => {
      attendanceData[member.id] = this.generateDemoAttendanceData(member.id);
    });
    
    await AsyncStorage.setItem(TEAM_ATTENDANCE_KEY, JSON.stringify(attendanceData));
  }

  // Generate demo attendance data for a member
  generateDemoAttendanceData(memberId) {
    const data = {
      weeklyStats: {
        daysWorked: Math.floor(Math.random() * 5) + 1,
        totalHours: Math.floor(Math.random() * 40) + 20,
        averageCheckIn: '09:' + String(Math.floor(Math.random() * 30)).padStart(2, '0'),
        averageCheckOut: '17:' + String(Math.floor(Math.random() * 30)).padStart(2, '0'),
        overtimeHours: Math.floor(Math.random() * 10),
        lateArrivals: Math.floor(Math.random() * 3),
        earlyDepartures: Math.floor(Math.random() * 2)
      },
      monthlyStats: {
        daysWorked: Math.floor(Math.random() * 22) + 15,
        totalHours: Math.floor(Math.random() * 180) + 120,
        leaveDays: Math.floor(Math.random() * 5),
        sickDays: Math.floor(Math.random() * 3),
        holidayDays: Math.floor(Math.random() * 4)
      },
      recentActivity: this.generateRecentActivity(),
      currentStatus: Math.random() > 0.3 ? 'checked_in' : 'checked_out',
      lastCheckIn: Date.now() - Math.floor(Math.random() * 86400000),
      lastCheckOut: Date.now() - Math.floor(Math.random() * 43200000)
    };
    
    return data;
  }

  // Generate recent activity for demo
  generateRecentActivity() {
    const activities = [];
    const activityTypes = ['check_in', 'check_out', 'break_start', 'break_end'];
    
    for (let i = 0; i < 10; i++) {
      activities.push({
        id: `activity_${i}`,
        type: activityTypes[Math.floor(Math.random() * activityTypes.length)],
        timestamp: Date.now() - (i * 3600000), // Each activity 1 hour apart
        location: 'Office',
        notes: i === 0 ? 'Latest activity' : null
      });
    }
    
    return activities;
  }

  async getMembers() {
    try {
      // Get approved users from auth service (these are users accepted by admin)
      const approvedUsers = await authService.getApprovedUsers();
      
      // Get current team members from storage
      const teamData = await AsyncStorage.getItem(TEAM_KEY);
      const teamMembers = teamData ? JSON.parse(teamData) : [];
      
      // Filter out admin users from team display (only show employees/students)
      const nonAdminUsers = approvedUsers.filter(user => user.role !== 'admin');
      
      // Map approved users to team member format
      const approvedTeamMembers = nonAdminUsers.map(user => {
        // Check if user exists in current team
        const existingTeamMember = teamMembers.find(m => m.id === user.id);
        
        // Return existing team member or create new one from approved user
        if (existingTeamMember) {
          return {
            ...existingTeamMember,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            department: user.department || 'General',
            profileActivated: user.profileActivated || false
          };
        } else {
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            department: user.department || 'General',
            isActive: user.profileActivated || true,
            joinDate: user.activatedAt ? new Date(user.activatedAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            avatar: null,
            lastSeen: Date.now(),
            workingHours: { start: '09:00', end: '17:00' },
            permissions: ROLE_PERMISSIONS[user.role] || [],
            profileActivated: user.profileActivated || false
          };
        }
      });
      
      return approvedTeamMembers;
    } catch (error) {
      console.error('Error getting team members:', error);
      return [];
    }
  }

  async getMember(memberId) {
    const members = await this.getMembers();
    return members.find(m => m.id === memberId);
  }

  // Add a new member to the team
  async addMember(memberData) {
    const members = await this.getMembers();
    
    // Check if member already exists
    const existing = members.find(m => 
      m.id === memberData.id || 
      m.email === memberData.email ||
      m.phone === memberData.phone
    );
    
    if (existing) {
      throw new Error('Member already exists in team');
    }

    const newMember = {
      id: memberData.id,
      name: memberData.name,
      email: memberData.email,
      phone: memberData.phone,
      role: memberData.role || 'employee',
      department: memberData.department || 'General',
      isActive: true,
      joinDate: new Date().toISOString().split('T')[0],
      avatar: null,
      lastSeen: Date.now(),
      workingHours: { start: '09:00', end: '17:00' },
      permissions: ROLE_PERMISSIONS[memberData.role || 'employee'] || []
    };

    members.push(newMember);
    await AsyncStorage.setItem(TEAM_KEY, JSON.stringify(members));

    // Queue for offline sync
    await offlineService.addToQueue({
      type: 'TEAM_MEMBER_ADD',
      data: { member: newMember, timestamp: Date.now() }
    });

    return newMember;
  }

  async setMemberRole(memberId, role) {
    const members = await this.getMembers();
    const updated = members.map(m => {
      if (m.id === memberId) {
        const updatedMember = { 
          ...m, 
          role,
          permissions: ROLE_PERMISSIONS[role] || []
        };
        return updatedMember;
      }
      return m;
    });
    
    await AsyncStorage.setItem(TEAM_KEY, JSON.stringify(updated));
    
    // Queue for offline sync
    await offlineService.addToQueue({
      type: 'TEAM_MEMBER_UPDATE',
      data: { memberId, role, timestamp: Date.now() }
    });
    
    return updated.find(m => m.id === memberId);
  }

  async setMemberActive(memberId, isActive) {
    const members = await this.getMembers();
    const updated = members.map(m => (m.id === memberId ? { ...m, isActive } : m));
    await AsyncStorage.setItem(TEAM_KEY, JSON.stringify(updated));
    
    // Queue for offline sync
    await offlineService.addToQueue({
      type: 'TEAM_MEMBER_UPDATE',
      data: { memberId, isActive, timestamp: Date.now() }
    });
    
    return updated.find(m => m.id === memberId);
  }

  // Update member information
  async updateMember(memberId, updates) {
    const members = await this.getMembers();
    const updated = members.map(m => 
      m.id === memberId ? { ...m, ...updates, lastModified: Date.now() } : m
    );
    
    await AsyncStorage.setItem(TEAM_KEY, JSON.stringify(updated));
    
    // Queue for offline sync
    await offlineService.addToQueue({
      type: 'TEAM_MEMBER_UPDATE',
      data: { memberId, updates, timestamp: Date.now() }
    });
    
    return updated.find(m => m.id === memberId);
  }

  // Check user permissions
  hasPermission(userRole, permission) {
    const permissions = ROLE_PERMISSIONS[userRole] || [];
    return permissions.includes(permission);
  }

  // Get user permissions
  getUserPermissions(userRole) {
    return ROLE_PERMISSIONS[userRole] || [];
  }

  // Enhanced attendance summary with caching
  async getMemberAttendanceSummary(memberId) {
    // Check cache first
    const cacheKey = `attendance_${memberId}`;
    const cached = this.attendanceCache.get(cacheKey);
    
    if (cached && (Date.now() - cached.timestamp) < this.cacheExpiry) {
      return cached.data;
    }

    try {
      // Get from stored team attendance data
      const attendanceData = await AsyncStorage.getItem(TEAM_ATTENDANCE_KEY);
      const teamAttendance = attendanceData ? JSON.parse(attendanceData) : {};
      
      const memberData = teamAttendance[memberId];
      if (memberData) {
        // Cache the result
        this.attendanceCache.set(cacheKey, {
          data: memberData,
          timestamp: Date.now()
        });
        
        return memberData;
      }

      // Fallback to attendance service for current user
      await attendanceService.initialize();
      const weekly = attendanceService.getWeeklyAttendance();
      const fallbackData = {
        weeklyStats: {
          daysWorked: weekly?.daysWorked || 0,
          totalHours: weekly?.totalHours || 0,
          averageCheckIn: '09:00',
          averageCheckOut: '17:00',
          overtimeHours: 0,
          lateArrivals: 0,
          earlyDepartures: 0
        },
        monthlyStats: {
          daysWorked: 0,
          totalHours: 0,
          leaveDays: 0,
          sickDays: 0,
          holidayDays: 0
        },
        recentActivity: [],
        currentStatus: 'checked_out',
        lastCheckIn: weekly?.records?.[0]?.checkIn?.timestamp || null,
        lastCheckOut: weekly?.records?.[0]?.checkOut?.timestamp || null
      };
      
      return fallbackData;
    } catch (e) {
      console.error('Error getting member attendance summary:', e);
      return {
        weeklyStats: { daysWorked: 0, totalHours: 0, averageCheckIn: '09:00', averageCheckOut: '17:00', overtimeHours: 0, lateArrivals: 0, earlyDepartures: 0 },
        monthlyStats: { daysWorked: 0, totalHours: 0, leaveDays: 0, sickDays: 0, holidayDays: 0 },
        recentActivity: [],
        currentStatus: 'checked_out',
        lastCheckIn: null,
        lastCheckOut: null
      };
    }
  }

  async getTeamAttendanceSummary() {
    const members = await this.getMembers();
    const summaries = await Promise.all(
      members.map(async m => ({
        member: m,
        attendance: await this.getMemberAttendanceSummary(m.id),
      }))
    );
    return summaries;
  }

  // Get team statistics
  async getTeamStatistics() {
    const members = await this.getMembers();
    const activeMembers = members.filter(m => m.isActive);
    const attendanceSummaries = await this.getTeamAttendanceSummary();
    
    const stats = {
      totalMembers: members.length,
      activeMembers: activeMembers.length,
      inactiveMembers: members.length - activeMembers.length,
      departments: {},
      roles: {},
      attendanceOverview: {
        checkedIn: 0,
        checkedOut: 0,
        totalHoursToday: 0,
        averageWorkingHours: 0
      }
    };

    // Calculate department and role distribution
    members.forEach(member => {
      stats.departments[member.department] = (stats.departments[member.department] || 0) + 1;
      stats.roles[member.role] = (stats.roles[member.role] || 0) + 1;
    });

    // Calculate attendance overview
    let totalHours = 0;
    attendanceSummaries.forEach(({ attendance }) => {
      if (attendance.currentStatus === 'checked_in') {
        stats.attendanceOverview.checkedIn++;
      } else {
        stats.attendanceOverview.checkedOut++;
      }
      totalHours += attendance.weeklyStats.totalHours || 0;
    });

    stats.attendanceOverview.averageWorkingHours = attendanceSummaries.length > 0 
      ? Math.round(totalHours / attendanceSummaries.length * 10) / 10 
      : 0;

    return stats;
  }

  // Bulk operations
  async bulkUpdateMembers(memberIds, updates) {
    const members = await this.getMembers();
    const updated = members.map(m => 
      memberIds.includes(m.id) ? { ...m, ...updates, lastModified: Date.now() } : m
    );
    
    await AsyncStorage.setItem(TEAM_KEY, JSON.stringify(updated));
    
    // Queue for offline sync
    await offlineService.addToQueue({
      type: 'TEAM_BULK_UPDATE',
      data: { memberIds, updates, timestamp: Date.now() }
    });
    
    return updated.filter(m => memberIds.includes(m.id));
  }

  // Search and filter members
  async searchMembers(query, filters = {}) {
    const members = await this.getMembers();
    let filtered = members;

    // Apply text search
    if (query) {
      const searchTerm = query.toLowerCase();
      filtered = filtered.filter(member => 
        member.name.toLowerCase().includes(searchTerm) ||
        member.email.toLowerCase().includes(searchTerm) ||
        member.department.toLowerCase().includes(searchTerm)
      );
    }

    // Apply filters
    if (filters.department) {
      filtered = filtered.filter(member => member.department === filters.department);
    }
    
    if (filters.role) {
      filtered = filtered.filter(member => member.role === filters.role);
    }
    
    if (filters.isActive !== undefined) {
      filtered = filtered.filter(member => member.isActive === filters.isActive);
    }

    return filtered;
  }

  // Clear cache
  clearCache() {
    this.attendanceCache.clear();
  }
}

export default new TeamService();


