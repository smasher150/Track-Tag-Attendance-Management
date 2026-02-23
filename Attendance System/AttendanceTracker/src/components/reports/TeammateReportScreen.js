import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import reportsService from '../../services/reportsService';
import exportService from '../../services/exportService';
import DateRangePicker from '../common/DateRangePicker';

const { width } = Dimensions.get('window');

const TeammateReportScreen = ({ route, navigation }) => {
  const { teammate } = route.params || {};
  const [selectedPeriod, setSelectedPeriod] = useState('week');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(null);
  const [customEndDate, setCustomEndDate] = useState(null);

  const periods = [
    { id: 'week', name: 'Week', icon: 'calendar-outline' },
    { id: 'month', name: 'Month', icon: 'calendar' },
    { id: 'quarter', name: 'Quarter', icon: 'bar-chart-outline' },
    { id: 'year', name: 'Year', icon: 'trending-up-outline' }
  ];

  useEffect(() => {
    if (teammate) {
      loadReport();
    }
  }, [teammate, selectedPeriod, customStartDate, customEndDate]);

  const loadReport = async () => {
    try {
      setLoading(true);
      const reportData = await reportsService.generateTeammateReport(
        teammate.id, 
        selectedPeriod, 
        selectedPeriod === 'custom' ? customStartDate : null,
        selectedPeriod === 'custom' ? customEndDate : null
      );
      setReport(reportData);
    } catch (error) {
      console.error('Error loading teammate report:', error);
      Alert.alert('Error', 'Failed to load teammate report');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReport();
    setRefreshing(false);
  };

  const handleExport = async (format) => {
    try {
      setExporting(true);
      await exportService.exportTeammateReport(report, format, teammate.name);
      setShowExportOptions(false);
      Alert.alert('Success', `Report exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error('Error exporting report:', error);
      Alert.alert('Error', 'Failed to export report');
    } finally {
      setExporting(false);
    }
  };

  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
  };

  const handleDateRangeApply = (startDate, endDate) => {
    setCustomStartDate(startDate);
    setCustomEndDate(endDate);
    setShowDateRangePicker(false);
    setSelectedPeriod('custom');
  };

  const getProductivityColor = (score) => {
    if (score >= 90) return '#4CAF50';
    if (score >= 75) return '#8BC34A';
    if (score >= 60) return '#FF9800';
    return '#F44336';
  };

  const getProductivityStatus = (score) => {
    if (score >= 90) return 'Excellent';
    if (score >= 75) return 'Good';
    if (score >= 60) return 'Average';
    return 'Needs Improvement';
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'positive': return 'checkmark-circle';
      case 'warning': return 'warning';
      case 'error': return 'alert-circle';
      default: return 'information-circle';
    }
  };

  const getInsightColor = (type) => {
    switch (type) {
      case 'positive': return '#4CAF50';
      case 'warning': return '#FF9800';
      case 'error': return '#F44336';
      default: return '#2196F3';
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#ffffff',
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      marginTop: 10,
      fontSize: 16,
      color: '#333333',
    },
    header: {
      paddingTop: 60,
      paddingBottom: 30,
      paddingHorizontal: 20,
    },
    backButton: {
      position: 'absolute',
      top: 60,
      left: 20,
      padding: 8,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: 'bold',
      color: '#333333',
      textAlign: 'center',
    },
    teammateInfoCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      flexDirection: 'row',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    teammateAvatar: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: '#667eea',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 15,
    },
    teammateAvatarText: {
      fontSize: 24,
      fontWeight: 'bold',
      color: '#fff',
    },
    teammateInfo: {
      flex: 1,
    },
    teammateName: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#333333',
      marginBottom: 4,
    },
    teammateEmail: {
      fontSize: 14,
      color: '#666666',
    },
    periodSelector: {
      flexDirection: 'row',
      margin: 20,
      backgroundColor: '#ffffff',
      borderRadius: 12,
      padding: 4,
    },
    periodButton: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 8,
    },
    activePeriodButton: {
      backgroundColor: '#667eea',
    },
    periodButtonText: {
      fontSize: 14,
      color: '#667eea',
      fontWeight: '500',
      marginLeft: 4,
    },
    activePeriodButtonText: {
      color: '#fff',
    },
    statsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    cardTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 15,
    },
    statsGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    statItem: {
      alignItems: 'center',
      flex: 1,
    },
    statValue: {
      fontSize: 16,
      fontWeight: 'bold',
      color: '#667eea',
    },
    statLabel: {
      fontSize: 14,
      color: '#333333',
      marginTop: 2,
      textAlign: 'center',
    },
    productivityCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    productivityHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 15,
    },
    productivityTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#333333',
    },
    productivityPercentage: {
      fontSize: 24,
      fontWeight: 'bold',
    },
    productivityBar: {
      height: 8,
      backgroundColor: '#e0e0e0',
      borderRadius: 4,
      marginBottom: 10,
    },
    productivityFill: {
      height: '100%',
      borderRadius: 4,
    },
    productivityStatus: {
      fontSize: 14,
      color: '#666666',
    },
    attendanceList: {
      paddingHorizontal: 20,
    },
    attendanceItem: {
      backgroundColor: '#ffffff',
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    attendanceDate: {
      fontSize: 16,
      fontWeight: '500',
      color: '#333333',
      flex: 1,
    },
    attendanceStatus: {
      fontSize: 14,
      fontWeight: '500',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    checkInStatus: {
      backgroundColor: '#e8f5e8',
      color: '#2e7d32',
    },
    checkOutStatus: {
      backgroundColor: '#ffebee',
      color: '#c62828',
    },
    breakStatus: {
      backgroundColor: '#e3f2fd',
      color: '#1565c0',
    },
    exportButton: {
      backgroundColor: '#667eea',
      margin: 20,
      borderRadius: 12,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    exportButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 8,
    },
    exportModal: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    exportModalContent: {
      backgroundColor: '#ffffff',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      maxHeight: '80%',
    },
    exportModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    exportModalTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#333333',
    },
    closeButton: {
      padding: 4,
    },
    exportOptionsList: {
      maxHeight: 400,
    },
    exportOptionsModal: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    exportOptionsContent: {
      backgroundColor: '#ffffff',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      maxHeight: '80%',
    },
    exportOptionsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 15,
    },
    exportOptionsTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#333333',
    },
    exportOptionsSubtitle: {
      fontSize: 14,
      color: '#666',
      marginBottom: 20,
      textAlign: 'center',
    },
    exportOptionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 15,
      backgroundColor: '#f8f9fa',
      borderRadius: 10,
      marginBottom: 10,
    },
    exportOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#e8ebff',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 15,
    },
    exportOptionDetails: {
      flex: 1,
    },
    exportOptionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 2,
    },
    exportOptionDescription: {
      fontSize: 12,
      color: '#666',
      lineHeight: 16,
    },
    customRangeButton: {
      borderTopWidth: 2,
      borderTopColor: '#667eea',
    },
    breakStatsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    breakStatsContent: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    breakStatItem: {
      alignItems: 'center',
    },
    breakStatValue: {
      fontSize: 18,
      fontWeight: 'bold',
      color: '#333333',
      marginBottom: 4,
    },
    breakStatLabel: {
      fontSize: 12,
      color: '#666666',
      textAlign: 'center',
    },
    insightsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    insightItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 12,
      padding: 12,
      backgroundColor: '#ffffff',
      borderRadius: 8,
    },
    insightIcon: {
      marginRight: 12,
      marginTop: 2,
    },
    insightText: {
      flex: 1,
      fontSize: 14,
      color: '#333333',
      lineHeight: 20,
    },
    chartsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    chartContainer: {
      marginVertical: 10,
    },
    chartTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 10,
    },
    chartPlaceholder: {
      height: 200,
      backgroundColor: '#ffffff',
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chartPlaceholderText: {
      color: '#666666',
      fontSize: 14,
    },
    productivityContent: {
      marginBottom: 15,
    },
  });

  const renderExportOptions = () => {
    const formats = exportService.getSupportedFormats();
    
    return (
      <View style={styles.exportOptionsModal}>
        <View style={styles.exportOptionsContent}>
          <View style={styles.exportOptionsHeader}>
            <Text style={styles.exportOptionsTitle}>Export Report</Text>
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowExportOptions(false)}>
              <Ionicons name="close" size={24} color="#666666" />
            </TouchableOpacity>
          </View>
          
          <Text style={styles.exportOptionsSubtitle}>
            Choose the format for your export
          </Text>

          <ScrollView style={styles.exportOptionsList}>
            {formats.map((format) => (
              <TouchableOpacity
                key={format.id}
                style={styles.exportOptionButton}
                onPress={() => handleExport(format.id)}
                disabled={exporting}
              >
                <View style={styles.exportOptionIcon}>
                  <Ionicons name={format.icon} size={20} color="#667eea" />
                </View>
                <View style={styles.exportOptionDetails}>
                  <Text style={styles.exportOptionTitle}>{format.name}</Text>
                  <Text style={styles.exportOptionDescription}>{format.description}</Text>
                </View>
                {exporting && (
                  <ActivityIndicator size="small" color="#667eea" />
                )}
              </TouchableOpacity>
            ))}
            
            <TouchableOpacity
              style={styles.customRangeButton}
              onPress={() => setShowDateRangePicker(true)}
            >
              <Ionicons name="calendar-outline" size={20} color="#667eea" />
              <Text style={styles.exportOptionTitle}>Custom Date Range</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    );
  };

  const renderStatsCard = () => {
    if (!report) return null;

    return (
      <View style={styles.statsCard}>
        <Text style={styles.cardTitle}>Key Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{report.totalDays}</Text>
            <Text style={styles.statLabel}>Total Days</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{report.presentDays}</Text>
            <Text style={styles.statLabel}>Present</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{report.absentDays}</Text>
            <Text style={styles.statLabel}>Absent</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{report.lateDays}</Text>
            <Text style={styles.statLabel}>Late</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderProductivityCard = () => {
    if (!report) return null;

    return (
      <View style={styles.productivityCard}>
        <Text style={styles.cardTitle}>Productivity Score</Text>
        <View style={styles.productivityContent}>
          <View style={styles.productivityHeader}>
            <Text style={styles.productivityTitle}>Overall Productivity</Text>
            <Text style={[styles.productivityPercentage, { color: getProductivityColor(report.productivityScore) }]}>
              {report.productivityScore}%
            </Text>
          </View>
          <View style={styles.productivityBar}>
            <View 
              style={[
                styles.productivityFill, 
                { 
                  width: `${report.productivityScore}%`,
                  backgroundColor: getProductivityColor(report.productivityScore)
                }
              ]} 
            />
          </View>
          <Text style={styles.productivityStatus}>
            {getProductivityStatus(report.productivityScore)}
          </Text>
        </View>
      </View>
    );
  };

  const renderBreakStats = () => {
    if (!report) return null;

    return (
      <View style={styles.breakStatsCard}>
        <Text style={styles.cardTitle}>Break Analysis</Text>
        <View style={styles.breakStatsContent}>
          <View style={styles.breakStatItem}>
            <Text style={styles.breakStatValue}>{report.totalBreaks}</Text>
            <Text style={styles.breakStatLabel}>Total Breaks</Text>
          </View>
          <View style={styles.breakStatItem}>
            <Text style={styles.breakStatValue}>{report.avgBreakDuration}</Text>
            <Text style={styles.breakStatLabel}>Avg Duration</Text>
          </View>
          <View style={styles.breakStatItem}>
            <Text style={styles.breakStatValue}>{report.breakCompliance}%</Text>
            <Text style={styles.breakStatLabel}>Compliance</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderInsights = () => {
    if (!report || !report.insights.length) return null;

    return (
      <View style={styles.insightsCard}>
        <Text style={styles.cardTitle}>Insights & Recommendations</Text>
        {report.insights.map((insight, index) => (
          <View key={index} style={styles.insightItem}>
            <Ionicons 
              name={getInsightIcon(insight.type)} 
              size={16} 
              color={getInsightColor(insight.type)}
              style={styles.insightIcon}
            />
            <Text style={styles.insightText}>{insight.message}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderChartData = () => {
    if (!report || !report.charts) return null;

    const { dailyWorkHours, breakDistribution, weeklyAttendance, checkInOutTimes } = report.charts;

    return (
      <View style={styles.chartsCard}>
        <Text style={styles.cardTitle}>Data Visualization</Text>
        
        {/* Daily Work Hours Chart */}
        {dailyWorkHours && dailyWorkHours.length > 0 && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Daily Work Hours</Text>
            <View style={styles.chartPlaceholder}>
              <Text style={styles.chartPlaceholderText}>
                {dailyWorkHours.slice(0, 3).map((day, index) => 
                  `${day.label}: ${day.hours}h`
                ).join(' | ')}
              </Text>
            </View>
          </View>
        )}

        {/* Break Distribution Chart */}
        {breakDistribution && breakDistribution.length > 0 && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Break Distribution</Text>
            <View style={styles.chartPlaceholder}>
              <Text style={styles.chartPlaceholderText}>
                {breakDistribution.map((breakType, index) => 
                  `${breakType.type}: ${breakType.count}`
                ).join(' | ')}
              </Text>
            </View>
          </View>
        )}

        {/* Weekly Attendance Chart */}
        {weeklyAttendance && weeklyAttendance.length > 0 && (
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Weekly Attendance</Text>
            <View style={styles.chartPlaceholder}>
              <Text style={styles.chartPlaceholderText}>
                {weeklyAttendance.slice(0, 3).map((week, index) => 
                  `${week.week}: ${week.daysWorked} days`
                ).join(' | ')}
              </Text>
            </View>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Generating teammate report...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Teammate Report</Text>
      </LinearGradient>

      {/* Teammate Info */}
      <View style={styles.teammateInfoCard}>
        <View style={styles.teammateAvatar}>
          <Text style={styles.teammateAvatarText}>
            {teammate?.name?.charAt(0)?.toUpperCase() || 'T'}
          </Text>
        </View>
        <View style={styles.teammateInfo}>
          <Text style={styles.teammateName}>{teammate?.name}</Text>
          <Text style={styles.teammateEmail}>{teammate?.email}</Text>
        </View>
      </View>

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {periods.map((period) => (
          <TouchableOpacity
            key={period.id}
            style={[
              styles.periodButton,
              selectedPeriod === period.id && styles.activePeriodButton
            ]}
            onPress={() => handlePeriodChange(period.id)}
          >
            <Ionicons 
              name={period.icon} 
              size={16} 
              color={selectedPeriod === period.id ? '#fff' : '#667eea'} 
            />
            <Text style={[
              styles.periodButtonText,
              selectedPeriod === period.id && styles.activePeriodButtonText
            ]}>
              {period.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Stats Cards */}
      {renderStatsCard()}
      {renderProductivityCard()}
      {renderBreakStats()}
      {renderInsights()}
      {renderChartData()}

      {/* Export Button */}
      <TouchableOpacity 
        style={styles.exportButton}
        onPress={() => setShowExportOptions(true)}
      >
        <Ionicons name="download-outline" size={20} color="#fff" />
        <Text style={styles.exportButtonText}>Export Report</Text>
      </TouchableOpacity>

      {/* Export Options Modal */}
      {showExportOptions && renderExportOptions()}

      {/* Date Range Picker Modal */}
      {showDateRangePicker && (
        <DateRangePicker
          visible={showDateRangePicker}
          onClose={() => setShowDateRangePicker(false)}
          onApply={handleDateRangeApply}
          initialStartDate={customStartDate || new Date()}
          initialEndDate={customEndDate || new Date()}
          title="Select Custom Date Range"
        />
      )}
    </ScrollView>
  );
};

export default TeammateReportScreen;
