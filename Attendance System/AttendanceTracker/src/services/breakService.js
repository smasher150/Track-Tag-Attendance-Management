import AsyncStorage from '@react-native-async-storage/async-storage';

class BreakService {
  constructor() {
    this.BREAKS_KEY = 'attendance_breaks';
    this.CURRENT_BREAK_KEY = 'current_break';
  }

  async initialize() {
    try {
      // Initialize break service
      console.log('Break service initialized');
    } catch (error) {
      console.error('Error initializing break service:', error);
    }
  }

  // Start a break
  async startBreak(breakType = 'general', location = null) {
    try {
      const breakData = {
        id: Date.now().toString(),
        type: breakType, // 'general', 'lunch', 'coffee', 'personal'
        startTime: new Date().toISOString(),
        location: location,
        isActive: true
      };

      await AsyncStorage.setItem(this.CURRENT_BREAK_KEY, JSON.stringify(breakData));
      return breakData;
    } catch (error) {
      console.error('Error starting break:', error);
      throw new Error('Failed to start break');
    }
  }

  // End current break
  async endBreak() {
    try {
      const currentBreakData = await AsyncStorage.getItem(this.CURRENT_BREAK_KEY);
      if (!currentBreakData) {
        throw new Error('No active break found');
      }

      const breakData = JSON.parse(currentBreakData);
      breakData.endTime = new Date().toISOString();
      breakData.isActive = false;
      breakData.duration = this.calculateDuration(breakData.startTime, breakData.endTime);

      // Save to breaks history
      await this.saveBreakToHistory(breakData);

      // Clear current break
      await AsyncStorage.removeItem(this.CURRENT_BREAK_KEY);

      return breakData;
    } catch (error) {
      console.error('Error ending break:', error);
      throw new Error('Failed to end break');
    }
  }

  // Get current active break
  async getCurrentBreak() {
    try {
      const currentBreakData = await AsyncStorage.getItem(this.CURRENT_BREAK_KEY);
      return currentBreakData ? JSON.parse(currentBreakData) : null;
    } catch (error) {
      console.error('Error getting current break:', error);
      return null;
    }
  }

  // Get breaks for a specific date
  async getBreaksForDate(date) {
    try {
      const allBreaks = await this.getAllBreaks();
      const targetDate = new Date(date).toDateString();
      
      return allBreaks.filter(breakItem => {
        const breakDate = new Date(breakItem.startTime).toDateString();
        return breakDate === targetDate;
      });
    } catch (error) {
      console.error('Error getting breaks for date:', error);
      return [];
    }
  }

  // Get all breaks
  async getAllBreaks() {
    try {
      const breaksData = await AsyncStorage.getItem(this.BREAKS_KEY);
      return breaksData ? JSON.parse(breaksData) : [];
    } catch (error) {
      console.error('Error getting all breaks:', error);
      return [];
    }
  }

  // Save break to history
  async saveBreakToHistory(breakData) {
    try {
      const allBreaks = await this.getAllBreaks();
      allBreaks.push(breakData);
      await AsyncStorage.setItem(this.BREAKS_KEY, JSON.stringify(allBreaks));
    } catch (error) {
      console.error('Error saving break to history:', error);
    }
  }

  // Calculate break duration
  calculateDuration(startTime, endTime) {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffMs = end - start;
    return Math.round(diffMs / (1000 * 60)); // Return duration in minutes
  }

  // Get break statistics for a period
  async getBreakStats(period = 'week') {
    try {
      const allBreaks = await this.getAllBreaks();
      const now = new Date();
      let startDate;

      switch (period) {
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(0);
      }

      const filteredBreaks = allBreaks.filter(breakItem => {
        const breakDate = new Date(breakItem.startTime);
        return breakDate >= startDate && breakDate <= now;
      });

      const totalBreaks = filteredBreaks.length;
      const totalBreakTime = filteredBreaks.reduce((total, breakItem) => {
        return total + (breakItem.duration || 0);
      }, 0);

      const breakTypes = {};
      filteredBreaks.forEach(breakItem => {
        breakTypes[breakItem.type] = (breakTypes[breakItem.type] || 0) + 1;
      });

      return {
        totalBreaks,
        totalBreakTime,
        averageBreakTime: totalBreaks > 0 ? Math.round(totalBreakTime / totalBreaks) : 0,
        breakTypes,
        breaks: filteredBreaks
      };
    } catch (error) {
      console.error('Error getting break stats:', error);
      return {
        totalBreaks: 0,
        totalBreakTime: 0,
        averageBreakTime: 0,
        breakTypes: {},
        breaks: []
      };
    }
  }

  // Get break types
  getBreakTypes() {
    return [
      { id: 'general', name: 'General Break', icon: 'pause', color: '#FF9800' },
      { id: 'lunch', name: 'Lunch Break', icon: 'restaurant', color: '#4CAF50' },
      { id: 'coffee', name: 'Coffee Break', icon: 'cafe', color: '#8D6E63' },
      { id: 'personal', name: 'Personal Break', icon: 'person', color: '#9C27B0' }
    ];
  }

  // Clear all break data
  async clearAllBreaks() {
    try {
      await AsyncStorage.removeItem(this.BREAKS_KEY);
      await AsyncStorage.removeItem(this.CURRENT_BREAK_KEY);
    } catch (error) {
      console.error('Error clearing break data:', error);
      throw new Error('Failed to clear break data');
    }
  }
}

export default new BreakService();
