import AsyncStorage from '@react-native-async-storage/async-storage';

class ReportTemplatesService {
  constructor() {
    this.TEMPLATES_KEY = 'report_templates';
    this.SCHEDULED_REPORTS_KEY = 'scheduled_reports';
  }

  // Get predefined templates
  getPredefinedTemplates() {
    return [
      {
        id: 'executive-summary',
        name: 'Executive Summary',
        description: 'High-level overview for management',
        sections: ['keyStats', 'productivity', 'trends', 'insights'],
        charts: ['trend', 'pie'],
        format: 'concise',
        icon: 'briefcase'
      },
      {
        id: 'detailed-analysis',
        name: 'Detailed Analysis',
        description: 'Comprehensive report with all metrics',
        sections: ['keyStats', 'attendance', 'productivity', 'breaks', 'trends', 'insights', 'charts'],
        charts: ['trend', 'pie', 'progress', 'radar'],
        format: 'detailed',
        icon: 'analytics'
      },
      {
        id: 'attendance-focus',
        name: 'Attendance Focus',
        description: 'Attendance and time tracking analysis',
        sections: ['keyStats', 'attendance', 'trends'],
        charts: ['trend', 'progress'],
        format: 'standard',
        icon: 'calendar-checkmark'
      },
      {
        id: 'productivity-report',
        name: 'Productivity Report',
        description: 'Productivity metrics and performance analysis',
        sections: ['keyStats', 'productivity', 'insights'],
        charts: ['radar', 'progress'],
        format: 'standard',
        icon: 'trending-up'
      },
      {
        id: 'team-performance',
        name: 'Team Performance',
        description: 'Team-wide performance overview',
        sections: ['teamStats', 'topPerformers', 'departmentBreakdown'],
        charts: ['progress', 'pie'],
        format: 'team',
        icon: 'people'
      },
      {
        id: 'compliance-report',
        name: 'Compliance Report',
        description: 'Compliance and regulatory metrics',
        sections: ['keyStats', 'attendance', 'breaks'],
        charts: ['progress'],
        format: 'compliance',
        icon: 'shield-checkmark'
      }
    ];
  }

  // Get all templates (predefined + custom)
  async getAllTemplates() {
    try {
      const customTemplates = await this.getCustomTemplates();
      const predefinedTemplates = this.getPredefinedTemplates();
      return [...predefinedTemplates, ...customTemplates];
    } catch (error) {
      console.error('Error getting all templates:', error);
      return this.getPredefinedTemplates();
    }
  }

  // Get custom templates
  async getCustomTemplates() {
    try {
      const templates = await AsyncStorage.getItem(this.TEMPLATES_KEY);
      return templates ? JSON.parse(templates) : [];
    } catch (error) {
      console.error('Error getting custom templates:', error);
      return [];
    }
  }

  // Save custom template
  async saveCustomTemplate(template) {
    try {
      const templates = await this.getCustomTemplates();
      const newTemplate = {
        ...template,
        id: `custom_${Date.now()}`,
        isCustom: true,
        createdAt: new Date().toISOString()
      };
      templates.push(newTemplate);
      await AsyncStorage.setItem(this.TEMPLATES_KEY, JSON.stringify(templates));
      return newTemplate;
    } catch (error) {
      console.error('Error saving custom template:', error);
      throw new Error('Failed to save template');
    }
  }

  // Update custom template
  async updateCustomTemplate(templateId, updates) {
    try {
      const templates = await this.getCustomTemplates();
      const index = templates.findIndex(t => t.id === templateId);
      if (index !== -1) {
        templates[index] = { ...templates[index], ...updates };
        await AsyncStorage.setItem(this.TEMPLATES_KEY, JSON.stringify(templates));
        return templates[index];
      }
      throw new Error('Template not found');
    } catch (error) {
      console.error('Error updating custom template:', error);
      throw new Error('Failed to update template');
    }
  }

  // Delete custom template
  async deleteCustomTemplate(templateId) {
    try {
      const templates = await this.getCustomTemplates();
      const filteredTemplates = templates.filter(t => t.id !== templateId);
      await AsyncStorage.setItem(this.TEMPLATES_KEY, JSON.stringify(filteredTemplates));
      return true;
    } catch (error) {
      console.error('Error deleting custom template:', error);
      throw new Error('Failed to delete template');
    }
  }

  // Generate report from template
  async generateReportFromTemplate(templateId, data, period = 'month') {
    try {
      const templates = await this.getAllTemplates();
      const template = templates.find(t => t.id === templateId);
      
      if (!template) {
        throw new Error('Template not found');
      }

      const report = {
        id: Date.now().toString(),
        templateId,
        templateName: template.name,
        generatedAt: new Date().toISOString(),
        period,
        data,
        sections: this.generateSections(template, data),
        charts: this.generateCharts(template, data),
        format: template.format
      };

      return report;
    } catch (error) {
      console.error('Error generating report from template:', error);
      throw new Error('Failed to generate report from template');
    }
  }

