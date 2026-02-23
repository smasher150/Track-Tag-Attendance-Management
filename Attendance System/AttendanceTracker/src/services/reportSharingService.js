import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';

class ReportSharingService {
  constructor() {
    this.SHARED_REPORTS_KEY = 'shared_reports';
    this.COLLABORATIONS_KEY = 'report_collaborations';
  }

  // Share report via various methods
  async shareReport(report, method = 'link', recipients = []) {
    try {
      switch (method) {
        case 'link':
          return await this.shareViaLink(report);
        case 'email':
          return await this.shareViaEmail(report, recipients);
        case 'export':
          return await this.shareViaExport(report);
        case 'collaborate':
          return await this.shareForCollaboration(report, recipients);
        default:
          throw new Error('Unsupported sharing method');
      }
    } catch (error) {
      console.error('Error sharing report:', error);
      throw new Error('Failed to share report');
    }
  }

  // Generate shareable link
  async shareViaLink(report) {
    try {
      const shareableLink = this.generateShareableLink(report);
      
      // Save to shared reports
      await this.saveSharedReport({
        reportId: report.id,
        reportName: report.templateName || 'Attendance Report',
        shareMethod: 'link',
        shareableLink,
        sharedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(shareableLink, {
          title: `Share Report: ${report.templateName || 'Attendance Report'}`,
          dialogTitle: 'Share Report Link',
          mimeType: 'text/plain',
        });
      }

      return { success: true, link: shareableLink };
    } catch (error) {
      console.error('Error sharing via link:', error);
      throw error;
    }
  }

  // Share via email
  async shareViaEmail(report, recipients) {
    try {
      const emailContent = this.generateEmailContent(report);
      const emailSubject = `Report: ${report.templateName || 'Attendance Report'}`;
      
      // Save to shared reports
      await this.saveSharedReport({
        reportId: report.id,
        reportName: report.templateName || 'Attendance Report',
        shareMethod: 'email',
        recipients,
        sharedAt: new Date().toISOString()
      });

      // Create email URL
      const emailUrl = `mailto:${recipients.join(',')}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailContent)}`;
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(emailUrl, {
          title: 'Share Report via Email',
        });
      }

      return { success: true, recipients };
    } catch (error) {
      console.error('Error sharing via email:', error);
      throw error;
    }
  }

  // Share via export
  async shareViaExport(report) {
    try {
      const exportData = this.generateExportData(report);
      const fileName = `${report.templateName || 'attendance_report'}_${new Date().toISOString().split('T')[0]}.json`;
      
      // Save to shared reports
      await this.saveSharedReport({
        reportId: report.id,
        reportName: report.templateName || 'Attendance Report',
        shareMethod: 'export',
        fileName,
        sharedAt: new Date().toISOString()
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportData, {
          title: `Export: ${report.templateName || 'Attendance Report'}`,
          mimeType: 'application/json',
          dialogTitle: 'Export Report',
        });
      }

      return { success: true, fileName };
    } catch (error) {
      console.error('Error sharing via export:', error);
      throw error;
    }
  }

  // Share for collaboration
  async shareForCollaboration(report, recipients) {
    try {
      const collaboration = {
        id: `collab_${Date.now()}`,
        reportId: report.id,
        reportName: report.templateName || 'Attendance Report',
        owner: 'current-user', // In real app, this would be actual user ID
        collaborators: recipients.map(email => ({
          email,
          role: 'viewer',
          permissions: ['view', 'comment'],
          joinedAt: new Date().toISOString()
        })),
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        status: 'active'
      };

      // Save collaboration
      await this.saveCollaboration(collaboration);

      // Notify collaborators (in real app, this would send actual notifications)
      const notificationData = {
        type: 'collaboration_invite',
        collaborationId: collaboration.id,
        reportName: collaboration.reportName,
        inviter: 'current-user' // In real app, this would be actual user name
      };

      await this.notifyCollaborators(recipients, notificationData);

      return { success: true, collaborationId: collaboration.id };
    } catch (error) {
      console.error('Error sharing for collaboration:', error);
      throw error;
    }
  }

