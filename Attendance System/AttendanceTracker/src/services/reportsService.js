import AsyncStorage from '@react-native-async-storage/async-storage';
import attendanceService from './attendanceService';
import breakService from './breakService';
import leaveService from './leaveService';
import authService from './authService';

class ReportsService {
  constructor() {
    this.REPORTS_KEY = 'attendance_reports';
  }

  // Get number of approved leave days for current user within a period
  async getLeaveDaysForPeriod(startDate, endDate) {
    try {
      const user = await authService.getCurrentUser();
      if (!user) {
        return { leaveDaysCount: 0 };
      }

      const approvedLeaves = await leaveService.getApprovedLeavesForPeriod(startDate, endDate);
      const userLeaves = approvedLeaves.filter(r => r.userId === user.id);

      const days = new Set();
      userLeaves.forEach(r => {
        const rangeStart = new Date(r.startDate);
        const rangeEnd = new Date(r.endDate || r.startDate);
        const start = new Date(startDate);
        const end = new Date(endDate);

        const current = new Date(Math.max(rangeStart, start));
        const last = new Date(Math.min(rangeEnd, end));

        while (current <= last) {
          days.add(current.toISOString().split('T')[0]);
          current.setDate(current.getDate() + 1);
        }
      });

      return { leaveDaysCount: days.size };
    } catch (error) {
      console.error('Error getting leave days for period:', error);
      return { leaveDaysCount: 0 };
    }
  }

  async initialize() {
    try {
      console.log('Reports service initialized');
    } catch (error) {
      console.error('Error initializing reports service:', error);
    }
  }

  // Generate comprehensive report for a period
  async generateReport(period = 'week', startDate = null, endDate = null) {
    try {
      const now = new Date();
      let start, end;

      if (startDate && endDate) {
        start = new Date(startDate);
        end = new Date(endDate);
      } else {
        switch (period) {
          case 'custom':
            // Custom period should have startDate and endDate provided
            throw new Error('Custom period requires startDate and endDate');
          case 'week': {
            // Align to calendar week (Mon-Sun)
            const today = new Date(now);
            const day = today.getDay();
            const diffToMonday = day === 0 ? -6 : 1 - day; // Sunday -> -6, Mon -> 0, etc.
            start = new Date(today);
            start.setHours(0, 0, 0, 0);
            start.setDate(start.getDate() + diffToMonday);

            end = new Date(start);
            end.setDate(start.getDate() + 6);
            end.setHours(23, 59, 59, 999);
            break;
          }
          case 'month':
            start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          case 'quarter':
            start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          case 'year':
            start = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          default:
            start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            end = now;
        }
      }

      // Get attendance data
      const attendanceData = await this.getAttendanceDataForPeriod(start, end);

      // Get approved leave days for this user within the period
      const leaveInfo = await this.getLeaveDaysForPeriod(start, end);
      
      // Get break data
      const breakData = await this.getBreakDataForPeriod(start, end);
      
      // Calculate statistics (including leave days)
      const stats = this.calculateStatistics(attendanceData, breakData, start, end, leaveInfo.leaveDaysCount);
      
      // Generate insights
      const insights = this.generateInsights(stats, attendanceData, breakData);
      
      // Create report
      const report = {
        id: Date.now().toString(),
        period,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        generatedAt: now.toISOString(),
        stats,
        insights,
        attendanceData,
        breakData,
        charts: this.generateChartData(attendanceData, breakData, start, end)
      };

      // Save report
      await this.saveReport(report);
      
      return report;
    } catch (error) {
      console.error('Error generating report:', error);
      throw new Error('Failed to generate report');
    }
  }

  async getAttendanceDataForPeriod(startDate, endDate) {
    try {
      const allRecords = attendanceService.getAttendanceRecords();
      console.log('📊 All attendance records:', allRecords.length);
      console.log('📅 Filter period:', { 
        start: startDate.toISOString().split('T')[0], 
        end: endDate.toISOString().split('T')[0] 
      });
      
      const filteredRecords = allRecords.filter(record => {
        const recordDate = new Date(record.date);
        const isInRange = recordDate >= startDate && recordDate <= endDate;
        if (allRecords.length < 10) {
          console.log(`🔍 Record ${record.date}:`, {
            recordDate: recordDate.toISOString().split('T')[0],
            isInRange,
            record
          });
        }
        return isInRange;
      });
      
      console.log('✅ Filtered records:', filteredRecords.length);
      return filteredRecords;
    } catch (error) {
      console.error('Error getting attendance data:', error);
      return [];
    }
  }

