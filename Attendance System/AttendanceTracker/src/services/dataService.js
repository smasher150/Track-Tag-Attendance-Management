import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from './authService';

// Storage keys
const SYNC_QUEUE_KEY = 'sync_queue';
const LAST_SYNC_KEY = 'last_sync_timestamp';
const OFFLINE_MODE_KEY = 'offline_mode';

// Dummy backend API endpoints
const API_BASE_URL = 'https://api.attendance-tracker.com'; // Dummy URL
const API_ENDPOINTS = {
  SYNC_ATTENDANCE: '/api/attendance/sync',
  GET_ATTENDANCE: '/api/attendance',
  UPDATE_ATTENDANCE: '/api/attendance/update',
  DELETE_ATTENDANCE: '/api/attendance/delete',
  GET_USER_PROFILE: '/api/user/profile',
  UPDATE_USER_PROFILE: '/api/user/profile/update'
};

class DataService {
  constructor() {
    this.syncQueue = [];
    this.isOnline = true;
    this.isSyncing = false;
    this.lastSyncTimestamp = null;
  }

  // Initialize data service
  async initialize() {
    try {
      await this.loadSyncQueue();
      await this.loadLastSyncTimestamp();
      await this.checkOnlineStatus();
    } catch (error) {
      console.error('Error initializing data service:', error);
    }
  }

  // Load sync queue from storage
  async loadSyncQueue() {
    try {
      const stored = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      this.syncQueue = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading sync queue:', error);
      this.syncQueue = [];
    }
  }