  // Generate shareable link
  generateShareableLink(report) {
    const baseUrl = 'https://attendance-app.com/reports'; // In real app, this would be actual app URL
    const reportId = report.id;
    const token = this.generateShareToken(report);
    return `${baseUrl}/${reportId}?token=${token}`;
  }

  // Generate share token
  generateShareToken(report) {
    // In real app, this would generate a secure token
    return btoa(JSON.stringify({
      reportId: report.id,
      timestamp: Date.now(),
      expires: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
    }));
  }

  // Generate email content
  generateEmailContent(report) {
    const reportName = report.templateName || 'Attendance Report';
    const generatedAt = new Date(report.generatedAt).toLocaleDateString();
    
    return `
Hello,

I've shared an attendance report with you.

Report: ${reportName}
Generated: ${generatedAt}

You can view the report here: ${this.generateShareableLink(report)}

Best regards
    `.trim();
  }

  // Generate export data
  generateExportData(report) {
    return JSON.stringify({
      report: {
        id: report.id,
        name: report.templateName || 'Attendance Report',
        generatedAt: report.generatedAt,
        period: report.period,
        type: report.type
      },
      data: report.data || report.stats,
      sections: report.sections,
      exportedAt: new Date().toISOString(),
      exportedBy: 'current-user' // In real app, this would be actual user ID
    }, null, 2);
  }

  // Save shared report record
  async saveSharedReport(sharedReport) {
    try {
      const sharedReports = await this.getSharedReports();
      sharedReports.push(sharedReport);
      await AsyncStorage.setItem(this.SHARED_REPORTS_KEY, JSON.stringify(sharedReports));
    } catch (error) {
      console.error('Error saving shared report:', error);
    }
  }

  // Get shared reports
  async getSharedReports() {
    try {
      const shared = await AsyncStorage.getItem(this.SHARED_REPORTS_KEY);
      return shared ? JSON.parse(shared) : [];
    } catch (error) {
      console.error('Error getting shared reports:', error);
      return [];
    }
  }

  // Save collaboration
  async saveCollaboration(collaboration) {
    try {
      const collaborations = await this.getCollaborations();
      collaborations.push(collaboration);
      await AsyncStorage.setItem(this.COLLABORATIONS_KEY, JSON.stringify(collaborations));
    } catch (error) {
      console.error('Error saving collaboration:', error);
    }
  }

  // Get collaborations
  async getCollaborations() {
    try {
      const collaborations = await AsyncStorage.getItem(this.COLLABORATIONS_KEY);
      return collaborations ? JSON.parse(collaborations) : [];
    } catch (error) {
      console.error('Error getting collaborations:', error);
      return [];
    }
  }

  // Notify collaborators
  async notifyCollaborators(recipients, notificationData) {
    try {
      // In real app, this would send actual notifications via email, push notifications, etc.
      console.log('Notifying collaborators:', recipients, notificationData);
      
      // For demo purposes, we'll just log the notification
      recipients.forEach(recipient => {
        console.log(`Notification sent to ${recipient.email || recipient}:`, notificationData);
      });
    } catch (error) {
      console.error('Error notifying collaborators:', error);
    }
  }

  // Add comment to collaboration
  async addComment(collaborationId, comment) {
    try {
      const collaborations = await this.getCollaborations();
      const collaboration = collaborations.find(c => c.id === collaborationId);
      
      if (!collaboration) {
        throw new Error('Collaboration not found');
      }

      if (!collaboration.comments) {
        collaboration.comments = [];
      }

      const newComment = {
        id: `comment_${Date.now()}`,
        author: 'current-user', // In real app, this would be actual user info
        content: comment,
        createdAt: new Date().toISOString(),
        replies: []
      };

      collaboration.comments.push(newComment);
      collaboration.lastModified = new Date().toISOString();

      await AsyncStorage.setItem(this.COLLABORATIONS_KEY, JSON.stringify(collaborations));
      return newComment;
    } catch (error) {
      console.error('Error adding comment:', error);
      throw new Error('Failed to add comment');
    }
  }