  async getBreakDataForPeriod(startDate, endDate) {
    try {
      const allBreaks = await breakService.getAllBreaks();
      
      return allBreaks.filter(breakItem => {
        const breakDate = new Date(breakItem.startTime);
        return breakDate >= startDate && breakDate <= endDate;
      });
    } catch (error) {
      console.error('Error getting break data:', error);
      return [];
    }
  }

  calculateStatistics(attendanceData, breakData, startDate, endDate, leaveDaysCount = 0) {
    const totalDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    const workingDays = this.getWorkingDays(startDate, endDate);
    
    // Attendance statistics
    const daysWorked = attendanceData.length;
    const totalWorkHours = attendanceData.reduce((total, record) => {
      return total + (record.totalHours || 0);
    }, 0);
    
    const averageWorkHours = daysWorked > 0 ? totalWorkHours / daysWorked : 0;
    const leaveDays = leaveDaysCount || 0;
    // Treat approved leave days as not hurting attendance rate
    const attendanceRate = workingDays > 0 ? ((daysWorked + leaveDays) / workingDays) * 100 : 0;
    
    // Break statistics
    const totalBreaks = breakData.length;
    const totalBreakTime = breakData.reduce((total, breakItem) => {
      return total + (breakItem.duration || 0);
    }, 0);
    
    const averageBreakTime = totalBreaks > 0 ? totalBreakTime / totalBreaks : 0;
    const averageBreaksPerDay = daysWorked > 0 ? totalBreaks / daysWorked : 0;
    
    // Time analysis
    const checkInTimes = attendanceData.map(record => {
      const checkInTime = new Date(record.checkIn.timestamp);
      return checkInTime.getHours() + (checkInTime.getMinutes() / 60);
    });
    
    const checkOutTimes = attendanceData
      .filter(record => record.checkOut)
      .map(record => {
        const checkOutTime = new Date(record.checkOut.timestamp);
        return checkOutTime.getHours() + (checkOutTime.getMinutes() / 60);
      });
    
    const averageCheckInTime = checkInTimes.length > 0 
      ? checkInTimes.reduce((sum, time) => sum + time, 0) / checkInTimes.length 
      : 0;
    
    const averageCheckOutTime = checkOutTimes.length > 0 
      ? checkOutTimes.reduce((sum, time) => sum + time, 0) / checkOutTimes.length 
      : 0;
    
    // Break type analysis
    const breakTypes = {};
    breakData.forEach(breakItem => {
      breakTypes[breakItem.type] = (breakTypes[breakItem.type] || 0) + 1;
    });
    
    // Productivity score (simplified calculation)
    const productivityScore = this.calculateProductivityScore(
      attendanceRate, 
      averageWorkHours, 
      averageBreakTime, 
      averageBreaksPerDay
    );

    return {
      period: {
        totalDays,
        workingDays,
        daysWorked,
        leaveDays,
        attendanceRate: Math.round(attendanceRate * 100) / 100
      },
      work: {
        totalWorkHours: Math.round(totalWorkHours * 100) / 100,
        averageWorkHours: Math.round(averageWorkHours * 100) / 100,
        averageCheckInTime: Math.round(averageCheckInTime * 100) / 100,
        averageCheckOutTime: Math.round(averageCheckOutTime * 100) / 100
      },
      breaks: {
        totalBreaks,
        totalBreakTime: Math.round(totalBreakTime * 100) / 100,
        averageBreakTime: Math.round(averageBreakTime * 100) / 100,
        averageBreaksPerDay: Math.round(averageBreaksPerDay * 100) / 100,
        breakTypes
      },
      productivity: {
        score: Math.round(productivityScore * 100) / 100,
        level: this.getProductivityLevel(productivityScore)
      }
    };
  }

  calculateProductivityScore(attendanceRate, avgWorkHours, avgBreakTime, avgBreaksPerDay) {
    // Normalize values (0-100 scale)
    const attendanceScore = Math.min(attendanceRate, 100);
    const workHoursScore = Math.min((avgWorkHours / 8) * 100, 100); // 8 hours = 100%
    const breakScore = Math.max(0, 100 - (avgBreakTime / 30) * 100); // 30 min break = 0%
    const breakFrequencyScore = Math.max(0, 100 - (avgBreaksPerDay / 5) * 100); // 5 breaks = 0%
    
    // Weighted average
    return (attendanceScore * 0.3 + workHoursScore * 0.3 + breakScore * 0.2 + breakFrequencyScore * 0.2);
  }

