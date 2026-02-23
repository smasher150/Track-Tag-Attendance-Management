import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

// Storage keys for offline functionality
const OFFLINE_QUEUE_KEY = 'offline_queue';
const SYNC_STATUS_KEY = 'sync_status';
const OFFLINE_DATA_KEY = 'offline_data';
const LAST_SYNC_KEY = 'last_sync_timestamp';

class OfflineService {
  constructor() {
    this.isOnline = true;
    this.syncQueue = [];
    this.syncInProgress = false;
    this.listeners = [];
    this.autoSyncEnabled = true;
  }

  // Initialize offline service
  async initialize() {
    try {
      // Load offline queue and sync status
      await this.loadOfflineQueue();
      await this.loadSyncStatus();
      
      // Set up network monitoring
      this.setupNetworkMonitoring();
      
      // Check initial network state
      const netInfo = await NetInfo.fetch();
      this.isOnline = netInfo.isConnected && netInfo.isInternetReachable;
      
      console.log('OfflineService initialized. Online status:', this.isOnline);
      
      // Auto-sync if online
      if (this.isOnline && this.autoSyncEnabled) {
        this.syncPendingData();
      }
    } catch (error) {
      console.error('Error initializing offline service:', error);
    }
  }

  // Set up network state monitoring
  setupNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOnline = this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;
      
      console.log('Network state changed:', {
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
        type: state.type,
        wasOnline,
        isOnline: this.isOnline
      });
      
      // Notify listeners about connectivity change
      this.notifyListeners({
        isOnline: this.isOnline,
        connectionType: state.type,
        wasOnline
      });
      
