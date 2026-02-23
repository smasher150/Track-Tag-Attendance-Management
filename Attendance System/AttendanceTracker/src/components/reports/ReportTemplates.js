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
import reportTemplatesService from '../../services/reportTemplatesService';

const { width } = Dimensions.get('window');

const ReportTemplates = ({ navigation, onTemplateSelect }) => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [scheduledReports, setScheduledReports] = useState([]);
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    sections: ['keyStats', 'productivity'],
    charts: ['trend'],
    format: 'standard'
  });

  useEffect(() => {
    loadTemplates();
    loadScheduledReports();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const allTemplates = await reportTemplatesService.getAllTemplates();
      setTemplates(allTemplates);
    } catch (error) {
      console.error('Error loading templates:', error);
      Alert.alert('Error', 'Failed to load report templates');
    } finally {
      setLoading(false);
    }
  };

  const loadScheduledReports = async () => {
    try {
      const scheduled = await reportTemplatesService.getScheduledReports();
      setScheduledReports(scheduled);
    } catch (error) {
      console.error('Error loading scheduled reports:', error);
    }
  };

  const handleTemplatePress = (template) => {
    if (onTemplateSelect) {
      onTemplateSelect(template);
    } else {
      setSelectedTemplate(template);
      setShowScheduleModal(true);
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTemplate.name.trim()) {
      Alert.alert('Error', 'Template name is required');
      return;
    }

    try {
      await reportTemplatesService.saveCustomTemplate(newTemplate);
      setShowCreateModal(false);
      setNewTemplate({
        name: '',
        description: '',
        sections: ['keyStats', 'productivity'],
        charts: ['trend'],
        format: 'standard'
      });
      loadTemplates();
      Alert.alert('Success', 'Template created successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to create template');
    }
  };

  const handleScheduleReport = async (scheduleData) => {
    try {
      await reportTemplatesService.saveScheduledReport({
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        ...scheduleData
      });
      setShowScheduleModal(false);
      loadScheduledReports();
      Alert.alert('Success', 'Report scheduled successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to schedule report');
    }
  };

  const handleDeleteScheduledReport = async (scheduleId) => {
    try {
      await reportTemplatesService.deleteScheduledReport(scheduleId);
      loadScheduledReports();
      Alert.alert('Success', 'Scheduled report deleted');
    } catch (error) {
      Alert.alert('Error', 'Failed to delete scheduled report');
    }
  };

  const renderTemplateCard = (template) => (
    <TouchableOpacity
      key={template.id}
      style={styles.templateCard}
      onPress={() => handleTemplatePress(template)}
    >
      <View style={styles.templateHeader}>
        <View style={styles.templateIcon}>
          <Ionicons 
            name={template.icon || 'document-text'} 
            size={24} 
            color="#667eea" 
          />
        </View>
        <View style={styles.templateInfo}>
          <Text style={styles.templateName}>{template.name}</Text>
          <Text style={styles.templateDescription}>{template.description}</Text>
          {template.isCustom && (
            <View style={styles.customBadge}>
              <Text style={styles.customBadgeText}>Custom</Text>
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="#ccc" />
      </View>
      
      <View style={styles.templateFeatures}>
        <View style={styles.featureRow}>
          <Text style={styles.featureLabel}>Sections:</Text>
          <Text style={styles.featureValue}>{template.sections?.length || 0}</Text>
        </View>
        <View style={styles.featureRow}>
          <Text style={styles.featureLabel}>Charts:</Text>
          <Text style={styles.featureValue}>{template.charts?.length || 0}</Text>
        </View>
        <View style={styles.featureRow}>
          <Text style={styles.featureLabel}>Format:</Text>
          <Text style={styles.featureValue}>{template.format}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderCreateModal = () => (
    <Modal
      visible={showCreateModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowCreateModal(false)}
    >
      <View style={[styles.modalContainer, { backgroundColor: '#ffffff' }]}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowCreateModal(false)}>
            <Ionicons name="close" size={24} color={'#333333'} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: '#333333' }]}>Create Template</Text>
          <TouchableOpacity onPress={handleCreateTemplate}>
            <Text style={styles.saveButton}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: '#333333' }]}>Template Name</Text>
            <Text style={[styles.input, { color: '#333333' }]}>
              {newTemplate.name || 'Enter template name...'}
            </Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: '#333333' }]}>Description</Text>
            <Text style={[styles.input, { color: '#333333' }]}>
              {newTemplate.description || 'Enter description...'}
            </Text>
          </View>

          <View style={styles.sectionGroup}>
            <Text style={[styles.inputLabel, { color: '#333333' }]}>Include Sections</Text>
            {['keyStats', 'attendance', 'productivity', 'breaks', 'trends', 'insights'].map(section => (
              <TouchableOpacity
                key={section}
                style={[
                  styles.sectionItem,
                  newTemplate.sections.includes(section) && styles.selectedSection
                ]}
                onPress={() => {
                  setNewTemplate(prev => ({
                    ...prev,
                    sections: prev.sections.includes(section)
                      ? prev.sections.filter(s => s !== section)
                      : [...prev.sections, section]
                  }));
                }}
              >
                <Text style={[
                  styles.sectionText,
                  { color: newTemplate.sections.includes(section) ? '#fff' : '#333333' }
                ]}>
                  {section.replace(/([A-Z])/g, ' $1').trim()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.sectionGroup}>
            <Text style={[styles.inputLabel, { color: '#333333' }]}>Include Charts</Text>
            {['trend', 'pie', 'progress', 'radar'].map(chart => (
              <TouchableOpacity
                key={chart}
                style={[
                  styles.sectionItem,
                  newTemplate.charts.includes(chart) && styles.selectedSection
                ]}
                onPress={() => {
                  setNewTemplate(prev => ({
                    ...prev,
                    charts: prev.charts.includes(chart)
                      ? prev.charts.filter(c => c !== chart)
                      : [...prev.charts, chart]
                  }));
                }}
              >
                <Text style={[
                  styles.sectionText,
                  { color: newTemplate.charts.includes(chart) ? '#fff' : '#333333' }
                ]}>
                  {chart.charAt(0).toUpperCase() + chart.slice(1)} Chart
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );

  const renderScheduleModal = () => (
    <Modal
      visible={showScheduleModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowScheduleModal(false)}
    >
      <View style={[styles.modalContainer, { backgroundColor: '#ffffff' }]}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowScheduleModal(false)}>
            <Ionicons name="close" size={24} color={'#333333'} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: '#333333' }]}>Schedule Report</Text>
          <TouchableOpacity onPress={() => handleScheduleReport({ frequency: 'monthly', hour: 9 })}>
            <Text style={styles.saveButton}>Schedule</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          {selectedTemplate && (
            <View style={styles.selectedTemplate}>
              <Text style={[styles.selectedTemplateName, { color: '#333333' }]}>
                {selectedTemplate.name}
              </Text>
              <Text style={styles.selectedTemplateDescription}>
                {selectedTemplate.description}
              </Text>
            </View>
          )}

          <View style={styles.scheduleOptions}>
            <Text style={[styles.inputLabel, { color: '#333333' }]}>Frequency</Text>
            {[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' }
            ].map(frequency => (
              <TouchableOpacity
                key={frequency.value}
                style={styles.frequencyOption}
              >
                <Text style={[styles.frequencyText, { color: '#333333' }]}>
                  {frequency.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderScheduledReports = () => (
    <View style={styles.scheduledSection}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: '#333333' }]}>Scheduled Reports</Text>
        <TouchableOpacity onPress={() => setShowCreateModal(true)}>
          <Ionicons name="add" size={24} color="#667eea" />
        </TouchableOpacity>
      </View>

      {scheduledReports.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={48} color="#ccc" />
          <Text style={[styles.emptyText, { color: '#333333' }]}>
            No scheduled reports
          </Text>
          <Text style={[styles.emptySubtext, { color: '#333333' }]}>
            Create a schedule to automatically generate reports
          </Text>
        </View>
      ) : (
        scheduledReports.map(schedule => (
          <View key={schedule.id} style={styles.scheduleCard}>
            <View style={styles.scheduleInfo}>
              <Text style={[styles.scheduleName, { color: '#333333' }]}>
                {schedule.templateName}
              </Text>
              <Text style={[styles.scheduleFrequency, { color: '#333333' }]}>
                {schedule.frequency} at {schedule.hour || 9}:00
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteScheduledReport(schedule.id)}
            >
              <Ionicons name="trash-outline" size={20} color="#F44336" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading templates...</Text>
      </View>
    );
  }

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
        <Text style={styles.headerTitle}>Report Templates</Text>
        <TouchableOpacity onPress={() => setShowCreateModal(true)}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView style={styles.content}>
        {/* Templates Section */}
        <View style={styles.templatesSection}>
          <Text style={[styles.sectionTitle, { color: '#333333' }]}>Available Templates</Text>
          {templates.map(renderTemplateCard)}
        </View>

        {/* Scheduled Reports Section */}
        {renderScheduledReports()}
      </ScrollView>

      {/* Modals */}
      {renderCreateModal()}
      {renderScheduleModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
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
  templatesSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 15,
  },
  templateCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  templateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  templateIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f0f8ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  templateInfo: {
    flex: 1,
  },
  templateName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  templateDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  customBadge: {
    backgroundColor: '#667eea',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  customBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  templateFeatures: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  featureRow: {
    alignItems: 'center',
  },
  featureLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 5,
  },
  featureValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  scheduledSection: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
    marginTop: 15,
    marginBottom: 5,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  scheduleCard: {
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
  scheduleInfo: {
    flex: 1,
  },
  scheduleName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  scheduleFrequency: {
    fontSize: 14,
    color: '#666',
  },
  deleteButton: {
    padding: 8,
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
  saveButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#667eea',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  input: {
    fontSize: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    color: '#333',
  },
  sectionGroup: {
    marginBottom: 20,
  },
  sectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 8,
  },
  selectedSection: {
    backgroundColor: '#667eea',
  },
  sectionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  selectedTemplate: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  selectedTemplateName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 5,
  },
  selectedTemplateDescription: {
    fontSize: 14,
    color: '#666',
  },
  scheduleOptions: {
    marginBottom: 20,
  },
  frequencyOption: {
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
  },
  frequencyText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

export default ReportTemplates;