  // Generate sections based on template
  generateSections(template, data) {
    const sections = {};
    
    template.sections.forEach(section => {
      switch (section) {
        case 'keyStats':
          sections.keyStats = this.generateKeyStatsSection(data);
          break;
        case 'attendance':
          sections.attendance = this.generateAttendanceSection(data);
          break;
        case 'productivity':
          sections.productivity = this.generateProductivitySection(data);
          break;
        case 'breaks':
          sections.breaks = this.generateBreaksSection(data);
          break;
        case 'trends':
          sections.trends = this.generateTrendsSection(data);
          break;
        case 'insights':
          sections.insights = this.generateInsightsSection(data);
          break;
        case 'teamStats':
          sections.teamStats = this.generateTeamStatsSection(data);
          break;
        case 'topPerformers':
          sections.topPerformers = this.generateTopPerformersSection(data);
          break;
        case 'departmentBreakdown':
          sections.departmentBreakdown = this.generateDepartmentBreakdownSection(data);
          break;
        case 'charts':
          sections.charts = this.generateChartsSection(data);
          break;
      }
    });

    return sections;
  }

  // Section generators
  generateKeyStatsSection(data) {
    return {
      title: 'Key Statistics',
      metrics: [
        { label: 'Total Work Hours', value: data.totalWorkHours || 0, unit: 'h' },
        { label: 'Average Daily Hours', value: data.averageWorkHours || 0, unit: 'h' },
        { label: 'Attendance Rate', value: data.attendanceRate || 0, unit: '%' },
        { label: 'Productivity Score', value: data.productivityScore || 0, unit: '' }
      ]
    };
  }

  generateAttendanceSection(data) {
    return {
      title: 'Attendance Analysis',
      metrics: [
        { label: 'Days Worked', value: data.daysWorked || 0, unit: 'days' },
        { label: 'Leave Days', value: data.leaveDays || 0, unit: 'days' },
        { label: 'Average Check-in', value: data.averageCheckIn || '09:00', unit: '' },
        { label: 'Average Check-out', value: data.averageCheckOut || '17:00', unit: '' }
      ]
    };
  }

  generateProductivitySection(data) {
    return {
      title: 'Productivity Metrics',
      metrics: [
        { label: 'Productivity Score', value: data.productivityScore || 0, unit: '/100' },
        { label: 'Productivity Level', value: data.productivityLevel || 'Average', unit: '' },
        { label: 'Efficiency Rating', value: data.efficiencyRating || 'Good', unit: '' }
      ]
    };
  }

  generateBreaksSection(data) {
    return {
      title: 'Break Analysis',
      metrics: [
        { label: 'Total Breaks', value: data.totalBreaks || 0, unit: '' },
        { label: 'Average Break Duration', value: data.averageBreakTime || 0, unit: 'min' },
        { label: 'Total Break Time', value: data.totalBreakTime || 0, unit: 'min' }
      ]
    };
  }

  generateTrendsSection(data) {
    return {
      title: 'Trend Analysis',
      trends: [
        { label: 'Work Hours Trend', value: data.workHoursTrend || 'Stable', direction: 'neutral' },
        { label: 'Attendance Trend', value: data.attendanceTrend || 'Improving', direction: 'up' },
        { label: 'Productivity Trend', value: data.productivityTrend || 'Stable', direction: 'neutral' }
      ]
    };
  }

  generateInsightsSection(data) {
    return {
      title: 'Insights & Recommendations',
      insights: data.insights || [
        { type: 'positive', title: 'Consistent Performance', message: 'Maintaining steady work patterns' },
        { type: 'info', title: 'Optimization Opportunity', message: 'Consider adjusting break schedule' }
      ]
    };
  }

  generateTeamStatsSection(data) {
    return {
      title: 'Team Statistics',
      metrics: [
        { label: 'Total Members', value: data.totalMembers || 0, unit: '' },
        { label: 'Average Attendance', value: data.averageAttendance || 0, unit: '%' },
        { label: 'Total Team Hours', value: data.totalTeamHours || 0, unit: 'h' },
        { label: 'Average Productivity', value: data.averageProductivity || 0, unit: '' }
      ]
    };
  }

  generateTopPerformersSection(data) {
    return {
      title: 'Top Performers',
      performers: data.topPerformers || []
    };
  }

  generateDepartmentBreakdownSection(data) {
    return {
      title: 'Department Breakdown',
      departments: data.departments || []
    };
  }

  generateChartsSection(data) {
    return {
      title: 'Data Visualizations',
      charts: data.charts || []
    };
  }