  getProductivityLevel(score) {
    if (score >= 90) return 'Excellent';
    if (score >= 80) return 'Good';
    if (score >= 70) return 'Average';
    if (score >= 60) return 'Below Average';
    return 'Needs Improvement';
  }

  getWorkingDays(startDate, endDate) {
    let count = 0;
    const current = new Date(startDate);
    
    while (current <= endDate) {
      const dayOfWeek = current.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Not Sunday (0) or Saturday (6)
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    
    return count;
  }

  generateInsights(stats, attendanceData, breakData) {
    const insights = [];
    
    // Attendance insights
    if (stats.period.attendanceRate >= 95) {
      insights.push({
        type: 'positive',
        category: 'attendance',
        title: 'Excellent Attendance',
        message: `You have a ${stats.period.attendanceRate}% attendance rate. Keep up the great work!`
      });
    } else if (stats.period.attendanceRate < 80) {
      insights.push({
        type: 'warning',
        category: 'attendance',
        title: 'Attendance Concern',
        message: `Your attendance rate is ${stats.period.attendanceRate}%. Consider improving your consistency.`
      });
    }
    
    // Work hours insights
    // Clamp to a realistic daily range and format nicely for messages
    const clampedAvgWorkHours = Math.min(Math.max(stats.work.averageWorkHours, 0), 24);
    const displayAvgWorkHours = Math.round(clampedAvgWorkHours * 10) / 10; // 1 decimal place

    if (clampedAvgWorkHours >= 7 && clampedAvgWorkHours <= 10) {
      insights.push({
        type: 'positive',
        category: 'work_hours',
        title: 'Consistent Work Hours',
        message: `You're averaging about ${displayAvgWorkHours} hours per day. Great consistency!`
      });
    } else if (clampedAvgWorkHours < 6) {
      insights.push({
        type: 'warning',
        category: 'work_hours',
        title: 'Low Work Hours',
        message: `You're averaging only about ${displayAvgWorkHours} hours per day. Consider increasing your work time.`
      });
    }
    
    // Break insights
    if (stats.breaks.averageBreakTime > 60) {
      insights.push({
        type: 'warning',
        category: 'breaks',
        title: 'Long Breaks',
        message: `Your average break time is ${Math.round(stats.breaks.averageBreakTime)} minutes. Consider shorter, more frequent breaks.`
      });
    } else if (stats.breaks.averageBreakTime < 15) {
      insights.push({
        type: 'info',
        category: 'breaks',
        title: 'Short Breaks',
        message: `Your average break time is ${Math.round(stats.breaks.averageBreakTime)} minutes. Make sure you're taking enough time to rest.`
      });
    }
    
    // Productivity insights
    if (stats.productivity.level === 'Excellent') {
      insights.push({
        type: 'positive',
        category: 'productivity',
        title: 'Outstanding Productivity',
        message: `Your productivity score is ${stats.productivity.score}. You're performing exceptionally well!`
      });
    } else if (stats.productivity.level === 'Needs Improvement') {
      insights.push({
        type: 'warning',
        category: 'productivity',
        title: 'Productivity Improvement Needed',
        message: `Your productivity score is ${stats.productivity.score}. Focus on attendance and work consistency.`
      });
    }
    
    return insights;
  }

  generateChartData(attendanceData, breakData, startDate, endDate) {
    // Daily work hours chart
    const dailyWorkHours = this.generateDailyWorkHoursData(attendanceData, startDate, endDate);
    
    // Break distribution chart
    const breakDistribution = this.generateBreakDistributionData(breakData);
    
    // Weekly attendance chart
    const weeklyAttendance = this.generateWeeklyAttendanceData(attendanceData, startDate, endDate);
    
    // Check-in/out times chart
    const checkInOutTimes = this.generateCheckInOutTimesData(attendanceData);
    
    return {
      dailyWorkHours,
      breakDistribution,
      weeklyAttendance,
      checkInOutTimes
    };
  }

  generateDailyWorkHoursData(attendanceData, startDate, endDate) {
    const data = [];
    const current = new Date(startDate);
    
    while (current <= endDate) {
      const dateStr = current.toISOString().split('T')[0];
      const dayRecord = attendanceData.find(record => record.date === dateStr);
      const rawHours = dayRecord ? (dayRecord.totalHours || 0) : 0;
      // Clamp to a realistic daily range and round to 2 decimals for display
      const clampedHours = Math.min(Math.max(rawHours, 0), 24);
      const displayHours = Math.round(clampedHours * 100) / 100;
      
      data.push({
        date: dateStr,
        hours: displayHours,
        label: current.toLocaleDateString('en-US', { weekday: 'short' })
      });
      
      current.setDate(current.getDate() + 1);
    }
    
    return data;
  }

  generateBreakDistributionData(breakData) {
    const distribution = {};
    
    breakData.forEach(breakItem => {
      const type = breakItem.type;
      if (!distribution[type]) {
        distribution[type] = { count: 0, totalTime: 0 };
      }
      distribution[type].count++;
      distribution[type].totalTime += breakItem.duration || 0;
    });
    
    return Object.entries(distribution).map(([type, data]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count: data.count,
      totalTime: data.totalTime,
      averageTime: data.count > 0 ? Math.round(data.totalTime / data.count) : 0
    }));
  }

