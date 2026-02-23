import attendanceService from './attendanceService';

class WorkingHoursService {
  constructor() {
    this.standardWorkingHours = 8; // Standard 8-hour workday
    this.standardWorkingDays = 5; // Monday to Friday
    this.overtimeThreshold = 8; // Hours after which overtime starts
  }

  // Calculate hours between two timestamps
  calculateHoursBetween(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    
    const diffMs = endTime - startTime;
    const diffHours = diffMs / (1000 * 60 * 60);
    return Math.round(diffHours * 100) / 100; // Round to 2 decimal places
  }

  // Calculate minutes between two timestamps
  calculateMinutesBetween(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    
    const diffMs = endTime - startTime;
    const diffMinutes = diffMs / (1000 * 60);
    return Math.round(diffMinutes);
  }

  // Format hours to HH:MM format
  formatHoursToHHMM(hours) {
    const wholeHours = Math.floor(hours);
    const minutes = Math.round((hours - wholeHours) * 60);
    return `${wholeHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }

  // Parse HH:MM format to decimal hours
  parseHHMMToHours(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours + (minutes / 60);
  }

  // Calculate daily working hours for a single attendance record
  calculateDailyHours(attendanceRecord) {
    if (!attendanceRecord || !attendanceRecord.checkIn) {
      return {
        totalHours: 0,
        regularHours: 0,
        overtimeHours: 0,
        status: 'incomplete'
      };
    }

    if (!attendanceRecord.checkOut) {
      // Still checked in - calculate current hours
      const currentHours = this.calculateHoursBetween(
        attendanceRecord.checkIn.timestamp,
        Date.now()
      );
      
      return {
        totalHours: currentHours,
        regularHours: Math.min(currentHours, this.overtimeThreshold),
        overtimeHours: Math.max(0, currentHours - this.overtimeThreshold),
        status: 'in_progress'
      };
    }

    const totalHours = this.calculateHoursBetween(
      attendanceRecord.checkIn.timestamp,
      attendanceRecord.checkOut.timestamp
    );

    return {
      totalHours: totalHours,
      regularHours: Math.min(totalHours, this.overtimeThreshold),
      overtimeHours: Math.max(0, totalHours - this.overtimeThreshold),
      status: 'complete'
    };
  }

  // Calculate weekly working hours
  calculateWeeklyHours(startDate = null, endDate = null) {
    const weeklyData = attendanceService.getWeeklyAttendance();
    const records = startDate && endDate 
      ? attendanceService.getAttendanceRecords(startDate, endDate)
      : weeklyData.records;

    let totalHours = 0;
    let regularHours = 0;
    let overtimeHours = 0;
    let daysWorked = 0;
    let completeDays = 0;

    const dailyBreakdown = [];

    records.forEach(record => {
      const dailyCalc = this.calculateDailyHours(record);
      
      totalHours += dailyCalc.totalHours;
      regularHours += dailyCalc.regularHours;
      overtimeHours += dailyCalc.overtimeHours;
      daysWorked++;
      
      if (dailyCalc.status === 'complete') {
        completeDays++;
      }

      dailyBreakdown.push({
        date: record.date,
        ...dailyCalc,
        checkIn: record.checkIn ? new Date(record.checkIn.timestamp).toLocaleTimeString() : null,
        checkOut: record.checkOut ? new Date(record.checkOut.timestamp).toLocaleTimeString() : null
      });
    });

    // Calculate average hours per day
    const averageHoursPerDay = daysWorked > 0 ? totalHours / daysWorked : 0;

    // Calculate expected hours (standard working days in the period)
    const expectedHours = this.getExpectedWeeklyHours(startDate, endDate);

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      regularHours: Math.round(regularHours * 100) / 100,
      overtimeHours: Math.round(overtimeHours * 100) / 100,
      daysWorked,
      completeDays,
      averageHoursPerDay: Math.round(averageHoursPerDay * 100) / 100,
      expectedHours,
      hoursDeficit: Math.max(0, expectedHours - totalHours),
      hoursExcess: Math.max(0, totalHours - expectedHours),
      dailyBreakdown,
      startDate: weeklyData.startDate,
      endDate: weeklyData.endDate
    };
  }

  // Calculate monthly working hours
  calculateMonthlyHours(year = null, month = null) {
    const monthlyData = attendanceService.getMonthlyAttendance(year, month);
    const records = monthlyData.records;

    let totalHours = 0;
    let regularHours = 0;
    let overtimeHours = 0;
    let daysWorked = 0;
    let completeDays = 0;

    const weeklyBreakdown = {};
    const dailyBreakdown = [];

    records.forEach(record => {
      const dailyCalc = this.calculateDailyHours(record);
      
      totalHours += dailyCalc.totalHours;
      regularHours += dailyCalc.regularHours;
      overtimeHours += dailyCalc.overtimeHours;
      daysWorked++;
      
      if (dailyCalc.status === 'complete') {
        completeDays++;
      }

      // Group by week
      const recordDate = new Date(record.date);
      const weekStart = this.getWeekStart(recordDate);
      const weekKey = weekStart.toISOString().split('T')[0];
      
      if (!weeklyBreakdown[weekKey]) {
        weeklyBreakdown[weekKey] = {
          weekStart: weekKey,
          totalHours: 0,
          daysWorked: 0,
          records: []
        };
      }
      
      weeklyBreakdown[weekKey].totalHours += dailyCalc.totalHours;
      weeklyBreakdown[weekKey].daysWorked++;
      weeklyBreakdown[weekKey].records.push(record);

      dailyBreakdown.push({
        date: record.date,
        ...dailyCalc,
        checkIn: record.checkIn ? new Date(record.checkIn.timestamp).toLocaleTimeString() : null,
        checkOut: record.checkOut ? new Date(record.checkOut.timestamp).toLocaleTimeString() : null
      });
    });

    // Calculate averages
    const averageHoursPerDay = daysWorked > 0 ? totalHours / daysWorked : 0;
    const averageHoursPerWeek = Object.keys(weeklyBreakdown).length > 0 
      ? totalHours / Object.keys(weeklyBreakdown).length 
      : 0;

    // Calculate expected hours for the month
    const expectedHours = this.getExpectedMonthlyHours(year, month);

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      regularHours: Math.round(regularHours * 100) / 100,
      overtimeHours: Math.round(overtimeHours * 100) / 100,
      daysWorked,
      completeDays,
      averageHoursPerDay: Math.round(averageHoursPerDay * 100) / 100,
      averageHoursPerWeek: Math.round(averageHoursPerWeek * 100) / 100,
      expectedHours,
      hoursDeficit: Math.max(0, expectedHours - totalHours),
      hoursExcess: Math.max(0, totalHours - expectedHours),
      weeklyBreakdown: Object.values(weeklyBreakdown),
      dailyBreakdown,
      month: monthlyData.month,
      year: monthlyData.year,
      startDate: monthlyData.startDate,
      endDate: monthlyData.endDate
    };
  }

  // Get expected weekly working hours (excluding weekends)
  getExpectedWeeklyHours(startDate = null, endDate = null) {
    const start = startDate ? new Date(startDate) : this.getWeekStart(new Date());
    const end = endDate ? new Date(endDate) : this.getWeekEnd(new Date());
    
    let workingDays = 0;
    const current = new Date(start);
    
    while (current <= end) {
      const dayOfWeek = current.getDay();
      if (dayOfWeek >= 1 && dayOfWeek <= 5) { // Monday to Friday
        workingDays++;
      }
      current.setDate(current.getDate() + 1);
    }
    
    return workingDays * this.standardWorkingHours;
  }

  // Get expected monthly working hours (excluding weekends)
  getExpectedMonthlyHours(year = null, month = null) {
    const now = new Date();
    const targetYear = year || now.getFullYear();
    const targetMonth = month !== null ? month : now.getMonth();
    
    const start = new Date(targetYear, targetMonth, 1);
    const end = new Date(targetYear, targetMonth + 1, 0);
    
    let workingDays = 0;
    const current = new Date(start);
    
    while (current <= end) {
      const dayOfWeek = current.getDay();
      if (dayOfWeek >= 1 && dayOfWeek <= 5) { // Monday to Friday
        workingDays++;
      }
      current.setDate(current.getDate() + 1);
    }
    
    return workingDays * this.standardWorkingHours;
  }

  // Get start of week (Monday)
  getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    return new Date(d.setDate(diff));
  }

  // Get end of week (Sunday)
  getWeekEnd(date) {
    const weekStart = this.getWeekStart(date);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    return weekEnd;
  }

  // Calculate time until next expected check-in/out
  getNextExpectedAction() {
    const currentSession = attendanceService.getCurrentSession();
    const now = new Date();
    const currentHour = now.getHours();
    
    if (!currentSession) {
      // Not checked in - suggest check-in time
      if (currentHour < 9) {
        const nextCheckIn = new Date(now);
        nextCheckIn.setHours(9, 0, 0, 0);
        return {
          action: 'check_in',
          suggestedTime: nextCheckIn,
          message: 'Suggested check-in time'
        };
      } else {
        return {
          action: 'check_in',
          suggestedTime: now,
          message: 'You can check in now'
        };
      }
    } else {
      // Checked in - calculate suggested check-out time
      const checkInTime = new Date(currentSession.timestamp);
      const suggestedCheckOut = new Date(checkInTime);
      suggestedCheckOut.setHours(checkInTime.getHours() + this.standardWorkingHours);
      
      return {
        action: 'check_out',
        suggestedTime: suggestedCheckOut,
        message: 'Suggested check-out time (after 8 hours)'
      };
    }
  }

  // Generate working hours report
  generateReport(period = 'month', startDate = null, endDate = null) {
    let data;
    
    switch (period) {
      case 'week':
        data = this.calculateWeeklyHours(startDate, endDate);
        break;
      case 'month':
        data = this.calculateMonthlyHours();
        break;
      default:
        data = this.calculateMonthlyHours();
    }

    return {
      period,
      generatedAt: new Date().toISOString(),
      summary: {
        totalHours: data.totalHours,
        regularHours: data.regularHours,
        overtimeHours: data.overtimeHours,
        daysWorked: data.daysWorked,
        averageHoursPerDay: data.averageHoursPerDay,
        expectedHours: data.expectedHours,
        hoursDeficit: data.hoursDeficit,
        hoursExcess: data.hoursExcess
      },
      breakdown: data.dailyBreakdown || data.weeklyBreakdown,
      nextAction: this.getNextExpectedAction()
    };
  }
}

export default new WorkingHoursService();
