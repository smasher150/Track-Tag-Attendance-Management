import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from './authService';

const LEAVE_REQUESTS_KEY = 'leave_requests';

class LeaveService {
  constructor() {
    this.leaveRequests = [];
  }

  async initialize() {
    try {
      const stored = await AsyncStorage.getItem(LEAVE_REQUESTS_KEY);
      this.leaveRequests = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error initializing leave service:', error);
      this.leaveRequests = [];
    }
  }

  async save() {
    try {
      await AsyncStorage.setItem(LEAVE_REQUESTS_KEY, JSON.stringify(this.leaveRequests));
    } catch (error) {
      console.error('Error saving leave requests:', error);
    }
  }

  generateId() {
    return Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9);
  }

  async requestLeave({ startDate, endDate, type, reason }) {
    await this.initialize();
    const user = await authService.getCurrentUser();
    if (!user) {
      throw new Error('User not logged in');
    }

    const request = {
      id: this.generateId(),
      userId: user.id,
      startDate, // YYYY-MM-DD
      endDate,   // YYYY-MM-DD
      type,      // 'Sick', 'Casual', 'Other'
      reason: reason || '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
    };

    this.leaveRequests.push(request);
    await this.save();
    return request;
  }

  async getAllRequests() {
    await this.initialize();
    return [...this.leaveRequests].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async getPendingRequests() {
    const all = await this.getAllRequests();
    return all.filter(r => r.status === 'pending');
  }

  async updateRequestStatus(requestId, status, adminId = null) {
    await this.initialize();
    const idx = this.leaveRequests.findIndex(r => r.id === requestId);
    if (idx === -1) {
      throw new Error('Leave request not found');
    }

    this.leaveRequests[idx].status = status; // 'approved' | 'rejected'
    this.leaveRequests[idx].reviewedAt = new Date().toISOString();
    this.leaveRequests[idx].reviewedBy = adminId;

    await this.save();
    return this.leaveRequests[idx];
  }

  // Get approved leaves overlapping a date range (for reports)
  async getApprovedLeavesForPeriod(startDate, endDate) {
    await this.initialize();
    const start = new Date(startDate);
    const end = new Date(endDate);

    return this.leaveRequests.filter(r => {
      if (r.status !== 'approved') return false;
      const reqStart = new Date(r.startDate);
      const reqEnd = new Date(r.endDate || r.startDate);
      return reqStart <= end && reqEnd >= start;
    });
  }

  // Get all approved leave days for a specific user in a month
  async getUserLeaveDaysForMonth(userId, year, monthIndex) {
    await this.initialize();
    const start = new Date(year, monthIndex, 1);
    const end = new Date(year, monthIndex + 1, 0);

    const leaves = this.leaveRequests.filter(r => {
      if (r.status !== 'approved' || r.userId !== userId) return false;
      const reqStart = new Date(r.startDate);
      const reqEnd = new Date(r.endDate || r.startDate);
      return reqStart <= end && reqEnd >= start;
    });

    const days = new Set();
    leaves.forEach(r => {
      const reqStart = new Date(r.startDate);
      const reqEnd = new Date(r.endDate || r.startDate);
      const current = new Date(Math.max(reqStart, start));
      const last = new Date(Math.min(reqEnd, end));

      while (current <= last) {
        days.add(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
      }
    });

    return Array.from(days);
  }
}

export default new LeaveService();
