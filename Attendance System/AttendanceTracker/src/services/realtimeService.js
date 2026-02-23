// Custom EventEmitter implementation for React Native
class EventEmitter {
  constructor() {
    this.events = {};
  }

  on(event, listener) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(listener);
    return this;
  }

  emit(event, ...args) {
    if (this.events[event]) {
      this.events[event].forEach(listener => {
        listener(...args);
      });
    }
    return this;
  }

  off(event, listenerToRemove) {
    if (!this.events[event]) return this;
    
    this.events[event] = this.events[event].filter(listener => 
      listener !== listenerToRemove
    );
    return this;
  }

  removeAllListeners(event) {
    if (event) {
      delete this.events[event];
    } else {
      this.events = {};
    }
    return this;
  }
}

class RealtimeService extends EventEmitter {
  constructor() {
    super();
    this.isRealtimeEnabled = false;
    this.refreshInterval = null;
    this.defaultInterval = 30000; // 30 seconds
    this.lastUpdate = null;
    this.subscribers = new Map();
    this.activeConnections = new Set();
  }

  // Enable real-time updates
  enableRealtime(interval = this.defaultInterval) {
    if (this.isRealtimeEnabled) {
      return;
    }

    this.isRealtimeEnabled = true;
    this.refreshInterval = setInterval(() => {
      this.emit('refresh');
      this.notifySubscribers();
    }, interval);

    this.emit('realtime-enabled');
    console.log(`Real-time updates enabled with ${interval}ms interval`);
  }

  // Disable real-time updates
  disableRealtime() {
    if (!this.isRealtimeEnabled) {
      return;
    }

    this.isRealtimeEnabled = false;
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }

    this.emit('realtime-disabled');
    console.log('Real-time updates disabled');
  }

  // Subscribe to real-time updates for a specific component
  subscribe(componentId, callback) {
    this.subscribers.set(componentId, {
      callback,
      lastUpdate: new Date(),
      updateCount: 0
    });

    this.activeConnections.add(componentId);
    console.log(`Component ${componentId} subscribed to real-time updates`);

    // Return unsubscribe function
    return () => {
      this.unsubscribe(componentId);
    };
  }

  // Unsubscribe from real-time updates
  unsubscribe(componentId) {
    this.subscribers.delete(componentId);
    this.activeConnections.delete(componentId);
    console.log(`Component ${componentId} unsubscribed from real-time updates`);
  }

  // Notify all subscribers
  notifySubscribers() {
    const now = new Date();
    this.lastUpdate = now;

    this.subscribers.forEach((subscriber, componentId) => {
      try {
        subscriber.callback({
          timestamp: now,
          componentId,
          updateCount: subscriber.updateCount + 1
        });
        subscriber.updateCount++;
        subscriber.lastUpdate = now;
      } catch (error) {
        console.error(`Error notifying subscriber ${componentId}:`, error);
      }
    });

    this.emit('update', {
      timestamp: now,
      activeConnections: this.activeConnections.size
    });
  }

  // Get real-time status
  getStatus() {
    return {
      isEnabled: this.isRealtimeEnabled,
      interval: this.refreshInterval ? this.refreshInterval._idleTimeout : null,
      lastUpdate: this.lastUpdate,
      activeConnections: this.activeConnections.size,
      subscribers: Array.from(this.subscribers.keys())
    };
  }

  // Check if data is fresh (within last 5 minutes)
  isDataFresh(lastDataUpdate) {
    if (!lastDataUpdate) return false;
    
    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
    return new Date(lastDataUpdate) > fiveMinutesAgo;
  }

  // Get connection quality indicator
  getConnectionQuality() {
    if (!this.isRealtimeEnabled) {
      return { quality: 'disabled', color: '#9E9E9E', description: 'Real-time updates disabled' };
    }

    const now = new Date();
    if (this.lastUpdate) {
      const timeSinceLastUpdate = now - this.lastUpdate;
      
      if (timeSinceLastUpdate < 10000) { // Less than 10 seconds
        return { quality: 'excellent', color: '#4CAF50', description: 'Excellent connection' };
      } else if (timeSinceLastUpdate < 30000) { // Less than 30 seconds
        return { quality: 'good', color: '#8BC34A', description: 'Good connection' };
      } else if (timeSinceLastUpdate < 60000) { // Less than 1 minute
        return { quality: 'fair', color: '#FF9800', description: 'Fair connection' };
      } else {
        return { quality: 'poor', color: '#F44336', description: 'Poor connection' };
      }
    }

    return { quality: 'unknown', color: '#9E9E9E', description: 'Connection status unknown' };
  }

  // Simulate real-time data changes (for demo purposes)
  simulateDataChange(type, data) {
    this.emit('data-change', { type, data, timestamp: new Date() });
  }

  // Force refresh all subscribers
  forceRefresh() {
    this.notifySubscribers();
    this.emit('force-refresh', { timestamp: new Date() });
  }

  // Set custom refresh interval
  setRefreshInterval(interval) {
    if (this.isRealtimeEnabled) {
      this.disableRealtime();
      this.enableRealtime(interval);
    } else {
      this.defaultInterval = interval;
    }
  }

  // Get statistics
  getStatistics() {
    const stats = {
      totalSubscribers: this.subscribers.size,
      activeConnections: this.activeConnections.size,
      isEnabled: this.isRealtimeEnabled,
      lastUpdate: this.lastUpdate,
      uptime: this.lastUpdate ? new Date() - this.lastUpdate : 0
    };

    // Calculate average updates per subscriber
    let totalUpdates = 0;
    this.subscribers.forEach(subscriber => {
      totalUpdates += subscriber.updateCount;
    });
    stats.averageUpdatesPerSubscriber = this.subscribers.size > 0 ? totalUpdates / this.subscribers.size : 0;

    return stats;
  }

  // Cleanup
  cleanup() {
    this.disableRealtime();
    this.subscribers.clear();
    this.activeConnections.clear();
    this.removeAllListeners();
  }
}

export default new RealtimeService();