  // Get collaboration with report data
  async getCollaborationWithReport(collaborationId) {
    try {
      const collaborations = await this.getCollaborations();
      const collaboration = collaborations.find(c => c.id === collaborationId);
      
      if (!collaboration) {
        throw new Error('Collaboration not found');
      }

      // In real app, this would fetch the actual report data
      // For demo, we'll return mock data
      const reportData = {
        id: collaboration.reportId,
        name: collaboration.reportName,
        generatedAt: collaboration.createdAt,
        // Mock report data
        stats: {
          totalWorkHours: 160,
          averageAttendance: 95,
          productivityScore: 85
        }
      };

      return {
        ...collaboration,
        reportData
      };
    } catch (error) {
      console.error('Error getting collaboration with report:', error);
      throw error;
    }
  }

  // Update collaboration permissions
  async updateCollaboratorPermissions(collaborationId, collaboratorEmail, permissions) {
    try {
      const collaborations = await this.getCollaborations();
      const collaboration = collaborations.find(c => c.id === collaborationId);
      
      if (!collaboration) {
        throw new Error('Collaboration not found');
      }

      const collaborator = collaboration.collaborators.find(c => c.email === collaboratorEmail);
      if (collaborator) {
        collaborator.permissions = permissions;
        collaboration.lastModified = new Date().toISOString();
        
        await AsyncStorage.setItem(this.COLLABORATIONS_KEY, JSON.stringify(collaborations));
        return true;
      }

      throw new Error('Collaborator not found');
    } catch (error) {
      console.error('Error updating permissions:', error);
      throw new Error('Failed to update permissions');
    }
  }

  // Remove collaborator
  async removeCollaborator(collaborationId, collaboratorEmail) {
    try {
      const collaborations = await this.getCollaborations();
      const collaboration = collaborations.find(c => c.id === collaborationId);
      
      if (!collaboration) {
        throw new Error('Collaboration not found');
      }

      collaboration.collaborators = collaboration.collaborators.filter(c => c.email !== collaboratorEmail);
      collaboration.lastModified = new Date().toISOString();
      
      await AsyncStorage.setItem(this.COLLABORATIONS_KEY, JSON.stringify(collaborations));
      return true;
    } catch (error) {
      console.error('Error removing collaborator:', error);
      throw new Error('Failed to remove collaborator');
    }
  }

  // Get sharing analytics
  async getSharingAnalytics() {
    try {
      const sharedReports = await this.getSharedReports();
      const collaborations = await this.getCollaborations();

      return {
        totalShared: sharedReports.length,
        sharedByMethod: this.groupByMethod(sharedReports),
        totalCollaborations: collaborations.length,
        activeCollaborations: collaborations.filter(c => c.status === 'active').length,
        recentShares: sharedReports.slice(-5),
        popularReports: this.getMostSharedReports(sharedReports)
      };
    } catch (error) {
      console.error('Error getting sharing analytics:', error);
      return {
        totalShared: 0,
        sharedByMethod: {},
        totalCollaborations: 0,
        activeCollaborations: 0,
        recentShares: [],
        popularReports: []
      };
    }
  }

  // Helper methods
  groupByMethod(sharedReports) {
    const grouped = {};
    sharedReports.forEach(report => {
      grouped[report.shareMethod] = (grouped[report.shareMethod] || 0) + 1;
    });
    return grouped;
  }

  getMostSharedReports(sharedReports) {
    const reportCounts = {};
    sharedReports.forEach(report => {
      reportCounts[report.reportId] = (reportCounts[report.reportId] || 0) + 1;
    });

    return Object.entries(reportCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([reportId, count]) => ({ reportId, count }));
  }
}

export default new ReportSharingService();