  generateWeeklyAttendanceData(attendanceData, startDate, endDate) {
    const weeks = [];
    const current = new Date(startDate);
    
    while (current <= endDate) {
      const weekStart = new Date(current);
      const weekEnd = new Date(current);
      weekEnd.setDate(weekEnd.getDate() + 6);
      
      const weekData = attendanceData.filter(record => {
        const recordDate = new Date(record.date);
        return recordDate >= weekStart && recordDate <= weekEnd;
      });
      
      weeks.push({
        week: `Week ${weeks.length + 1}`,
        daysWorked: weekData.length,
        totalHours: weekData.reduce((sum, record) => sum + (record.totalHours || 0), 0)
      });
      
      current.setDate(current.getDate() + 7);
    }
    
    return weeks;
  }

  generateCheckInOutTimesData(attendanceData) {
    const checkInTimes = [];
    const checkOutTimes = [];
    
    attendanceData.forEach(record => {
      const checkInTime = new Date(record.checkIn.timestamp);
      checkInTimes.push({
        date: record.date,
        time: checkInTime.getHours() + (checkInTime.getMinutes() / 60)
      });
      
      if (record.checkOut) {
        const checkOutTime = new Date(record.checkOut.timestamp);
        checkOutTimes.push({
          date: record.date,
          time: checkOutTime.getHours() + (checkOutTime.getMinutes() / 60)
        });
      }
    });
    
    return { checkInTimes, checkOutTimes };
  }

  async saveReport(report) {
    try {
      const reports = await this.getSavedReports();
      reports.push(report);
      await AsyncStorage.setItem(this.REPORTS_KEY, JSON.stringify(reports));
    } catch (error) {
      console.error('Error saving report:', error);
    }
  }

  async getSavedReports() {
    try {
      const reports = await AsyncStorage.getItem(this.REPORTS_KEY);
      return reports ? JSON.parse(reports) : [];
    } catch (error) {
      console.error('Error getting saved reports:', error);
      return [];
    }
  }

  async getLatestReport(period = 'week') {
    try {
      const reports = await this.getSavedReports();
      const latestReport = reports
        .filter(report => report.period === period)
        .sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt))[0];
      