  // Save sync queue to storage
  async saveSyncQueue() {
    try {
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.syncQueue));
    } catch (error) {
      console.error('Error saving sync queue:', error);
    }
  }

  // Load last sync timestamp
  async loadLastSyncTimestamp() {
    try {
      const stored = await AsyncStorage.getItem(LAST_SYNC_KEY);
      this.lastSyncTimestamp = stored ? parseInt(stored) : null;
    } catch (error) {
      console.error('Error loading last sync timestamp:', error);
      this.lastSyncTimestamp = null;
    }
  }

  // Save last sync timestamp
  async saveLastSyncTimestamp() {
    try {
      this.lastSyncTimestamp = Date.now();
      await AsyncStorage.setItem(LAST_SYNC_KEY, this.lastSyncTimestamp.toString());
    } catch (error) {
      console.error('Error saving last sync timestamp:', error);
    }
  }

  // Check online status (dummy implementation)
  async checkOnlineStatus() {
    // In a real app, this would check network connectivity
    this.isOnline = true; // Always online for demo
    return this.isOnline;
  }

  // Add item to sync queue
  async addToSyncQueue(action, data, priority = 'normal') {
    const queueItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      action: action,
      data: data,
      timestamp: Date.now(),
      priority: priority,
      retryCount: 0,
      maxRetries: 3
    };

    this.syncQueue.push(queueItem);
    await this.saveSyncQueue();

    // Try to sync immediately if online
    if (this.isOnline && !this.isSyncing) {
      this.syncData();
    }

    return queueItem.id;
  }

  // Remove item from sync queue
  async removeFromSyncQueue(itemId) {
    this.syncQueue = this.syncQueue.filter(item => item.id !== itemId);
    await this.saveSyncQueue();
  }

  // Simulate API call with delay and potential failure
  async simulateApiCall(endpoint, method = 'POST', data = null) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    // Simulate occasional failures (10% chance)
    if (Math.random() < 0.1) {
      throw new Error('Network error: Connection timeout');
    }

    // Simulate successful response
    return {
      success: true,
      data: data,
      timestamp: Date.now(),
      endpoint: endpoint,
      method: method
    };
  }

  // Sync attendance data
  async syncAttendanceData(attendanceRecord) {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      // In a real app, this would make actual HTTP request
      const response = await this.simulateApiCall(
        API_ENDPOINTS.SYNC_ATTENDANCE,
        'POST',
        {
          ...attendanceRecord,
          authToken: token,
          deviceId: 'dummy-device-id',
          appVersion: '1.0.0'
        }
      );

      console.log('Attendance data synced successfully:', response);
      return response;
    } catch (error) {
      console.error('Error syncing attendance data:', error);
      throw error;
    }
  }

  // Sync user profile data
  async syncUserProfile(profileData) {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await this.simulateApiCall(
        API_ENDPOINTS.UPDATE_USER_PROFILE,
        'PUT',
        {
          ...profileData,
          authToken: token
        }
      );

      console.log('User profile synced successfully:', response);
      return response;
    } catch (error) {
      console.error('Error syncing user profile:', error);
      throw error;
    }
  }

  // Process sync queue
  async syncData() {
    if (this.isSyncing || !this.isOnline || this.syncQueue.length === 0) {
      return;
    }

    this.isSyncing = true;
    console.log(`Starting sync process. Queue size: ${this.syncQueue.length}`);

    // Sort queue by priority and timestamp
    const sortedQueue = [...this.syncQueue].sort((a, b) => {
      const priorityOrder = { high: 3, normal: 2, low: 1 };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      return priorityDiff !== 0 ? priorityDiff : a.timestamp - b.timestamp;
    });

    const successfulSyncs = [];
    const failedSyncs = [];

    for (const item of sortedQueue) {
      try {
        let response;

        switch (item.action) {
          case 'sync_attendance':
            response = await this.syncAttendanceData(item.data);
            break;
          case 'sync_profile':
            response = await this.syncUserProfile(item.data);
            break;
          default:
            console.warn(`Unknown sync action: ${item.action}`);
            continue;
        }

        successfulSyncs.push(item.id);
        console.log(`Successfully synced item ${item.id}`);
      } catch (error) {
        item.retryCount++;
        
        if (item.retryCount >= item.maxRetries) {
          console.error(`Failed to sync item ${item.id} after ${item.maxRetries} attempts:`, error);
          failedSyncs.push(item.id);
        } else {
          console.warn(`Sync failed for item ${item.id}, will retry (${item.retryCount}/${item.maxRetries}):`, error);
        }
      }
    }

    // Remove successfully synced items
    for (const itemId of successfulSyncs) {
      await this.removeFromSyncQueue(itemId);
    }

    // Remove permanently failed items
    for (const itemId of failedSyncs) {
      await this.removeFromSyncQueue(itemId);
    }

    if (successfulSyncs.length > 0) {
      await this.saveLastSyncTimestamp();
    }

    this.isSyncing = false;
    console.log(`Sync process completed. Successful: ${successfulSyncs.length}, Failed: ${failedSyncs.length}`);
  }

  // Get sync status
  getSyncStatus() {
    return {
      isOnline: this.isOnline,
      isSyncing: this.isSyncing,
      queueSize: this.syncQueue.length,
      lastSyncTimestamp: this.lastSyncTimestamp,
      pendingItems: this.syncQueue.map(item => ({
        id: item.id,
        action: item.action,
        timestamp: item.timestamp,
        retryCount: item.retryCount
      }))
    };
  }

  // Force sync
  async forcSync() {
    await this.checkOnlineStatus();
    if (this.isOnline) {
      await this.syncData();
    } else {
      throw new Error('Cannot sync while offline');
    }
  }

  // Enable offline mode
  async enableOfflineMode() {
    this.isOnline = false;
    await AsyncStorage.setItem(OFFLINE_MODE_KEY, 'true');
  }

  // Disable offline mode
  async disableOfflineMode() {
    this.isOnline = true;
    await AsyncStorage.removeItem(OFFLINE_MODE_KEY);
    
    // Try to sync queued data
    if (this.syncQueue.length > 0) {
      await this.syncData();
    }
  }

  // Get offline mode status
  async isOfflineMode() {
    try {
      const stored = await AsyncStorage.getItem(OFFLINE_MODE_KEY);
      return stored === 'true';
    } catch (error) {
      return false;
    }
  }

  // Clear sync queue
  async clearSyncQueue() {
    this.syncQueue = [];
    await this.saveSyncQueue();
  }

  // Get data integrity hash (for tamper detection)
  generateDataHash(data) {
    // Simple hash function for demo purposes
    // In production, use a proper cryptographic hash
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  // Verify data integrity
  verifyDataIntegrity(data, expectedHash) {
    const actualHash = this.generateDataHash(data);
    return actualHash === expectedHash;
  }

  // Create tamper-proof record
  createTamperProofRecord(data) {
    const timestamp = Date.now();
    const hash = this.generateDataHash({ ...data, timestamp });
    
    return {
      ...data,
      timestamp,
      hash,
      version: '1.0'
    };
  }

  // Validate tamper-proof record
  validateTamperProofRecord(record) {
    const { hash, ...dataWithoutHash } = record;
    const expectedHash = this.generateDataHash(dataWithoutHash);
    return hash === expectedHash;
  }
}

export default new DataService();