  // Generate charts based on template
  generateCharts(template, data) {
    const charts = [];
    
    template.charts.forEach(chartType => {
      switch (chartType) {
        case 'trend':
          charts.push({
            type: 'trend',
            title: 'Performance Trends',
            data: data.trendData || []
          });
          break;
        case 'pie':
          charts.push({
            type: 'pie',
            title: 'Distribution Analysis',
            data: data.pieData || []
          });
          break;
        case 'progress':
          charts.push({
            type: 'progress',
            title: 'Progress Metrics',
            data: data.progressData || []
          });
          break;
        case 'radar':
          charts.push({
            type: 'radar',
            title: 'Performance Radar',
            data: data.radarData || []
          });
          break;
      }
    });

    return charts;
  }

  // Scheduled Reports Management
  async getScheduledReports() {
    try {
      const scheduled = await AsyncStorage.getItem(this.SCHEDULED_REPORTS_KEY);
      return scheduled ? JSON.parse(scheduled) : [];
    } catch (error) {
      console.error('Error getting scheduled reports:', error);
      return [];
    }
  }

  async saveScheduledReport(schedule) {
    try {
      const scheduled = await this.getScheduledReports();
      const newSchedule = {
        ...schedule,
        id: `schedule_${Date.now()}`,
        createdAt: new Date().toISOString(),
        active: true
      };
      scheduled.push(newSchedule);
      await AsyncStorage.setItem(this.SCHEDULED_REPORTS_KEY, JSON.stringify(scheduled));
      return newSchedule;
    } catch (error) {
      console.error('Error saving scheduled report:', error);
      throw new Error('Failed to save scheduled report');
    }
  }

  async updateScheduledReport(scheduleId, updates) {
    try {
      const scheduled = await this.getScheduledReports();
      const index = scheduled.findIndex(s => s.id === scheduleId);
      if (index !== -1) {
        scheduled[index] = { ...scheduled[index], ...updates };
        await AsyncStorage.setItem(this.SCHEDULED_REPORTS_KEY, JSON.stringify(scheduled));
        return scheduled[index];
      }
      throw new Error('Scheduled report not found');
    } catch (error) {
      console.error('Error updating scheduled report:', error);
      throw new Error('Failed to update scheduled report');
    }
  }

  async deleteScheduledReport(scheduleId) {
    try {
      const scheduled = await this.getScheduledReports();
      const filteredScheduled = scheduled.filter(s => s.id !== scheduleId);
      await AsyncStorage.setItem(this.SCHEDULED_REPORTS_KEY, JSON.stringify(filteredScheduled));
      return true;
    } catch (error) {
      console.error('Error deleting scheduled report:', error);
      throw new Error('Failed to delete scheduled report');
    }
  }

  // Get due scheduled reports
  async getDueScheduledReports() {
    try {
      const scheduled = await this.getScheduledReports();
      const now = new Date();
      
      return scheduled.filter(schedule => {
        if (!schedule.active) return false;
        
        const lastRun = schedule.lastRun ? new Date(schedule.lastRun) : new Date(0);
        const nextRun = this.calculateNextRun(schedule, lastRun);
        
        return nextRun <= now;
      });
    } catch (error) {
      console.error('Error getting due scheduled reports:', error);
      return [];
    }
  }

  // Calculate next run time for scheduled report
  calculateNextRun(schedule, lastRun) {
    const now = new Date();
    
    switch (schedule.frequency) {
      case 'daily':
        const nextDaily = new Date(lastRun);
        nextDaily.setDate(nextDaily.getDate() + 1);
        nextDaily.setHours(schedule.hour || 9, 0, 0, 0);
        return nextDaily;
        
      case 'weekly':
        const nextWeekly = new Date(lastRun);
        nextWeekly.setDate(nextWeekly.getDate() + 7);
        nextWeekly.setHours(schedule.hour || 9, 0, 0, 0);
        return nextWeekly;
        
      case 'monthly':
        const nextMonthly = new Date(lastRun);
        nextMonthly.setMonth(nextMonthly.getMonth() + 1);
        nextMonthly.setDate(schedule.day || 1);
        nextMonthly.setHours(schedule.hour || 9, 0, 0, 0);
        return nextMonthly;
        
      case 'quarterly':
        const nextQuarterly = new Date(lastRun);
        nextQuarterly.setMonth(nextQuarterly.getMonth() + 3);
        nextQuarterly.setDate(schedule.day || 1);
        nextQuarterly.setHours(schedule.hour || 9, 0, 0, 0);
        return nextQuarterly;
        
      default:
        return new Date(now.getTime() + 24 * 60 * 60 * 1000); // Default to tomorrow
    }
  }
}

export default new ReportTemplatesService();
