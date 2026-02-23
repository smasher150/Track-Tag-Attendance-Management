import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

class ExportService {
  constructor() {
    this.supportedFormats = ['pdf', 'excel', 'csv'];
  }

  async exportReport(report, format = 'pdf', type = 'personal') {
    try {
      switch (format.toLowerCase()) {
        case 'pdf':
          return await this.exportToPDF(report, type);
        case 'excel':
          return await this.exportToExcel(report, type);
        case 'csv':
          return await this.exportToCSV(report, type);
        default:
          throw new Error(`Unsupported export format: ${format}`);
      }
    } catch (error) {
      console.error('Error exporting report:', error);
      throw new Error(`Failed to export report: ${error.message}`);
    }
  }

  async exportToPDF(report, type) {
    try {
      // For React Native, we'll create a formatted HTML string that can be converted to PDF
      const htmlContent = this.generatePDFContent(report, type);
      
      // Create a temporary file
      const fileName = `${type}_report_${report.period}_${new Date().toISOString().split('T')[0]}.html`;
      const fileUri = FileSystem.documentDirectory + fileName;
      
      // Write HTML content
      await FileSystem.writeAsStringAsync(fileUri, htmlContent, {
        encoding: 'utf8',
      });
      
      // Share the file (user can print to PDF from browser)
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/html',
          dialogTitle: `Export ${type} Report as PDF`,
        });
      }
      
      return fileUri;
    } catch (error) {
      console.error('Error exporting to PDF:', error);
      throw error;
    }
  }

  async exportToExcel(report, type) {
    try {
      // Create CSV content (can be opened in Excel)
      const csvContent = this.generateCSVContent(report, type);
      
      const fileName = `${type}_report_${report.period}_${new Date().toISOString().split('T')[0]}.csv`;
      const fileUri = FileSystem.documentDirectory + fileName;
      
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: 'utf8',
      });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: `Export ${type} Report to Excel`,
        });
      }
      
      return fileUri;
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      throw error;
    }
  }

  async exportToCSV(report, type) {
    try {
      const csvContent = this.generateCSVContent(report, type);
      
      const fileName = `${type}_report_${report.period}_${new Date().toISOString().split('T')[0]}.csv`;
      const fileUri = FileSystem.documentDirectory + fileName;
      
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: 'utf8',
      });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: `Export ${type} Report as CSV`,
        });
      }
      
      return fileUri;
    } catch (error) {
      console.error('Error exporting to CSV:', error);
      throw error;
    }
  }

  generatePDFContent(report, type) {
    const title = type === 'teammate' ? 'Teammate Attendance Report' : 'Personal Attendance Report';
    const reportDate = new Date(report.generatedAt).toLocaleDateString();
    
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${title}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
        .header { text-align: center; border-bottom: 2px solid #667eea; padding-bottom: 20px; margin-bottom: 30px; }
        .title { color: #667eea; font-size: 28px; font-weight: bold; margin-bottom: 10px; }
        .subtitle { color: #666; font-size: 16px; }
        .section { margin-bottom: 30px; }
        .section-title { color: #333; font-size: 20px; font-weight: bold; border-bottom: 1px solid #ddd; padding-bottom: 10px; margin-bottom: 15px; }
        .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 20px; }
        .stat-item { background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center; }
        .stat-value { font-size: 24px; font-weight: bold; color: #667eea; }
        .stat-label { font-size: 14px; color: #666; margin-top: 5px; }
        .productivity-score { text-align: center; margin: 20px 0; }
        .score-value { font-size: 48px; font-weight: bold; color: #4CAF50; }
        .score-label { font-size: 18px; color: #666; }
        .insights { background: #f0f8ff; padding: 20px; border-radius: 8px; }
        .insight-item { margin-bottom: 15px; padding: 10px; background: white; border-radius: 5px; }
        .insight-title { font-weight: bold; margin-bottom: 5px; }
        .positive { border-left: 4px solid #4CAF50; }
        .warning { border-left: 4px solid #FF9800; }
        .info { border-left: 4px solid #2196F3; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
        th { background-color: #667eea; color: white; }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">${title}</div>
        <div class="subtitle">Report Period: ${new Date(report.startDate).toLocaleDateString()} - ${new Date(report.endDate).toLocaleDateString()}</div>
        <div class="subtitle">Generated on: ${reportDate}</div>
    </div>

    <div class="section">
        <div class="section-title">Key Statistics</div>
        <div class="stats-grid">
            <div class="stat-item">
                <div class="stat-value">${report.stats.period.daysWorked}</div>
                <div class="stat-label">Days Worked</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${report.stats.period.attendanceRate}%</div>
                <div class="stat-label">Attendance Rate</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${report.stats.work.totalWorkHours}h</div>
                <div class="stat-label">Total Hours</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${report.stats.work.averageWorkHours}h</div>
                <div class="stat-label">Avg Hours/Day</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${report.stats.period.leaveDays || 0}</div>
                <div class="stat-label">Leave Days</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${report.stats.breaks.totalBreaks}</div>
                <div class="stat-label">Total Breaks</div>
            </div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Productivity Score</div>
        <div class="productivity-score">
            <div class="score-value">${report.stats.productivity.score}</div>
            <div class="score-label">/ 100 - ${report.stats.productivity.level}</div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Daily Work Hours</div>
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Work Hours</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                ${report.charts.dailyWorkHours.map(day => `
                    <tr>
                        <td>${new Date(day.date).toLocaleDateString()}</td>
                        <td>${day.label}</td>
                        <td>${day.hours}h</td>
                        <td>${this.getHoursStatus(day.hours)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    ${report.insights.length > 0 ? `
    <div class="section">
        <div class="section-title">Insights & Recommendations</div>
        <div class="insights">
            ${report.insights.map(insight => `
                <div class="insight-item ${insight.type}">
                    <div class="insight-title">${insight.title}</div>
                    <div>${insight.message}</div>
                </div>
            `).join('')}
        </div>
    </div>
    ` : ''}

    <div class="footer">
        <p>Generated by MarkMe Attendance System</p>
        <p>This is an official attendance report. For any questions, please contact your administrator.</p>
    </div>
</body>
</html>
    `;
  }

  generateCSVContent(report, type) {
    const headers = [
      'Date',
      'Day',
      'Work Hours',
      'Check-in Time',
      'Check-out Time',
      'Break Count',
      'Total Break Time',
      'Status'
    ];

    const rows = report.charts.dailyWorkHours.map(day => {
      const attendanceRecord = report.attendanceData.find(record => record.date === day.date);
      const checkInTime = attendanceRecord ? 
        new Date(attendanceRecord.checkIn.timestamp).toLocaleTimeString() : 'N/A';
      const checkOutTime = attendanceRecord && attendanceRecord.checkOut ? 
        new Date(attendanceRecord.checkOut.timestamp).toLocaleTimeString() : 'N/A';
      
      return [
        new Date(day.date).toLocaleDateString(),
        day.label,
        day.hours,
        checkInTime,
        checkOutTime,
        '', // Break count - would need to be calculated from break data
        '', // Total break time - would need to be calculated from break data
        this.getHoursStatus(day.hours)
      ];
    });

    const csvContent = [
      `${type === 'teammate' ? 'Teammate' : 'Personal'} Attendance Report`,
      `Period: ${new Date(report.startDate).toLocaleDateString()} - ${new Date(report.endDate).toLocaleDateString()}`,
      `Generated: ${new Date(report.generatedAt).toLocaleDateString()}`,
      '',
      'Summary Statistics',
      `Days Worked,${report.stats.period.daysWorked}`,
      `Attendance Rate,${report.stats.period.attendanceRate}%`,
      `Total Work Hours,${report.stats.work.totalWorkHours}`,
      `Average Work Hours,${report.stats.work.averageWorkHours}`,
      `Leave Days,${report.stats.period.leaveDays || 0}`,
      `Productivity Score,${report.stats.productivity.score}`,
      '',
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    return csvContent;
  }

  getHoursStatus(hours) {
    if (hours >= 7 && hours <= 9) return 'Optimal';
    if (hours >= 6 && hours < 7) return 'Good';
    if (hours >= 4 && hours < 6) return 'Fair';
    return 'Insufficient';
  }

  getSupportedFormats() {
    return this.supportedFormats;
  }

  async exportMultipleReports(reports, format = 'csv') {
    try {
      if (format === 'csv') {
        const allCSVContent = reports.map((report, index) => {
          const csvContent = this.generateCSVContent(report, report.teammateId ? 'teammate' : 'personal');
          return `\n\n=== Report ${index + 1} ===\n${csvContent}`;
        }).join('');

        const fileName = `multiple_reports_${new Date().toISOString().split('T')[0]}.csv`;
        const fileUri = FileSystem.documentDirectory + fileName;
        
        await FileSystem.writeAsStringAsync(fileUri, allCSVContent, {
          encoding: 'utf8',
        });
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/csv',
            dialogTitle: 'Export Multiple Reports',
          });
        }
        
        return fileUri;
      } else {
        throw new Error('Multiple report export only supports CSV format');
      }
    } catch (error) {
      console.error('Error exporting multiple reports:', error);
      throw error;
    }
  }
}

export default new ExportService();
