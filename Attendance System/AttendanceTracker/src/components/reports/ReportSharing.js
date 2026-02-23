import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import reportSharingService from '../../services/reportSharingService';

const { width } = Dimensions.get('window');

const ReportSharing = ({ navigation, report }) => {
  const [sharingOptions, setSharingOptions] = useState([]);
  const [sharedReports, setSharedReports] = useState([]);
  const [collaborations, setCollaborations] = useState([]);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCollaborateModal, setShowCollaborateModal] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);
  const [sharingAnalytics, setSharingAnalytics] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('link');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSharingData();
  }, []);

  const loadSharingData = async () => {
    try {
      const [shared, collabs, analytics] = await Promise.all([
        reportSharingService.getSharedReports(),
        reportSharingService.getCollaborations(),
        reportSharingService.getSharingAnalytics()
      ]);
      
      setSharedReports(shared);
      setCollaborations(collabs);
      setSharingAnalytics(analytics);
    } catch (error) {
      console.error('Error loading sharing data:', error);
    }
  };

  const handleShare = async (method) => {
    if (!report) {
      Alert.alert('Error', 'No report to share');
      return;
    }

    try {
      setLoading(true);
      let recipients = [];
      
      if (method === 'email' || method === 'collaborate') {
        if (!recipientEmail.trim()) {
          Alert.alert('Error', 'Please enter recipient email');
          setLoading(false);
          return;
        }
        recipients = [{ email: recipientEmail.trim() }];
      }

      const result = await reportSharingService.shareReport(report, method, recipients);
      
      if (result.success) {
        Alert.alert('Success', `Report shared successfully via ${method}`);
        setShowShareModal(false);
        setShowCollaborateModal(false);
        setRecipientEmail('');
        loadSharingData(); // Refresh sharing data
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share report');
    } finally {
      setLoading(false);
    }
  };

  const renderShareModal = () => (
    <Modal
      visible={showShareModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowShareModal(false)}
    >
      <View style={[styles.modalContainer, { backgroundColor: '#ffffff' }]}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowShareModal(false)}>
            <Ionicons name="close" size={24} color={'#333333'} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: '#333333' }]}>Share Report</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.modalContent}>
          <Text style={[styles.sectionSubtitle, { color: '#333333' }]}>
            Choose how you want to share this report
          </Text>

          {/* Sharing Options */}
          <View style={styles.sharingOptions}>
            {[
              {
                id: 'link',
                title: 'Share Link',
                description: 'Generate a shareable link',
                icon: 'link',
                color: '#667eea'
              },
              {
                id: 'email',
                title: 'Email',
                description: 'Send via email',
                icon: 'mail',
                color: '#4CAF50'
              },
              {
                id: 'export',
                title: 'Export File',
                description: 'Download as JSON file',
                icon: 'download',
                color: '#FF9800'
              },
              {
                id: 'collaborate',
                title: 'Collaborate',
                description: 'Invite to collaborate',
                icon: 'people',
                color: '#9C27B0'
              }
            ].map(option => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.sharingOption,
                  { backgroundColor: selectedMethod === option.id ? option.color + '20' : '#f8f9fa' }
                ]}
                onPress={() => setSelectedMethod(option.id)}
              >
                <View style={[styles.optionIcon, { backgroundColor: option.color }]}>
                  <Ionicons name={option.icon} size={20} color="#fff" />
                </View>
                <View style={styles.optionContent}>
                  <Text style={[styles.optionTitle, { color: '#333333' }]}>
                    {option.title}
                  </Text>
                  <Text style={styles.optionDescription}>
                    {option.description}
                  </Text>
                </View>
                <Ionicons 
                  name={selectedMethod === option.id ? 'radio-button-on' : 'radio-button-off'} 
                  size={20} 
                  color={option.color} 
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Email Input for email/collaborate methods */}
          {(selectedMethod === 'email' || selectedMethod === 'collaborate') && (
            <View style={styles.emailInputContainer}>
              <Text style={[styles.inputLabel, { color: '#333333' }]}>
                Recipient Email
              </Text>
              <Text style={[styles.emailInput, { color: '#333333' }]}>
                {recipientEmail || 'Enter email address...'}
              </Text>
            </View>
          )}

          {/* Share Button */}
          <TouchableOpacity
            style={[styles.shareButton, { backgroundColor: '#667eea' }]}
            onPress={() => handleShare(selectedMethod)}
            disabled={loading}
          >
            {loading ? (
              <Text style={styles.shareButtonText}>Sharing...</Text>
            ) : (
              <>
                <Ionicons name="share" size={20} color="#fff" />
                <Text style={styles.shareButtonText}>Share Report</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  const renderSharedReports = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: '#333333' }]}>Recently Shared</Text>
      
      {sharedReports.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="share-outline" size={48} color="#ccc" />
          <Text style={[styles.emptyText, { color: '#333333' }]}>
            No shared reports yet
          </Text>
        </View>
      ) : (
        sharedReports.slice(0, 5).map((shared, index) => (
          <View key={index} style={styles.sharedReportItem}>
            <View style={styles.sharedReportInfo}>
              <Text style={[styles.sharedReportName, { color: '#333333' }]}>
                {shared.reportName}
              </Text>
              <Text style={styles.sharedReportDate}>
                Shared {new Date(shared.sharedAt).toLocaleDateString()}
              </Text>
              <View style={styles.sharedMethod}>
                <Ionicons 
                  name={shared.shareMethod === 'link' ? 'link' : 
                        shared.shareMethod === 'email' ? 'mail' : 
                        shared.shareMethod === 'export' ? 'download' : 'people'} 
                  size={16} 
                  color="#667eea" 
                />
                <Text style={styles.sharedMethodText}>
                  {shared.shareMethod}
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.viewButton}>
              <Ionicons name="eye" size={20} color="#667eea" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );

  const renderCollaborations = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: '#333333' }]}>Collaborations</Text>
      
      {collaborations.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="people-outline" size={48} color="#ccc" />
          <Text style={[styles.emptyText, { color: '#333333' }]}>
            No active collaborations
          </Text>
        </View>
      ) : (
        collaborations.map((collab, index) => (
          <View key={index} style={styles.collaborationItem}>
            <View style={styles.collaborationInfo}>
              <Text style={[styles.collaborationName, { color: '#333333' }]}>
                {collab.reportName}
              </Text>
              <Text style={styles.collaborationDate}>
                Created {new Date(collab.createdAt).toLocaleDateString()}
              </Text>
              <View style={styles.collaborators}>
                <Ionicons name="people" size={16} color="#9C27B0" />
                <Text style={styles.collaboratorCount}>
                  {collab.collaborators?.length || 0} collaborators
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.viewButton}>
              <Ionicons name="arrow-forward" size={20} color="#667eea" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );

  const renderAnalytics = () => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: '#333333' }]}>Sharing Analytics</Text>
      
      {sharingAnalytics && (
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{sharingAnalytics.totalShared}</Text>
            <Text style={styles.analyticsLabel}>Total Shared</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{sharingAnalytics.totalCollaborations}</Text>
            <Text style={styles.analyticsLabel}>Collaborations</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{sharingAnalytics.activeCollaborations}</Text>
            <Text style={styles.analyticsLabel}>Active</Text>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#ffffff' }]}>
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Share & Collaborate</Text>
        <TouchableOpacity onPress={() => setShowShareModal(true)}>
          <Ionicons name="share" size={24} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView style={styles.content}>
        {/* Current Report Info */}
        {report && (
          <View style={styles.currentReportCard}>
            <Text style={[styles.currentReportName, { color: '#333333' }]}>
              {report.templateName || 'Current Report'}
            </Text>
            <Text style={styles.currentReportDate}>
              Generated {new Date(report.generatedAt).toLocaleDateString()}
            </Text>
            <TouchableOpacity
              style={[styles.quickShareButton, { backgroundColor: '#667eea' }]}
              onPress={() => setShowShareModal(true)}
            >
              <Ionicons name="share" size={16} color="#fff" />
              <Text style={styles.quickShareButtonText}>Share</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Shared Reports */}
        {renderSharedReports()}

        {/* Collaborations */}
        {renderCollaborations()}

        {/* Analytics */}
        {renderAnalytics()}
      </ScrollView>

      {/* Share Modal */}
      {renderShareModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  currentReportCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  currentReportName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  currentReportDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
  },
  quickShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  quickShareButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 15,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 15,
  },
  sharedReportItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sharedReportInfo: {
    flex: 1,
  },
  sharedReportName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  sharedReportDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  sharedMethod: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sharedMethodText: {
    fontSize: 12,
    color: '#667eea',
    marginLeft: 4,
    fontWeight: '500',
  },
  viewButton: {
    padding: 8,
  },
  collaborationItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  collaborationInfo: {
    flex: 1,
  },
  collaborationName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  collaborationDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  collaborators: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  collaboratorCount: {
    fontSize: 12,
    color: '#9C27B0',
    marginLeft: 4,
    fontWeight: '500',
  },
  analyticsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  analyticsCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginHorizontal: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  analyticsValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#667eea',
    marginBottom: 5,
  },
  analyticsLabel: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  sharingOptions: {
    marginBottom: 30,
  },
  sharingOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
  },
  optionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 14,
    color: '#666',
  },
  emailInputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  emailInput: {
    fontSize: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    color: '#333',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 8,
  },
  shareButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default ReportSharing;