      // Auto-sync when coming back online
      if (!wasOnline && this.isOnline && this.autoSyncEnabled) {
        setTimeout(() => this.syncPendingData(), 1000);
      }
    });
  }

  // Add connectivity change listener
  addConnectivityListener(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(listener => listener !== callback);
    };
  }

  // Notify all listeners about connectivity changes
  notifyListeners(data) {
    this.listeners.forEach(listener => {
      try {
        listener(data);
      } catch (error) {
        console.error('Error in connectivity listener:', error);
      }
    });
  }

  // Get current online status
  getOnlineStatus() {
    return {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      queueLength: this.syncQueue.length,
      lastSync: this.lastSyncTimestamp
    };
  }

  // Load offline queue from storage
  async loadOfflineQueue() {
    try {
      const stored = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      this.syncQueue = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading offline queue:', error);
      this.syncQueue = [];
    }
  }

  // Save offline queue to storage
  async saveOfflineQueue() {
    try {
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(this.syncQueue));
    } catch (error) {
      console.error('Error saving offline queue:', error);
    }
  }

  // Load sync status
  async loadSyncStatus() {
    try {
      const lastSync = await AsyncStorage.getItem(LAST_SYNC_KEY);
      this.lastSyncTimestamp = lastSync ? parseInt(lastSync) : null;
    } catch (error) {
      console.error('Error loading sync status:', error);
    }
  }

  // Add operation to offline queue
  async addToQueue(operation) {
    const queueItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      operation: operation.type,
      data: operation.data,
      retryCount: 0,
      maxRetries: 3
    };

    this.syncQueue.push(queueItem);
    await this.saveOfflineQueue();
    
    console.log('Added to offline queue:', queueItem);
    
    // Try to sync immediately if online
    if (this.isOnline && !this.syncInProgress) {
      this.syncPendingData();
    }
    
    return queueItem.id;
  }

  // Sync pending data when online
  async syncPendingData() {
    if (!this.isOnline || this.syncInProgress || this.syncQueue.length === 0) {
      return;
    }

    this.syncInProgress = true;
    console.log('Starting sync of', this.syncQueue.length, 'items');

    const successfulSyncs = [];
    const failedSyncs = [];

    for (const item of this.syncQueue) {
      try {
        const success = await this.processSyncItem(item);
        if (success) {
          successfulSyncs.push(item.id);
        } else {
          item.retryCount++;
          if (item.retryCount >= item.maxRetries) {
            failedSyncs.push(item.id);
            console.error('Max retries reached for sync item:', item);
          }
        }
      } catch (error) {
        console.error('Error processing sync item:', item, error);
        item.retryCount++;
        if (item.retryCount >= item.maxRetries) {
          failedSyncs.push(item.id);
        }
      }
    }

    // Remove successfully synced and permanently failed items
    this.syncQueue = this.syncQueue.filter(
      item => !successfulSyncs.includes(item.id) && !failedSyncs.includes(item.id)
    );

    await this.saveOfflineQueue();
    
    // Update last sync timestamp
    this.lastSyncTimestamp = Date.now();
    await AsyncStorage.setItem(LAST_SYNC_KEY, this.lastSyncTimestamp.toString());

    this.syncInProgress = false;
    
    console.log('Sync completed:', {
      successful: successfulSyncs.length,
      failed: failedSyncs.length,
      remaining: this.syncQueue.length
    });

    // Notify listeners about sync completion
    this.notifyListeners({
      syncCompleted: true,
      successful: successfulSyncs.length,
      failed: failedSyncs.length,
      remaining: this.syncQueue.length
    });
  }

  // Process individual sync item
  async processSyncItem(item) {
    try {
      switch (item.operation) {
        case 'ATTENDANCE_CHECK_IN':
        case 'ATTENDANCE_CHECK_OUT':
          return await this.syncAttendanceRecord(item);
        case 'TEAM_MEMBER_ADD':
          return await this.syncTeamMemberAdd(item);
        case 'TEAM_MEMBER_UPDATE':
          return await this.syncTeamMemberUpdate(item);
        case 'TEAM_BULK_UPDATE':
          return await this.syncTeamBulkUpdate(item);
        case 'PROFILE_UPDATE':
          return await this.syncProfileUpdate(item);
        default:
          console.warn('Unknown sync operation:', item.operation);
          return false;
      }
    } catch (error) {
      console.error('Error processing sync item:', error);
      return false;
    }
  }

  // Sync attendance record (mock implementation)
  async syncAttendanceRecord(item) {
    // In a real app, this would make API calls to sync with backend
    console.log('Syncing attendance record:', item);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock success (in real app, handle actual API response)
    return true;
  }

  // Sync team member update (mock implementation)
  async syncTeamMemberUpdate(item) {
    console.log('Syncing team member update:', item);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Mock success
    return true;
  }

  // Sync team bulk update (mock implementation)
  async syncTeamBulkUpdate(item) {
    console.log('Syncing team bulk update:', item);

    // In a real app, this would call your backend API to update
    // multiple team members at once.

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 400));

    // Mock success so items don't get stuck in the queue
    return true;
  }

  // Sync team member add (mock implementation)
  async syncTeamMemberAdd(item) {
    console.log('Syncing team member add:', item);

    // In a real app, this is where you would call your backend API
    // to create the team member on the server.

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 300));

    // Mock success for now so new members are considered synced
    return true;
  }

  // Sync profile update (mock implementation)
  async syncProfileUpdate(item) {
    console.log('Syncing profile update:', item);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // Mock success
    return true;
  }

  // Store data for offline access
  async storeOfflineData(key, data) {
    try {
      const offlineData = await this.getOfflineData();
      offlineData[key] = {
        data,
        timestamp: Date.now(),
        synced: this.isOnline
      };
      
      await AsyncStorage.setItem(OFFLINE_DATA_KEY, JSON.stringify(offlineData));
      return true;
    } catch (error) {
      console.error('Error storing offline data:', error);
      return false;
    }
  }

  // Get offline data
  async getOfflineData(key = null) {
    try {
      const stored = await AsyncStorage.getItem(OFFLINE_DATA_KEY);
      const offlineData = stored ? JSON.parse(stored) : {};
      
      if (key) {
        return offlineData[key] || null;
      }
      
      return offlineData;
    } catch (error) {
      console.error('Error getting offline data:', error);
      return key ? null : {};
    }
  }

  // Clear offline data
  async clearOfflineData(key = null) {
    try {
      if (key) {
        const offlineData = await this.getOfflineData();
        delete offlineData[key];
        await AsyncStorage.setItem(OFFLINE_DATA_KEY, JSON.stringify(offlineData));
      } else {
        await AsyncStorage.removeItem(OFFLINE_DATA_KEY);
      }
      return true;
    } catch (error) {
      console.error('Error clearing offline data:', error);
      return false;
    }
  }

  // Force sync (manual trigger)
  async forceSync() {
    if (!this.isOnline) {
      throw new Error('Cannot sync while offline');
    }
    
    return await this.syncPendingData();
  }

  // Get sync statistics
  getSyncStats() {
    return {
      queueLength: this.syncQueue.length,
      lastSync: this.lastSyncTimestamp,
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      autoSyncEnabled: this.autoSyncEnabled
    };
  }

  // Enable/disable auto sync
  setAutoSync(enabled) {
    this.autoSyncEnabled = enabled;
  }
}

export default new OfflineService();