      return latestReport || await this.generateReport(period);
    } catch (error) {
      console.error('Error getting latest report:', error);
      return null;
    }
  }

  // Generate report for a specific teammate
  async generateTeammateReport(teammateId, period = 'week', startDate = null, endDate = null) {
    try {
      const now = new Date();
      let start, end;

      if (startDate && endDate) {
        start = new Date(startDate);
        end = new Date(endDate);
      } else {
        switch (period) {
          case 'custom':
            // Custom period should have startDate and endDate provided
            throw new Error('Custom period requires startDate and endDate');
          case 'week': {
            // Align to calendar week (Mon-Sun)
            const today = new Date(now);
            const day = today.getDay();
            const diffToMonday = day === 0 ? -6 : 1 - day; // Sunday -> -6, Mon -> 0, etc.
            start = new Date(today);
            start.setHours(0, 0, 0, 0);
            start.setDate(start.getDate() + diffToMonday);

            end = new Date(start);
            end.setDate(start.getDate() + 6);
            end.setHours(23, 59, 59, 999);
            break;
          }
          case 'month':
            start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          case 'quarter':
            start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          case 'year':
            start = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
            end = now;
            break;
          default:
            start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            end = now;
        }
      }

      // Get attendance data for specific teammate
      const attendanceData = await this.getTeammateAttendanceDataForPeriod(teammateId, start, end);

      // Get approved leave days for this teammate within the period
      const leaveInfo = await this.getTeammateLeaveDaysForPeriod(teammateId, start, end);
      
      // Get break data for specific teammate
      const breakData = await this.getTeammateBreakDataForPeriod(teammateId, start, end);
      
      // Calculate statistics (including leave days)
      const stats = this.calculateStatistics(attendanceData, breakData, start, end, leaveInfo.leaveDaysCount);
      
      // Generate insights
      const insights = this.generateTeammateInsights(stats, attendanceData, breakData);
      
      // Create report
      const report = {
        id: Date.now().toString(),
        teammateId,
        period,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        generatedAt: now.toISOString(),
        stats,
        insights,
        attendanceData,
        breakData,
        charts: this.generateChartData(attendanceData, breakData, start, end)
      };

      // Save report
      await this.saveReport(report);
      
      return report;
    } catch (error) {
      console.error('Error generating teammate report:', error);
      throw new Error('Failed to generate teammate report');
    }
  }

  async getTeammateAttendanceDataForPeriod(teammateId, startDate, endDate) {
    try {
      const allRecords = attendanceService.getAttendanceRecords();
      
      return allRecords.filter(record => {
        const recordDate = new Date(record.date);
        return record.userId === teammateId && recordDate >= startDate && recordDate <= endDate;
      });
    } catch (error) {
      console.error('Error getting teammate attendance data:', error);
      return [];
    }
  }

  async getTeammateBreakDataForPeriod(teammateId, startDate, endDate) {
    try {
      const allBreaks = await breakService.getAllBreaks();
      
      return allBreaks.filter(breakItem => {
        const breakDate = new Date(breakItem.startTime);
        return breakItem.userId === teammateId && breakDate >= startDate && breakDate <= endDate;
      });
    } catch (error) {
      console.error('Error getting teammate break data:', error);
      return [];
    }
  }

  // Get number of approved leave days for specific teammate within a period
  async getTeammateLeaveDaysForPeriod(teammateId, startDate, endDate) {
    try {
      const approvedLeaves = await leaveService.getApprovedLeavesForPeriod(startDate, endDate);
      const teammateLeaves = approvedLeaves.filter(r => r.userId === teammateId);

      const days = new Set();
      teammateLeaves.forEach(r => {
        const rangeStart = new Date(r.startDate);
        const rangeEnd = new Date(r.endDate || r.startDate);
        const start = new Date(startDate);
        const end = new Date(endDate);

        const current = new Date(Math.max(rangeStart, start));
        const last = new Date(Math.min(rangeEnd, end));

        while (current <= last) {
          days.add(current.toISOString().split('T')[0]);
          current.setDate(current.getDate() + 1);
        }
      });

      return { leaveDaysCount: days.size };
    } catch (error) {
      console.error('Error getting teammate leave days for period:', error);
      return { leaveDaysCount: 0 };
    }
  }

  generateTeammateInsights(stats, attendanceData, breakData) {
    const insights = [];
    
    // Attendance insights
    if (stats.period.attendanceRate >= 95) {
      insights.push({
        type: 'positive',
        category: 'attendance',
        title: 'Excellent Attendance',
        message: `This teammate has a ${stats.period.attendanceRate}% attendance rate. Outstanding consistency!`
      });
    } else if (stats.period.attendanceRate < 80) {
      insights.push({
        type: 'warning',
        category: 'attendance',
        title: 'Attendance Concern',
        message: `This teammate's attendance rate is ${stats.period.attendanceRate}%. May need attention.`
      });
    }
    
    // Work hours insights
    const clampedAvgWorkHours = Math.min(Math.max(stats.work.averageWorkHours, 0), 24);
    const displayAvgWorkHours = Math.round(clampedAvgWorkHours * 10) / 10;

    if (clampedAvgWorkHours >= 7 && clampedAvgWorkHours <= 10) {
      insights.push({
        type: 'positive',
        category: 'work_hours',
        title: 'Consistent Work Hours',
        message: `Averaging about ${displayAvgWorkHours} hours per day. Great consistency!`
      });
    } else if (clampedAvgWorkHours < 6) {
      insights.push({
        type: 'warning',
        category: 'work_hours',
        title: 'Low Work Hours',
        message: `Averaging only about ${displayAvgWorkHours} hours per day. Consider reviewing workload.`
      });
    }
    
    // Break insights
    if (stats.breaks.averageBreakTime > 60) {
      insights.push({
        type: 'warning',
        category: 'breaks',
        title: 'Long Breaks',
        message: `Average break time is ${Math.round(stats.breaks.averageBreakTime)} minutes. May need optimization.`
      });
    } else if (stats.breaks.averageBreakTime < 15) {
      insights.push({
        type: 'info',
        category: 'breaks',
        title: 'Short Breaks',
        message: `Average break time is ${Math.round(stats.breaks.averageBreakTime)} minutes. Ensure adequate rest.`
      });
    }
    
    // Productivity insights
    if (stats.productivity.level === 'Excellent') {
      insights.push({
        type: 'positive',
        category: 'productivity',
        title: 'Outstanding Productivity',
        message: `Productivity score is ${stats.productivity.score}. Exceptional performance!`
      });
    } else if (stats.productivity.level === 'Needs Improvement') {
      insights.push({
        type: 'warning',
        category: 'productivity',
        title: 'Productivity Improvement Needed',
        message: `Productivity score is ${stats.productivity.score}. Focus on consistency.`
      });
    }
    
    return insights;
  }

  async clearAllReports() {
    try {
      await AsyncStorage.removeItem(this.REPORTS_KEY);
    } catch (error) {
      console.error('Error clearing reports:', error);
      throw new Error('Failed to clear reports');
    }
  }

  // Generate comparative report (period-over-period)
  async generateComparativeReport(currentPeriod = 'month', comparisonPeriod = 'previous', startDate = null, endDate = null) {
    try {
      const now = new Date();
      let currentStart, currentEnd, previousStart, previousEnd;

      if (startDate && endDate) {
        currentStart = new Date(startDate);
        currentEnd = new Date(endDate);
        
        const duration = currentEnd - currentStart;
        previousStart = new Date(currentStart.getTime() - duration);
        previousEnd = new Date(currentEnd.getTime() - duration);
      } else {
        switch (currentPeriod) {
          case 'week':
            // Current week
            const today = new Date(now);
            const day = today.getDay();
            const diffToMonday = day === 0 ? -6 : 1 - day;
            currentStart = new Date(today);
            currentStart.setHours(0, 0, 0, 0);
            currentStart.setDate(currentStart.getDate() + diffToMonday);
            currentEnd = new Date(currentStart);
            currentEnd.setDate(currentStart.getDate() + 6);
            currentEnd.setHours(23, 59, 59, 999);
            
            // Previous week
            previousStart = new Date(currentStart);
            previousStart.setDate(previousStart.getDate() - 7);
            previousEnd = new Date(currentEnd);
            previousEnd.setDate(previousEnd.getDate() - 7);
            break;
            
          case 'month':
            // Current month
            currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
            currentEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            currentEnd.setHours(23, 59, 59, 999);
            
            // Previous month
            previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            previousEnd = new Date(now.getFullYear(), now.getMonth(), 0);
            previousEnd.setHours(23, 59, 59, 999);
            break;
            
          case 'quarter':
            // Current quarter
            const quarter = Math.floor(now.getMonth() / 3);
            currentStart = new Date(now.getFullYear(), quarter * 3, 1);
            currentEnd = new Date(now.getFullYear(), quarter * 3 + 3, 0);
            currentEnd.setHours(23, 59, 59, 999);
            
            // Previous quarter
            previousStart = new Date(now.getFullYear(), quarter * 3 - 3, 1);
            previousEnd = new Date(now.getFullYear(), quarter * 3, 0);
            previousEnd.setHours(23, 59, 59, 999);
            break;
            
          case 'year':
            // Current year
            currentStart = new Date(now.getFullYear(), 0, 1);
            currentEnd = new Date(now.getFullYear(), 11, 31);
            currentEnd.setHours(23, 59, 59, 999);
            
            // Previous year
            previousStart = new Date(now.getFullYear() - 1, 0, 1);
            previousEnd = new Date(now.getFullYear() - 1, 11, 31);
            previousEnd.setHours(23, 59, 59, 999);
            break;
            
          default:
            throw new Error('Invalid period for comparison');
        }
      }

      // Generate reports for both periods
      const currentReport = await this.generateReport(currentPeriod, currentStart, currentEnd);
      const previousReport = await this.generateReport(currentPeriod, previousStart, previousEnd);

      // Calculate comparisons
      const comparisons = this.calculateComparisons(currentReport.stats, previousReport.stats);

      return {
        id: Date.now().toString(),
        type: 'comparative',
        currentPeriod,
        comparisonPeriod,
        currentReport,
        previousReport,
        comparisons,
        generatedAt: now.toISOString()
      };
    } catch (error) {
      console.error('Error generating comparative report:', error);
      throw new Error('Failed to generate comparative report');
    }
  }

  calculateComparisons(currentStats, previousStats) {
    const calculateChange = (current, previous) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return ((current - previous) / previous) * 100;
    };

    const calculateAbsoluteChange = (current, previous) => {
      return current - previous;
    };

    return {
      attendance: {
        current: currentStats.period.attendanceRate,
        previous: previousStats.period.attendanceRate,
        change: calculateChange(currentStats.period.attendanceRate, previousStats.period.attendanceRate),
        absoluteChange: calculateAbsoluteChange(currentStats.period.attendanceRate, previousStats.period.attendanceRate)
      },
      workHours: {
        current: currentStats.work.totalWorkHours,
        previous: previousStats.work.totalWorkHours,
        change: calculateChange(currentStats.work.totalWorkHours, previousStats.work.totalWorkHours),
        absoluteChange: calculateAbsoluteChange(currentStats.work.totalWorkHours, previousStats.work.totalWorkHours)
      },
      averageWorkHours: {
        current: currentStats.work.averageWorkHours,
        previous: previousStats.work.averageWorkHours,
        change: calculateChange(currentStats.work.averageWorkHours, previousStats.work.averageWorkHours),
        absoluteChange: calculateAbsoluteChange(currentStats.work.averageWorkHours, previousStats.work.averageWorkHours)
      },
      daysWorked: {
        current: currentStats.period.daysWorked,
        previous: previousStats.period.daysWorked,
        change: calculateChange(currentStats.period.daysWorked, previousStats.period.daysWorked),
        absoluteChange: calculateAbsoluteChange(currentStats.period.daysWorked, previousStats.period.daysWorked)
      },
      productivity: {
        current: currentStats.productivity.score,
        previous: previousStats.productivity.score,
        change: calculateChange(currentStats.productivity.score, previousStats.productivity.score),
        absoluteChange: calculateAbsoluteChange(currentStats.productivity.score, previousStats.productivity.score)
      },
      breaks: {
        current: currentStats.breaks.totalBreaks,
        previous: previousStats.breaks.totalBreaks,
        change: calculateChange(currentStats.breaks.totalBreaks, previousStats.breaks.totalBreaks),
        absoluteChange: calculateAbsoluteChange(currentStats.breaks.totalBreaks, previousStats.breaks.totalBreaks)
      },
      breakTime: {
        current: currentStats.breaks.totalBreakTime,
        previous: previousStats.breaks.totalBreakTime,
        change: calculateChange(currentStats.breaks.totalBreakTime, previousStats.breaks.totalBreakTime),
        absoluteChange: calculateAbsoluteChange(currentStats.breaks.totalBreakTime, previousStats.breaks.totalBreakTime)
      }
    };
  }

  // Generate team overview report
  async generateTeamOverviewReport(startDate = null, endDate = null, departmentId = null) {
    try {
      const now = new Date();
      let start, end;

      if (startDate && endDate) {
        start = new Date(startDate);
        end = new Date(endDate);
      } else {
        // Default to current month
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        end.setHours(23, 59, 59, 999);
      }

      // Get all team members (mock data for demo)
      const teamMembers = await this.getTeamMembers(departmentId);
      
      // Generate reports for each team member
      const teamReports = [];
      let teamStats = {
        totalMembers: teamMembers.length,
        totalWorkHours: 0,
        totalDaysWorked: 0,
        averageAttendance: 0,
        averageProductivity: 0,
        departments: {},
        topPerformers: [],
        attendanceTrends: []
      };

      for (const member of teamMembers) {
        try {
          const memberReport = await this.generateTeammateReport(member.id, 'custom', start, end);
          teamReports.push({
            ...memberReport,
            member: member
          });

          // Aggregate team statistics
          teamStats.totalWorkHours += memberReport.stats.work.totalWorkHours;
          teamStats.totalDaysWorked += memberReport.stats.period.daysWorked;
          teamStats.averageAttendance += memberReport.stats.period.attendanceRate;
          teamStats.averageProductivity += memberReport.stats.productivity.score;

          // Department breakdown
          const dept = member.department || 'Unassigned';
          if (!teamStats.departments[dept]) {
            teamStats.departments[dept] = {
              members: 0,
              totalHours: 0,
              averageAttendance: 0,
              averageProductivity: 0
            };
          }
          teamStats.departments[dept].members++;
          teamStats.departments[dept].totalHours += memberReport.stats.work.totalWorkHours;
          teamStats.departments[dept].averageAttendance += memberReport.stats.period.attendanceRate;
          teamStats.departments[dept].averageProductivity += memberReport.stats.productivity.score;
        } catch (error) {
          console.error(`Error generating report for team member ${member.id}:`, error);
        }
      }

      // Calculate averages
      if (teamReports.length > 0) {
        teamStats.averageAttendance = teamStats.averageAttendance / teamReports.length;
        teamStats.averageProductivity = teamStats.averageProductivity / teamReports.length;

        // Calculate department averages
        Object.keys(teamStats.departments).forEach(dept => {
          const deptData = teamStats.departments[dept];
          deptData.averageAttendance = deptData.averageAttendance / deptData.members;
          deptData.averageProductivity = deptData.averageProductivity / deptData.members;
        });

        // Identify top performers
        teamStats.topPerformers = teamReports
          .sort((a, b) => b.stats.productivity.score - a.stats.productivity.score)
          .slice(0, 5)
          .map(report => ({
            name: report.member.name,
            department: report.member.department,
            productivity: report.stats.productivity.score,
            attendance: report.stats.period.attendanceRate,
            workHours: report.stats.work.totalWorkHours
          }));
      }

      return {
        id: Date.now().toString(),
        type: 'team-overview',
        period: 'custom',
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        generatedAt: now.toISOString(),
        teamStats,
        teamReports,
        charts: this.generateTeamCharts(teamReports, teamStats)
      };
    } catch (error) {
      console.error('Error generating team overview report:', error);
      throw new Error('Failed to generate team overview report');
    }
  }

  // Get team members (mock implementation)
  async getTeamMembers(departmentId = null) {
    // Mock team members data - in real app, this would come from user service
    const allMembers = [
      { id: 'user1', name: 'John Smith', email: 'john@company.com', department: 'Engineering', role: 'Senior Developer' },
      { id: 'user2', name: 'Sarah Johnson', email: 'sarah@company.com', department: 'Engineering', role: 'Developer' },
      { id: 'user3', name: 'Mike Wilson', email: 'mike@company.com', department: 'Marketing', role: 'Marketing Manager' },
      { id: 'user4', name: 'Emily Davis', email: 'emily@company.com', department: 'Marketing', role: 'Content Specialist' },
      { id: 'user5', name: 'David Brown', email: 'david@company.com', department: 'Sales', role: 'Sales Representative' },
      { id: 'user6', name: 'Lisa Anderson', email: 'lisa@company.com', department: 'Sales', role: 'Sales Manager' },
      { id: 'user7', name: 'James Taylor', email: 'james@company.com', department: 'HR', role: 'HR Specialist' },
      { id: 'user8', name: 'Jennifer Martinez', email: 'jennifer@company.com', department: 'HR', role: 'HR Manager' },
    ];

    if (departmentId) {
      return allMembers.filter(member => member.department === departmentId);
    }

    return allMembers;
  }

  // Generate team-specific charts
  generateTeamCharts(teamReports, teamStats) {
    // Department performance chart
    const departmentPerformance = Object.entries(teamStats.departments).map(([dept, data]) => ({
      department: dept,
      averageProductivity: Math.round(data.averageProductivity * 100) / 100,
      averageAttendance: Math.round(data.averageAttendance * 100) / 100,
      totalHours: Math.round(data.totalHours * 100) / 100,
      memberCount: data.members
    }));

    // Team productivity distribution
    const productivityRanges = {
      'Excellent (90-100)': 0,
      'Good (80-89)': 0,
      'Average (70-79)': 0,
      'Below Average (60-69)': 0,
      'Poor (<60)': 0
    };

    teamReports.forEach(report => {
      const score = report.stats.productivity.score;
      if (score >= 90) productivityRanges['Excellent (90-100)']++;
      else if (score >= 80) productivityRanges['Good (80-89)']++;
      else if (score >= 70) productivityRanges['Average (70-79)']++;
      else if (score >= 60) productivityRanges['Below Average (60-69)']++;
      else productivityRanges['Poor (<60)']++;
    });

    const productivityDistribution = Object.entries(productivityRanges).map(([range, count]) => ({
      range,
      count,
      percentage: teamReports.length > 0 ? Math.round((count / teamReports.length) * 100) : 0
    }));

    // Attendance by department
    const attendanceByDepartment = Object.entries(teamStats.departments).map(([dept, data]) => ({
      department: dept,
      attendance: Math.round(data.averageAttendance * 100) / 100,
      memberCount: data.members
    }));

    return {
      departmentPerformance,
      productivityDistribution,
      attendanceByDepartment
    };
  }
}

export default new ReportsService();
