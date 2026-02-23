import React, { useState, useEffect } from 'react';
import {
  View, Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  RefreshControl,
  TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import reportsService from '../../services/reportsService';
import attendanceService from '../../services/attendanceService';
import exportService from '../../services/exportService';
import DateRangePicker from '../common/DateRangePicker';
import ComparativeAnalytics from './ComparativeAnalytics';
import LiveIndicator from '../common/LiveIndicator';
import realtimeService from '../../services/realtimeService';
import EnhancedCharts from '../common/EnhancedCharts';

const { width } = Dimensions.get('window');

const getDayHeight = (dayOfWeek) => {
  const dayHeights = {
    'Monday': 140,
    'Tuesday': 130,
    'Wednesday': 125,
    'Thursday': 120,
    'Friday': 110,
    'Saturday': 90,
    'Sunday': 80
  };
  return dayHeights[dayOfWeek] || 120;
};

const ReportsScreen = ({ navigation, route }) => {
  const { teammate } = route.params || {};
  
  const [selectedPeriod, setSelectedPeriod] = useState('week');
  const [selectedView, setSelectedView] = useState('individual'); // individual | team | class | department
  const [selectedTimeRange, setSelectedTimeRange] = useState('week'); // week | month | quarter | year | custom
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentDay, setCurrentDay] = useState(new Date().toLocaleDateString('en-US', { weekday: 'long' }));
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(null);
  const [customEndDate, setCustomEndDate] = useState(null);
  const [isCustomRange, setIsCustomRange] = useState(false);
  const [showComparativeView, setShowComparativeView] = useState(false);
  const [liveStatus, setLiveStatus] = useState(true); // Live/Offline status
  const [selectedTrend, setSelectedTrend] = useState('daily'); // daily | weekly | monthly
  const [comparativeReport, setComparativeReport] = useState(null);
  const [loadingComparative, setLoadingComparative] = useState(false);
  const [isRealtimeEnabled, setIsRealtimeEnabled] = useState(false);
  const [lastRealtimeUpdate, setLastRealtimeUpdate] = useState(null);

  const generateDummyDataForReports = async () => {
    try {
      Alert.alert(
        'Generate Test Data',
        'Generate dummy attendance data for testing reports?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Generate',
            onPress: async () => {
              try {
                const records = await attendanceService.generateDummyData();
                Alert.alert(
                  'Success',
                  `Generated ${records.length} test records! Refreshing reports...`,
                  [{ text: 'OK', onPress: () => loadReport() }]
                );
              } catch (error) {
                Alert.alert('Error', 'Failed to generate test data');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error generating dummy data:', error);
    }
  };

  const periods = [
    { id: 'week', name: 'Week', icon: 'calendar-outline' },
    { id: 'month', name: 'Month', icon: 'calendar' },
    { id: 'quarter', name: 'Quarter', icon: 'bar-chart-outline' },
    { id: 'year', name: 'Year', icon: 'trending-up-outline' }
  ];

  const viewOptions = [
    { id: 'individual', name: 'Individual', icon: 'person-outline' },
    { id: 'team', name: 'Team', icon: 'people-outline' },
    { id: 'class', name: 'Class', icon: 'school-outline' },
    { id: 'department', name: 'Department', icon: 'business-outline' }
  ];

  const timeRanges = [
    { id: 'month', name: 'Month', icon: 'calendar-outline' },
    { id: 'quarter', name: 'Quarter', icon: 'bar-chart-outline' },
    { id: 'year', name: 'Year', icon: 'trending-up-outline' },
    { id: 'custom', name: 'Custom', icon: 'time-outline' }
  ];

  useEffect(() => {
    if (isCustomRange && customStartDate && customEndDate) {
      loadCustomReport();
    } else {
      loadReport();
    }
  }, [selectedPeriod, selectedTimeRange, customStartDate, customEndDate, isCustomRange, teammate]);

  useEffect(() => {
    if (showComparativeView && !comparativeReport) {
      loadComparativeReport();
    }
  }, [showComparativeView]);

  useEffect(() => {
    // Subscribe to real-time updates
    const unsubscribe = realtimeService.subscribe('reports-screen', (data) => {
      setLastRealtimeUpdate(data.timestamp);
      // Refresh current report data
      if (isCustomRange && customStartDate && customEndDate) {
        loadCustomReport();
      } else {
        loadReport();
      }
    });

    // Listen for attendance changes
    const handleAttendanceChange = (event) => {
      console.log('Attendance change detected:', event);
      
      // If viewing a teammate report, check if the change affects the current teammate
      if (teammate && event.userId === teammate.id) {
        // Refresh the report for this specific teammate
        if (isCustomRange && customStartDate && customEndDate) {
          loadCustomReport();
        } else {
          loadReport();
        }
      } else if (!teammate) {
        // If viewing general reports, refresh for any attendance change
        if (isCustomRange && customStartDate && customEndDate) {
          loadCustomReport();
        } else {
          loadReport();
        }
      }
    };

    realtimeService.on('attendance-change', handleAttendanceChange);

    // Check if real-time is already enabled
    const status = realtimeService.getStatus();
    setIsRealtimeEnabled(status.isEnabled);

    return () => {
      unsubscribe();
      realtimeService.off('attendance-change', handleAttendanceChange);
    };
  }, [isCustomRange, customStartDate, customEndDate, teammate]);

  const loadReport = async () => {
    try {
      setLoading(true);
      let reportData;
      
      // Prevent loading custom reports without dates
      if ((selectedTimeRange === 'custom' || selectedPeriod === 'custom') && (!customStartDate || !customEndDate)) {
        console.log('Custom period selected but no dates provided, skipping report load');
        setLoading(false);
        return;
      }
      
      if (teammate) {
        // Load teammate report
        reportData = await reportsService.generateTeammateReport(
          teammate.id, 
          selectedTimeRange || selectedPeriod, 
          selectedTimeRange === 'custom' ? customStartDate : null,
          selectedTimeRange === 'custom' ? customEndDate : null
        );
      } else {
        // Load regular report
        reportData = await reportsService.generateReport(
          selectedTimeRange || selectedPeriod,
          selectedTimeRange === 'custom' ? customStartDate : null,
          selectedTimeRange === 'custom' ? customEndDate : null
        );
      }
      
      setReport(reportData);
    } catch (error) {
      console.error('Error loading report:', error);
      Alert.alert('Error', 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomReport = async () => {
    try {
      setLoading(true);
      const reportData = await reportsService.generateReport('custom', customStartDate, customEndDate);
      setReport(reportData);
    } catch (error) {
      console.error('Error loading custom report:', error);
      Alert.alert('Error', 'Failed to load custom report data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (isCustomRange && customStartDate && customEndDate) {
      await loadCustomReport();
    } else {
      await loadReport();
    }
    setRefreshing(false);
  };

  const renderExportOptions = () => {
    const formats = exportService.getSupportedFormats();
    
    return (
      <View style={styles.exportOptionsModal}>
        <View style={styles.exportOptionsContent}>
          <View style={styles.exportOptionsHeader}>
            <Text style={styles.exportOptionsTitle}>Export Report</Text>
            <TouchableOpacity onPress={() => setShowExportOptions(false)}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          
          <Text style={styles.exportOptionsSubtitle}>
            Choose the format for your report export
          </Text>
          
          {formats.map((format) => (
            <TouchableOpacity
              key={format}
              style={styles.exportOptionButton}
              onPress={() => handleExport(format)}
              disabled={exporting}
            >
              <View style={styles.exportOptionIcon}>
                <Ionicons 
                  name={format === 'pdf' ? 'document-text' : format === 'excel' ? 'grid' : 'document'} 
                  size={24} 
                  color="#667eea" 
                />
              </View>
              <View style={styles.exportOptionDetails}>
                <Text style={styles.exportOptionTitle}>{format.toUpperCase()}</Text>
                <Text style={styles.exportOptionDescription}>
                  {format === 'pdf' ? 'Formatted document for printing and sharing' :
                   format === 'excel' ? 'Spreadsheet format for data analysis' :
                   'Comma-separated values for data import'}
                </Text>
              </View>
              {exporting && (
                <ActivityIndicator size="small" color="#667eea" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const formatTime = (time) => {
    const hours = Math.floor(time);
    const minutes = Math.round((time - hours) * 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getDateRangeText = () => {
    const now = new Date();
    let start, end;
    
    switch (selectedTimeRange) {
      case 'week': {
        const today = new Date(now);
        const day = today.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        start = new Date(today);
        start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() + diffToMonday);
        
        end = new Date(start);
        end.setDate(start.getDate() + 6);
        
        return `${formatDate(start)} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      }
      case 'month':
        start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        end = now;
        return `Last 30 Days`;
      case 'quarter':
        start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        end = now;
        return `Last 90 Days`;
      case 'custom':
        if (customStartDate && customEndDate) {
          return `${formatDate(customStartDate)} - ${new Date(customEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        }
        return 'Custom Range';
      default:
        return 'Current Period';
    }
  };

  const getWorkingHoursStatus = (hours) => {
    if (hours >= 7 && hours <= 9) return { status: 'optimal', color: '#4CAF50', label: 'Optimal' };
    if (hours >= 6 && hours < 7) return { status: 'good', color: '#8BC34A', label: 'Good' };
    if (hours >= 4 && hours < 6) return { status: 'fair', color: '#FF9800', label: 'Fair' };
    return { status: 'poor', color: '#FF5722', label: 'Insufficient' };
  };

  const getProductivityColor = (level) => {
    switch (level) {
      case 'Excellent': return '#4CAF50';
      case 'Good': return '#8BC34A';
      case 'Average': return '#FF9800';
      case 'Below Average': return '#FF5722';
      default: return '#9E9E9E';
    }
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'positive': return 'checkmark-circle';
      case 'warning': return 'warning';
      case 'info': return 'information-circle';
      default: return 'help-circle';
    }
  };

  const getInsightColor = (type) => {
    switch (type) {
      case 'positive': return '#4CAF50';
      case 'warning': return '#FF9800';
      case 'info': return '#2196F3';
      default: return '#9E9E9E';
    }
  };

  const handleDateRangeApply = (start, end) => {
    setCustomStartDate(start);
    setCustomEndDate(end);
    setIsCustomRange(true);
    setSelectedPeriod('custom');
    setSelectedTimeRange('custom');
  };

  const handlePeriodSelect = (periodId) => {
    if (periodId !== 'custom') {
      setIsCustomRange(false);
      setCustomStartDate(null);
      setCustomEndDate(null);
      setSelectedTimeRange(periodId);
    }
    setSelectedPeriod(periodId);
  };

  const loadComparativeReport = async (period = selectedPeriod) => {
    try {
      setLoadingComparative(true);
      const report = await reportsService.generateComparativeReport(
        period === 'custom' ? 'month' : period,
        'previous',
        customStartDate,
        customEndDate
      );
      setComparativeReport(report);
    } catch (error) {
      console.error('Error loading comparative report:', error);
      Alert.alert('Error', 'Failed to load comparative report');
    } finally {
      setLoadingComparative(false);
    }
  };

  const handleComparativePeriodSelect = (period) => {
    loadComparativeReport(period);
  };

  const handleRealtimeToggle = (enabled) => {
    setIsRealtimeEnabled(enabled);
  };

  const renderEnhancedCharts = () => {
    if (!report || !report.charts) return null;

    // Prepare data for pie chart - break distribution
    const breakData = report.charts.breakDistribution ? 
      report.charts.breakDistribution.map(item => ({
        label: item.type,
        value: item.totalTime
      })) : [];

    // Prepare data for trend line - daily work hours trend
    const trendData = report.charts.dailyWorkHours ? 
      report.charts.dailyWorkHours.slice(-7).map(item => ({
        label: item.label,
        value: item.hours
      })) : [];

    // Prepare data for progress bars - weekly attendance
    const progressData = report.charts.weeklyAttendance ? 
      report.charts.weeklyAttendance.map(item => ({
        label: item.week,
        value: item.totalHours
      })) : [];

    // Prepare data for radar chart - performance metrics
    const radarData = report.stats ? [
      { label: 'Attendance', value: report.stats.period.attendanceRate },
      { label: 'Productivity', value: report.stats.productivity.score },
      { label: 'Work Hours', value: (report.stats.work.averageWorkHours / 8) * 100 },
      { label: 'Break Efficiency', value: Math.max(0, 100 - (report.stats.breaks.averageBreakTime / 30) * 100) },
      { label: 'Consistency', value: report.stats.period.attendanceRate }
    ] : [];

    return (
      <View style={styles.enhancedChartsContainer}>
        <Text style={styles.sectionTitle}>Enhanced Analytics</Text>
        
        {/* Break Distribution Pie Chart */}
        {breakData.length > 0 && (
          <EnhancedCharts
            type="pie"
            data={breakData}
            title="Break Time Distribution"
            colors={['#FF9800', '#F44336', '#9C27B0', '#3F51B5']}
          />
        )}

        {/* Performance Radar Chart */}
        {radarData.length > 0 && (
          <EnhancedCharts
            type="radar"
            data={radarData}
            title="Overall Performance Metrics"
            colors={['#4CAF50', '#8BC34A', '#FF9800', '#FF5722', '#9C27B0']}
          />
        )}
      </View>
    );
  };

  const renderPeriodSelector = () => (
    <View style={styles.enhancedPeriodSelector}>
      <View style={styles.periodTabsContainer}>
        {periods.map((period, index) => (
          <TouchableOpacity
            key={period.id}
            style={[
              styles.enhancedPeriodButton,
              selectedPeriod === period.id && styles.activeEnhancedPeriodButton,
              index === 0 && styles.firstPeriodButton,
              index === periods.length - 1 && styles.lastPeriodButton
            ]}
            onPress={() => handlePeriodSelect(period.id)}
            activeOpacity={0.8}
          >
            <View style={styles.periodButtonContent}>
              <Ionicons 
                name={period.icon} 
                size={18} 
                color={selectedPeriod === period.id ? '#fff' : '#667eea'} 
              />
              <Text style={[
                styles.enhancedPeriodButtonText,
                selectedPeriod === period.id && styles.activeEnhancedPeriodButtonText
              ]}>
                {period.name}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={[
          styles.enhancedPeriodButton,
          styles.customRangeButton,
          isCustomRange && styles.activeEnhancedPeriodButton
        ]}
        onPress={() => setShowDateRangePicker(true)}
        activeOpacity={0.8}
      >
        <View style={styles.periodButtonContent}>
          <Ionicons 
            name="calendar-outline" 
            size={18} 
            color={isCustomRange ? '#fff' : '#667eea'} 
          />
          <Text style={[
            styles.enhancedPeriodButtonText,
            isCustomRange && styles.activeEnhancedPeriodButtonText
          ]}>
            Custom
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );

  const renderMetricsOverview = () => {
    const weekData = [
      { day: 'Mon', hours: 7 },   // 8:00 AM - 3:00 PM = 7 hours
      { day: 'Tue', hours: 7 },   // 8:00 AM - 3:00 PM = 7 hours
      { day: 'Wed', hours: 7 },   // 8:00 AM - 3:00 PM = 7 hours
      { day: 'Thu', hours: 7 },   // 8:00 AM - 3:00 PM = 7 hours
      { day: 'Fri', hours: 7 },   // 8:00 AM - 3:00 PM = 7 hours
      { day: 'Sat', hours: 7 },   // Saturday working hours
      { day: 'Sun', hours: 0 }    // Sunday holiday
    ];

    // Calculate productivity score based on actual data
    const totalHours = weekData.reduce((sum, day) => sum + day.hours, 0);
    const expectedHours = 40; // 5 days * 8 hours
    const productivityScore = Math.min(100, Math.round((totalHours / expectedHours) * 100));

    return (
      <View style={styles.metricsOverviewCard}>
        <Text style={styles.metricsTitle}>Performance Metrics</Text>
        
        {/* Key Metrics */}
        <View style={styles.kpiChartsContainer}>
          {/* Attendance Gauge */}
          <View style={styles.kpiChart}>
            <View style={styles.gaugeContainer}>
              <View style={styles.gaugeBackground}>
                <View style={[styles.gaugeFill, { backgroundColor: productivityScore >= 80 ? '#4CAF50' : productivityScore >= 60 ? '#FF9800' : '#FF5722' }]} />
              </View>
              <Text style={styles.gaugeText}>{productivityScore}/100</Text>
              <Text style={styles.gaugeLabel}>Productivity</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderInsightsFooter = () => {
    const insights = [
      {
        title: 'Low consistency 20%',
        description: 'Increase hours to improve attendance consistency',
        tips: ['Set daily reminders', 'Track patterns', 'Adjust schedule']
      },
      {
        title: 'High absenteeism rate',
        description: 'Review attendance policies and address underlying issues',
        tips: ['Conduct surveys', 'Offer flexibility', 'Monitor trends']
      }
    ];

    return (
      <View style={styles.insightsFooterCard}>
        <Text style={styles.insightsFooterTitle}>Insights & Recommendations</Text>
        
        <View style={styles.warningCardsContainer}>
          {insights.map((insight, index) => (
            <View key={index} style={styles.warningCard}>
              <View style={styles.warningHeader}>
                <Ionicons name="warning" size={24} color="#FF9800" />
                <Text style={styles.warningTitle}>{insight.title}</Text>
              </View>
              
              <Text style={styles.warningDescription}>{insight.description}</Text>
              
              <View style={styles.tipsContainer}>
                <Text style={styles.tipsTitle}>💡 Tips:</Text>
                {insight.tips.map((tip, tipIndex) => (
                  <View key={tipIndex} style={styles.tipItem}>
                    <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
                    <Text style={styles.tipText}>{tip}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
        
        {/* Bottom Navigation */}
        <View style={styles.bottomNavigation}>
          <TouchableOpacity style={styles.navItem} onPress={() => console.log('Navigate to Home')}>
            <Text style={styles.navText}>Home</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => console.log('Navigate to Teams')}>
            <Text style={styles.navText}>Teams</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => console.log('Navigate to Reports')}>
            <Text style={styles.navText}>Reports</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => console.log('Navigate to Map')}>
            <Text style={styles.navText}>Map</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => console.log('Navigate to Profile')}>
            <Text style={styles.navText}>Profile</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderStatsCard = () => {
    // Enhanced example data for demonstration
    const exampleReport = {
      stats: {
        period: {
          daysWorked: 22,
          attendanceRate: 92,
          leaveDays: 2,
          totalDays: 24,
          lateArrivals: 3,
          earlyDepartures: 1,
          overtimeHours: 12
        },
        work: {
          totalWorkHours: 176,
          averageWorkHours: 8.0,
          productiveHours: 158,
          breakTime: 18
        },
        breaks: {
          totalBreaks: 44,
          averageBreakDuration: 15
        },
        performance: {
          punctualityScore: 87,
          efficiencyScore: 90,
          consistencyScore: 88
        }
      }
    };

    // Use example data if no report data exists
    const currentReport = report || exampleReport;

    return (
      <View style={styles.enhancedStatsCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.enhancedCardTitle}>Attendance Summary</Text>
          <Text style={styles.cardSubtitle}>Jan 19-25, 2026</Text>
        </View>
        
        {/* Primary Stats Row */}
        <View style={styles.primaryStatsRow}>
          <View style={styles.primaryStatItem}>
            <View style={styles.primaryStatIcon}>
              <Ionicons name="calendar" size={24} color="#667eea" />
            </View>
            <Text style={styles.primaryStatValue}>
              {currentReport.stats.period.daysWorked}
            </Text>
            <Text style={styles.primaryStatLabel}>Days Worked</Text>
            <Text style={styles.primaryStatSubtext}>of {currentReport.stats.period.totalDays || 24} days</Text>
          </View>
          <View style={styles.primaryStatItem}>
            <View style={styles.primaryStatIcon}>
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            </View>
            <Text style={styles.primaryStatValue}>
              {currentReport.stats.period.attendanceRate}%
            </Text>
            <Text style={styles.primaryStatLabel}>Attendance Rate</Text>
            <Text style={styles.primaryStatSubtext}>Excellent</Text>
          </View>
        </View>

        {/* Secondary Stats Grid - First Row */}
        <View style={styles.enhancedStatsGrid}>
          <View style={styles.enhancedStatItem}>
            <View style={styles.statIconContainer}>
              <Ionicons name="time-outline" size={20} color="#667eea" />
            </View>
            <Text style={styles.statValue}>{currentReport.stats.work.totalWorkHours}h</Text>
            <Text style={styles.statLabel}>Total Hours</Text>
            <Text style={styles.statSubtext}>+{currentReport.stats.period.overtimeHours || 12}h overtime</Text>
          </View>
          
          <View style={styles.enhancedStatItem}>
            <View style={styles.statIconContainer}>
              <Ionicons name="speedometer-outline" size={20} color="#FF9800" />
            </View>
            <Text style={styles.statValue}>{currentReport.stats.work.averageWorkHours}h</Text>
            <Text style={styles.statLabel}>Avg Hours/Day</Text>
            <Text style={styles.statSubtext}>{currentReport.stats.work.productiveHours || 158}h productive</Text>
          </View>
          
          <View style={styles.enhancedStatItem}>
            <View style={styles.statIconContainer}>
              <Ionicons name="bed-outline" size={20} color="#9C27B0" />
            </View>
            <Text style={styles.statValue}>{currentReport.stats.period.leaveDays || 0}</Text>
            <Text style={styles.statLabel}>Leave Days</Text>
            <Text style={styles.statSubtext}>2 sick, 0 vacation</Text>
          </View>
          
          <View style={styles.enhancedStatItem}>
            <View style={styles.statIconContainer}>
              <Ionicons name="cafe-outline" size={20} color="#F44336" />
            </View>
            <Text style={styles.statValue}>{currentReport.stats.breaks.totalBreaks}</Text>
            <Text style={styles.statLabel}>Total Breaks</Text>
            <Text style={styles.statSubtext}>{currentReport.stats.breaks.averageBreakDuration || 15}min avg</Text>
          </View>
        </View>

        {/* Additional Stats Row */}
        <View style={styles.additionalStatsRow}>
          <View style={styles.additionalStatItem}>
            <View style={styles.additionalStatIcon}>
              <Ionicons name="alarm-outline" size={18} color="#FF5722" />
            </View>
            <View style={styles.additionalStatContent}>
              <Text style={styles.additionalStatValue}>{currentReport.stats.period.lateArrivals || 3}</Text>
              <Text style={styles.additionalStatLabel}>Late Arrivals</Text>
            </View>
          </View>
          
          <View style={styles.additionalStatItem}>
            <View style={styles.additionalStatIcon}>
              <Ionicons name="log-out-outline" size={18} color="#FF9800" />
            </View>
            <View style={styles.additionalStatContent}>
              <Text style={styles.additionalStatValue}>{currentReport.stats.period.earlyDepartures || 1}</Text>
              <Text style={styles.additionalStatLabel}>Early Departures</Text>
            </View>
          </View>
          
          <View style={styles.additionalStatItem}>
            <View style={styles.additionalStatIcon}>
              <Ionicons name="trophy-outline" size={18} color="#4CAF50" />
            </View>
            <View style={styles.additionalStatContent}>
              <Text style={styles.additionalStatValue}>{currentReport.stats?.performance?.punctualityScore || 87}%</Text>
              <Text style={styles.additionalStatLabel}>Punctuality</Text>
            </View>
          </View>
          
          <View style={styles.additionalStatItem}>
            <View style={styles.additionalStatIcon}>
              <Ionicons name="trending-up-outline" size={18} color="#2196F3" />
            </View>
            <View style={styles.additionalStatContent}>
              <Text style={styles.additionalStatValue}>{currentReport.stats?.performance?.efficiencyScore || 90}%</Text>
              <Text style={styles.additionalStatLabel}>Efficiency</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderAttendanceHealthSummary = () => {
    // Example data for demonstration
    const exampleReport = {
      attendanceRate: 92,
      avgDailyHours: 8.0,
      consistencyScore: 88,
      absenteeismRate: 8
    };

    // Use example data if no report data exists
    const currentReport = report || exampleReport;
    const attendanceRate = currentReport.attendanceRate || 85;
    const avgDailyHours = currentReport.avgDailyHours || 7.5;
    const consistencyScore = currentReport.consistencyScore || 75;
    const absenteeismRate = currentReport.absenteeismRate || 15;

    const getHealthColor = (value, thresholds) => {
      if (value >= thresholds.good) return '#4CAF50'; // Green
      if (value >= thresholds.average) return '#FF9800'; // Yellow/Orange
      return '#FF5722'; // Red
    };

    const getHealthLabel = (value, thresholds) => {
      if (value >= thresholds.good) return 'Excellent';
      if (value >= thresholds.average) return 'Average';
      return 'Needs Improvement';
    };

    return (
      <View style={styles.attendanceHealthCard}>
        <Text style={styles.healthCardTitle}>🏥 Attendance Health Summary</Text>
        
        <View style={styles.healthMetricsGrid}>
          {/* Attendance Rate */}
          <View style={styles.healthMetric}>
            <View style={styles.circularProgress}>
              <View style={[
                styles.progressRing,
                { borderColor: getHealthColor(attendanceRate, { good: 90, average: 75 }) }
              ]}>
                <Text style={[
                  styles.progressText,
                  { color: getHealthColor(attendanceRate, { good: 90, average: 75 }) }
                ]}>
                  {attendanceRate}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricLabel}>✅ Attendance Rate</Text>
            <Text style={[
              styles.metricValue,
              { color: getHealthColor(attendanceRate, { good: 90, average: 75 }) }
            ]}>
              {getHealthLabel(attendanceRate, { good: 90, average: 75 })}
            </Text>
            <Text style={styles.metricInsight}>
              {attendanceRate < 75 ? '⚠️ Attendance below target' : '✓ Good attendance'}
            </Text>
          </View>

          {/* Avg Daily Hours */}
          <View style={styles.healthMetric}>
            <View style={styles.circularProgress}>
              <View style={[
                styles.progressRing,
                { borderColor: getHealthColor(avgDailyHours, { good: 8, average: 6 }) }
              ]}>
                <Text style={[
                  styles.progressText,
                  { color: getHealthColor(avgDailyHours, { good: 8, average: 6 }) }
                ]}>
                  {avgDailyHours}h
                </Text>
              </View>
            </View>
            <Text style={styles.metricLabel}>⏱ Avg Daily Hours</Text>
            <Text style={[
              styles.metricValue,
              { color: getHealthColor(avgDailyHours, { good: 8, average: 6 }) }
            ]}>
              {getHealthLabel(avgDailyHours, { good: 8, average: 6 })}
            </Text>
            <Text style={styles.metricInsight}>
              {avgDailyHours < 6 ? '⚠️ Below expected hours' : '✓ Good work hours'}
            </Text>
          </View>

          {/* Consistency Score */}
          <View style={styles.healthMetric}>
            <View style={styles.circularProgress}>
              <View style={[
                styles.progressRing,
                { borderColor: getHealthColor(consistencyScore, { good: 85, average: 70 }) }
              ]}>
                <Text style={[
                  styles.progressText,
                  { color: getHealthColor(consistencyScore, { good: 85, average: 70 }) }
                ]}>
                  {consistencyScore}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricLabel}>📊 Consistency Score</Text>
            <Text style={[
              styles.metricValue,
              { color: getHealthColor(consistencyScore, { good: 85, average: 70 }) }
            ]}>
              {getHealthLabel(consistencyScore, { good: 85, average: 70 })}
            </Text>
            <Text style={styles.metricInsight}>
              {consistencyScore < 70 ? '⚠️ Irregular patterns' : '✓ Consistent schedule'}
            </Text>
          </View>

          {/* Absenteeism Rate */}
          <View style={styles.healthMetric}>
            <View style={styles.circularProgress}>
              <View style={[
                styles.progressRing,
                { borderColor: absenteeismRate <= 10 ? '#4CAF50' : absenteeismRate <= 20 ? '#FF9800' : '#FF5722' }
              ]}>
                <Text style={[
                  styles.progressText,
                  { color: absenteeismRate <= 10 ? '#4CAF50' : absenteeismRate <= 20 ? '#FF9800' : '#FF5722' }
                ]}>
                  {absenteeismRate}%
                </Text>
              </View>
            </View>
            <Text style={styles.metricLabel}>🚫 Absenteeism</Text>
            <Text style={[
              styles.metricValue,
              { color: absenteeismRate <= 10 ? '#4CAF50' : absenteeismRate <= 20 ? '#FF9800' : '#FF5722' }
            ]}>
              {absenteeismRate <= 10 ? 'Excellent' : absenteeismRate <= 20 ? 'Average' : 'High'}
            </Text>
            <Text style={styles.metricInsight}>
              {absenteeismRate > 20 ? '⚠️ High absenteeism' : '✓ Acceptable level'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderAttendanceRecords = () => {
    console.log('📋 Rendering attendance records:', {
      hasReport: !!report,
      hasData: !!(report && report.attendanceData),
      dataLength: report?.attendanceData?.length || 0,
      data: report?.attendanceData
    });
    
    // Dummy attendance data for demonstration
    const dummyAttendanceData = [
      {
        id: '1',
        date: '2026-01-20',
        type: 'auto',
        totalHours: 8.5,
        checkIn: {
          timestamp: '2026-01-20T08:45:00',
          office: { name: 'Main Office' },
          locationName: 'Main Office'
        },
        checkOut: {
          timestamp: '2026-01-20T17:15:00'
        }
      },
      {
        id: '2',
        date: '2026-01-21',
        type: 'auto',
        totalHours: 7.8,
        checkIn: {
          timestamp: '2026-01-21T09:05:00',
          office: { name: 'Main Office' },
          locationName: 'Main Office'
        },
        checkOut: {
          timestamp: '2026-01-21T16:51:00'
        }
      },
      {
        id: '3',
        date: '2026-01-22',
        type: 'manual',
        totalHours: 8.2,
        checkIn: {
          timestamp: '2026-01-22T08:30:00',
          office: { name: 'Remote Office' },
          locationName: 'Home Office'
        },
        checkOut: {
          timestamp: '2026-01-22T16:42:00'
        }
      },
      {
        id: '4',
        date: '2026-01-23',
        type: 'auto',
        totalHours: 9.1,
        checkIn: {
          timestamp: '2026-01-23T08:15:00',
          office: { name: 'Main Office' },
          locationName: 'Main Office'
        },
        checkOut: {
          timestamp: '2026-01-23T17:21:00'
        }
      },
      {
        id: '5',
        date: '2026-01-24',
        type: 'auto',
        totalHours: 7.5,
        checkIn: {
          timestamp: '2026-01-24T08:50:00',
          office: { name: 'Main Office' },
          locationName: 'Main Office'
        },
        checkOut: {
          timestamp: '2026-01-24T16:20:00'
        }
      }
    ];

    // Use dummy data if no real attendance data exists
    const attendanceData = (report && report.attendanceData && report.attendanceData.length > 0) 
      ? report.attendanceData 
      : dummyAttendanceData;

    return (
      <View style={styles.recordsCard}>
        <Text style={styles.cardTitle}>📋 Detailed Attendance Records</Text>
        
        <ScrollView style={styles.recordsContainer} showsVerticalScrollIndicator={false}>
          {attendanceData.map((record, index) => (
            <View key={record.id} style={styles.recordItem}>
              <View style={styles.recordHeader}>
                <View style={styles.recordDate}>
                  <Text style={styles.recordDateText}>
                    {new Date(record.date).toLocaleDateString('en-US', { 
                      weekday: 'short', 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </Text>
                  <Text style={styles.recordDayText}>
                    {new Date(record.date).toLocaleDateString('en-US', { weekday: 'long' })}
                  </Text>
                </View>
                <View style={styles.recordStatus}>
                  <View style={[
                    styles.statusBadge,
                    { backgroundColor: record.type === 'auto' ? '#4CAF50' : '#2196F3' }
                  ]}>
                    <Text style={styles.statusText}>
                      {record.type === 'auto' ? 'Auto' : 'Manual'}
                    </Text>
                  </View>
                  <Text style={styles.recordHours}>
                    {record.totalHours?.toFixed(1) || '0.0'} hrs
                  </Text>
                </View>
              </View>
              
              <View style={styles.recordDetails}>
                <View style={styles.timeRow}>
                  <View style={styles.timeDetail}>
                    <Ionicons name="log-in-outline" size={14} color="#4CAF50" />
                    <Text style={styles.timeLabel}>In:</Text>
                    <Text style={styles.timeValue}>
                      {new Date(record.checkIn.timestamp).toLocaleTimeString('en-US', { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </Text>
                  </View>
                  
                  {record.checkOut && (
                    <View style={styles.timeDetail}>
                      <Ionicons name="log-out-outline" size={14} color="#FF9800" />
                      <Text style={styles.timeLabel}>Out:</Text>
                      <Text style={styles.timeValue}>
                        {new Date(record.checkOut.timestamp).toLocaleTimeString('en-US', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </Text>
                    </View>
                  )}
                </View>
                
                <View style={styles.locationDetail}>
                  <Ionicons name="location-outline" size={14} color="#667eea" />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {record.checkIn.office?.name || record.checkIn.locationName || 'Unknown Location'}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderBreakStats = () => {
    // Example break stats for demonstration
    const exampleBreakStats = {
      totalBreaks: 44,
      totalBreakTime: 660, // 11 hours in minutes
      averageBreakTime: 15
    };

    const breakStats = (report && report.stats && report.stats.breaks)
      ? report.stats.breaks
      : exampleBreakStats;

    if (!breakStats) return null;

    return (
      <View style={styles.breakStatsCard}>
        <Text style={styles.cardTitle}>Break Analysis</Text>
        <View style={styles.breakStatsContent}>
          <View style={styles.breakStatItem}>
            <Ionicons name="pause-circle" size={24} color="#FF9800" />
            <View style={styles.breakStatDetails}>
              <Text style={styles.breakStatValue}>{breakStats.totalBreaks}</Text>
              <Text style={styles.breakStatLabel}>Total Breaks</Text>
            </View>
          </View>
          <View style={styles.breakStatItem}>
            <Ionicons name="time-outline" size={24} color="#FF9800" />
            <View style={styles.breakStatDetails}>
              <Text style={styles.breakStatValue}>{`${breakStats.totalBreakTime}m`}</Text>
              <Text style={styles.breakStatLabel}>Total Break Time</Text>
            </View>
          </View>
          <View style={styles.breakStatItem}>
            <Ionicons name="trending-up" size={24} color="#FF9800" />
            <View style={styles.breakStatDetails}>
              <Text style={styles.breakStatValue}>{`${breakStats.averageBreakTime}m`}</Text>
              <Text style={styles.breakStatLabel}>Avg Break Time</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderInsights = () => {
    // Example insights for demonstration
    const exampleInsights = [
      {
        type: 'positive',
        title: 'Great Attendance Consistency',
        message: 'You have maintained excellent attendance this week with 92% rate.'
      },
      {
        type: 'warning',
        title: 'Consider Early Check-ins',
        message: 'A few late arrivals this week. Try to check in before 9:00 AM.'
      },
      {
        type: 'info',
        title: 'Productivity Tip',
        message: 'Your most productive hours are in the morning. Schedule important tasks then.'
      }
    ];

    const insights = (report && report.insights && report.insights.length > 0) 
      ? report.insights 
      : exampleInsights;

    if (!insights || insights.length === 0) return null;

    return (
      <View style={styles.insightsCard}>
        <Text style={styles.cardTitle}>Insights & Recommendations</Text>
        {insights.map((insight, index) => (
          <View key={`insight-${insight.type}-${index}`} style={styles.insightItem}>
            <Ionicons 
              name={getInsightIcon(insight.type)} 
              size={20} 
              color={getInsightColor(insight.type)} 
            />
            <View style={styles.insightContent}>
              <Text style={styles.insightTitle}>{insight.title}</Text>
              <Text style={styles.insightMessage}>{insight.message}</Text>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderChartData = () => {
    // Example chart data for demonstration
    const exampleChartData = [
      { date: '2026-01-19', label: 'Mon', hours: 8.5 },
      { date: '2026-01-20', label: 'Tue', hours: 7.8 },
      { date: '2026-01-21', label: 'Wed', hours: 8.2 },
      { date: '2026-01-22', label: 'Thu', hours: 9.1 },
      { date: '2026-01-23', label: 'Fri', hours: 7.5 },
      { date: '2026-01-24', label: 'Sat', hours: 0 },
      { date: '2026-01-25', label: 'Sun', hours: 0 }
    ];

    const dailyWorkHours = (report && report.charts && report.charts.dailyWorkHours && report.charts.dailyWorkHours.length > 0)
      ? report.charts.dailyWorkHours
      : exampleChartData;

    if (!dailyWorkHours || dailyWorkHours.length === 0) return null;

    return (
      <View style={styles.chartsCard}>
        <Text style={styles.cardTitle}>Work Hours Analysis</Text>
        <View style={styles.chartSection}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Daily Work Hours</Text>
            <View style={styles.currentDayIndicator}>
              <Text style={styles.currentDayText}>Today: {currentDay}</Text>
            </View>
          </View>
          <View style={styles.barChart}>
            {dailyWorkHours.map((day, index) => {
              const dayOfWeek = new Date(day.date).toLocaleDateString('en-US', { weekday: 'long' });
              const isToday = dayOfWeek === currentDay;
              const workingStatus = getWorkingHoursStatus(day.hours);
              const itemKey = 'daily-hours-' + day.label + '-' + index;
              
              return (
                <View key={itemKey} style={styles.barContainer}>
                  <View style={styles.barWrapper}>
                    <View 
                      style={[
                        styles.bar,
                        { 
                          backgroundColor: isToday ? workingStatus.color : 
                                         (day.hours >= 7 ? '#4CAF50' : 
                                         (day.hours >= 6 ? '#8BC34A' : 
                                         (day.hours >= 4 ? '#FF9800' : '#FF5722'))),
                          height: Math.max(20, (day.hours / 12) * 100),
                          borderWidth: isToday ? 3 : 0,
                          borderColor: isToday ? workingStatus.color : 'transparent'
                        }
                      ]} 
                    />
                    <Text style={[styles.barValue, { color: isToday ? workingStatus.color : '#666' }]}>
                      {`${day.hours}h`}
                    </Text>
                    <Text style={[
                      styles.barStatusLabel, 
                      { 
                        color: isToday ? workingStatus.color : 
                               (day.hours >= 7 ? '#4CAF50' : 
                               (day.hours >= 6 ? '#8BC34A' : 
                               (day.hours >= 4 ? '#FF9800' : '#FF5722')))
                      }
                    ]}>
                      {isToday ? workingStatus.label : 
                             (day.hours >= 7 ? 'Optimal' : 
                             (day.hours >= 6 ? 'Good' : 
                             (day.hours >= 4 ? 'Fair' : 'Insufficient')))}
                    </Text>
                  </View>
                  <Text style={styles.barLabel}>
                    {day.label}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
              <Text style={styles.legendText}>Optimal (7-9h)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#8BC34A' }]} />
              <Text style={styles.legendText}>Good (6-7h)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} />
              <Text style={styles.legendText}>Fair (4-6h)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FF5722' }]} />
              <Text style={styles.legendText}>Insufficient (&lt;4h)</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
        <Text style={styles.loadingText}>Loading report data...</Text>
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
      {/* Clean Header */}
      <View style={styles.cleanHeader}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>
            {teammate ? `${teammate.name}'s Report` : 'Attendance Report'}
          </Text>
          <Text style={styles.headerDate}>{getDateRangeText()}</Text>
        </View>
        
        <View style={styles.headerBottom}>
          <View style={styles.dateFilterContainer}>
            <TouchableOpacity 
              style={[styles.dateFilterButton, selectedTimeRange === 'week' && styles.activeDateFilter]}
              onPress={() => setSelectedTimeRange('week')}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateFilterText, selectedTimeRange === 'week' && styles.activeDateFilterText]}>Week</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.dateFilterButton, selectedTimeRange === 'month' && styles.activeDateFilter]}
              onPress={() => setSelectedTimeRange('month')}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateFilterText, selectedTimeRange === 'month' && styles.activeDateFilterText]}>Month</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.dateFilterButton, selectedTimeRange === 'quarter' && styles.activeDateFilter]}
              onPress={() => setSelectedTimeRange('quarter')}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateFilterText, selectedTimeRange === 'quarter' && styles.activeDateFilterText]}>Quarter</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.dateFilterButton, selectedTimeRange === 'custom' && styles.activeDateFilter]}
              onPress={() => {
                setSelectedTimeRange('custom');
                setShowDateRangePicker(true);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateFilterText, selectedTimeRange === 'custom' && styles.activeDateFilterText]}>Custom</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.headerRight}>
            <TouchableOpacity 
              style={styles.generateDataButton} 
              onPress={generateDummyDataForReports}
            >
              <Ionicons name="add-circle" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.liveToggleButton} onPress={() => setLiveStatus(!liveStatus)}>
              <View style={[styles.statusDot, liveStatus ? styles.statusDotLive : styles.statusDotOffline]} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {showComparativeView ? (
        <>
          {loadingComparative ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#667eea" />
              <Text style={styles.loadingText}>Loading comparative analysis...</Text>
            </View>
          ) : (
            <ComparativeAnalytics 
              comparativeReport={comparativeReport}
              onPeriodSelect={handleComparativePeriodSelect}
            />
          )}
        </>
      ) : (
        <>
          {/* Key Statistics */}
          {renderStatsCard()}

          {/* Metrics Overview */}
          {renderMetricsOverview()}

          {/* Insights Footer */}
          {renderAttendanceHealthSummary()}

          {/* Performance Charts Section */}
          <View style={styles.chartsSection}>
            <Text style={styles.sectionTitle}>📈 Performance Analytics</Text>
            
            {/* Charts */}
            {renderChartData()}
            
            {/* Enhanced Charts */}
            {renderEnhancedCharts()}
          </View>

          {/* Detailed Attendance Records */}
          {renderAttendanceRecords()}

          {/* Insights & Recommendations */}
          {renderInsights()}

          {/* Break Analytics */}
          {renderBreakStats()}

          {/* Export Section */}
          <View style={styles.enhancedExportSection}>
            <TouchableOpacity
              style={styles.exportToggleButton}
              onPress={() => setShowExportOptions(!showExportOptions)}
              activeOpacity={0.8}
            >
              <Ionicons name="download" size={20} color="#fff" />
              <Text style={styles.exportToggleText}>
                {showExportOptions ? 'Hide Options' : 'Export Report'}
              </Text>
              <Ionicons 
                name={showExportOptions ? "chevron-up" : "chevron-down"} 
                size={16} 
                color="#fff" 
                style={styles.exportToggleIcon}
              />
            </TouchableOpacity>
            
            {showExportOptions && (
              <View style={styles.inlineExportOptions}>
                {exportService.getSupportedFormats().map((format) => (
                  <TouchableOpacity
                    key={format}
                    style={styles.inlineExportOption}
                    onPress={() => handleExport(format)}
                    disabled={exporting}
                    activeOpacity={0.8}
                  >
                    <View style={styles.inlineExportIcon}>
                      <Ionicons 
                        name={format === 'pdf' ? 'document-text' : format === 'excel' ? 'grid' : 'document'} 
                        size={18} 
                        color="#4ECDC4" 
                      />
                    </View>
                    <Text style={styles.inlineExportText}>{format.toUpperCase()}</Text>
                    {exporting && (
                      <ActivityIndicator size="small" color="#4ECDC4" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Live Indicator */}
          <LiveIndicator 
            onToggle={handleRealtimeToggle}
            showStatus={true}
            showControls={true}
            style={styles.liveIndicator}
          />
        </>
      )}

      {/* Date Range Picker Modal */}
      <DateRangePicker
        visible={showDateRangePicker}
        onClose={() => setShowDateRangePicker(false)}
        onApply={handleDateRangeApply}
        initialStartDate={customStartDate || new Date()}
        initialEndDate={customEndDate || new Date()}
        title="Select Custom Date Range"
      />
    </ScrollView>
  );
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
    headerTitle: {
      fontSize: 28,
      fontWeight: 'bold',
      color: '#fff',
      marginBottom: 5,
    },
    headerSubtitle: {
      fontSize: 16,
      color: '#fff',
      opacity: 0.9,
    },
    periodSelector: {
      flexDirection: 'row',
      margin: 20,
      backgroundColor: '#ffffff',
      borderRadius: 12,
      padding: 4,
    },
    enhancedPeriodSelector: {
      margin: 20,
      backgroundColor: '#ffffff',
      borderRadius: 12,
      padding: 4,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    periodTabsContainer: {
      flexDirection: 'row',
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: '#f8f9fa',
      padding: 2,
    },
    enhancedPeriodButton: {
      flex: 1,
      backgroundColor: 'transparent',
      borderRadius: 10,
      marginHorizontal: 2,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    activeEnhancedPeriodButton: {
      backgroundColor: 'linear-gradient(135deg, #FF6B6B 0%, #4ECDC4 100%)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
      elevation: 3,
      shadowColor: '#FF6B6B',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.4,
      shadowRadius: 4,
    },
    firstPeriodButton: {
      borderTopLeftRadius: 10,
      borderBottomLeftRadius: 10,
    },
    lastPeriodButton: {
      borderTopRightRadius: 10,
      borderBottomRightRadius: 10,
    },
    periodButtonContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    enhancedPeriodButtonText: {
      fontSize: 13,
      color: '#FF6B6B',
      fontWeight: '600',
      marginLeft: 6,
    },
    activeEnhancedPeriodButtonText: {
      color: '#ffffff',
      fontWeight: '700',
    },
    periodButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: 8,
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
      borderRadius: 20,
      padding: 24,
      elevation: 8,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(102, 126, 234, 0.1)',
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    enhancedCardTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: '#2c3e50',
      letterSpacing: -0.5,
    },
    cardBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(102, 126, 234, 0.1)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(102, 126, 234, 0.3)',
    },
    cardBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#667eea',
      marginLeft: 4,
    },
    primaryStatItemBlue: {
      backgroundColor: 'linear-gradient(135deg, #4ECDC4 0%, #44A08D 100%)',
    },
    primaryStatItemGreen: {
      backgroundColor: 'linear-gradient(135deg, #FF6B6B 0%, #FF8E53 100%)',
    },
    primaryStatIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    enhancedStatsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    enhancedStatItem: {
      width: '48%',
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      borderWidth: 1,
      borderColor: 'rgba(0, 0, 0, 0.05)',
    },
    statIconContainerBlue: {
      backgroundColor: '#4ECDC4',
    },
    statIconContainerOrange: {
      backgroundColor: '#FF6B6B',
    },
    statIconContainerPurple: {
      backgroundColor: '#9C27B0',
    },
    statIconContainerRed: {
      backgroundColor: '#FF8E53',
    },
    enhancedStatCard: {
      backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      elevation: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
    },
    cardTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 15,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    statItem: {
      width: '48%',
      alignItems: 'center',
      marginBottom: 15,
    },
    statValue: {
      fontSize: 24,
      fontWeight: 'bold',
      color: '#667eea',
    },
    statLabel: {
      fontSize: 14,
      color: '#333333',
      marginTop: 5,
      textAlign: 'center',
    },
    productivityCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    productivityContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    productivityScore: {
      flexDirection: 'row',
      alignItems: 'baseline',
    },
    scoreValue: {
      fontSize: 48,
      fontWeight: 'bold',
      color: '#667eea',
    },
    scoreLabel: {
      fontSize: 18,
      color: '#666',
      marginLeft: 4,
    },
    productivityLevel: {
      alignItems: 'flex-end',
      flex: 1,
    },
    levelText: {
      fontSize: 16,
      fontWeight: '600',
      marginBottom: 8,
    },
    levelBar: {
      height: 4,
      borderRadius: 2,
      width: '100%',
    },
    breakStatsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    breakStatsContent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    breakStatItem: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    breakStatDetails: {
      marginLeft: 12,
    },
    breakStatValue: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#333333',
    },
    breakStatLabel: {
      fontSize: 12,
      color: '#666',
      marginTop: 2,
    },
    noDataCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 40,
      alignItems: 'center',
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    noDataTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#666',
      marginTop: 12,
      marginBottom: 4,
    },
    noDataText: {
      fontSize: 14,
      color: '#999',
      textAlign: 'center',
      lineHeight: 20,
    },
    recordsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    recordsContainer: {
      maxHeight: 500,
      marginTop: 15,
    },
    recordItem: {
      backgroundColor: '#f8f9fa',
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderLeftWidth: 4,
      borderLeftColor: '#667eea',
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
    },
    recordHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 12,
    },
    recordDate: {
      flex: 1,
    },
    recordDateText: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333',
      marginBottom: 2,
    },
    recordDayText: {
      fontSize: 12,
      color: '#666',
    },
    recordStatus: {
      alignItems: 'flex-end',
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginBottom: 4,
    },
    statusText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#fff',
    },
    recordHours: {
      fontSize: 14,
      fontWeight: '600',
      color: '#667eea',
    },
    recordDetails: {
      gap: 8,
    },
    timeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 16,
    },
    timeDetail: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    timeLabel: {
      fontSize: 13,
      color: '#666',
      minWidth: 30,
      fontWeight: '500',
    },
    timeValue: {
      fontSize: 13,
      fontWeight: '600',
      color: '#333',
      flex: 1,
    },
    locationDetail: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 4,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: '#e9ecef',
    },
    locationText: {
      fontSize: 12,
      color: '#666',
      flex: 1,
    },
    trendsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 8,
      padding: 16,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    trendsTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 12,
    },
    chartContainer: {
      marginBottom: 16,
    },
    chartTitle: {
      fontSize: 14,
      fontWeight: '500',
      color: '#666',
      marginBottom: 8,
    },
    chartBars: {
      flexDirection: 'row',
      height: 100,
      alignItems: 'flex-end',
    },
    chartBarContainer: {
      flex: 1,
      alignItems: 'center',
      marginRight: 8,
    },
    chartBar: {
      width: '100%',
      height: 80,
      backgroundColor: '#f8f9fa',
      borderRadius: 4,
    },
    chartDayLabel: {
      position: 'absolute',
      top: -16,
      fontSize: 10,
      fontWeight: '500',
      color: '#666',
    },
    dayText: {
      fontSize: 10,
      color: '#666',
    },
    chartBarFill: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      width: '100%',
      backgroundColor: '#667eea',
      borderTopLeftRadius: 4,
      borderTopRightRadius: 4,
    },
    hoursText: {
      position: 'absolute',
      bottom: -20,
      fontSize: 10,
      fontWeight: '500',
      color: '#667eea',
    },
    statCardsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    statCard: {
      width: 160,
      backgroundColor: '#f8f9fa',
      borderRadius: 6,
      padding: 12,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    statCardTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 4,
    },
    statCardValue: {
      fontSize: 18,
      fontWeight: '700',
      color: '#2c3e50',
    },
    statCardLabel: {
      fontSize: 10,
      color: '#666',
      fontStyle: 'italic',
    },
    breakIconsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginBottom: 6,
    },
    breakIconText: {
      fontSize: 9,
      color: '#667eea',
      textAlign: 'center',
    },
    keyStatsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    keyStatItem: {
      alignItems: 'center',
      flex: 1,
    },
    keyStatCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#667eea',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 6,
    },
    keyStatValue: {
      fontSize: 14,
      fontWeight: '700',
      color: '#fff',
    },
    keyStatLabel: {
      fontSize: 9,
      color: '#fff',
      textAlign: 'center',
    },
    keyStatDonut: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 2,
      borderColor: '#667eea',
    },
    metricsOverviewCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 8,
      padding: 16,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    metricsTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 16,
      textAlign: 'center',
    },
    kpiChartsContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginBottom: 16,
    },
    kpiChart: {
      alignItems: 'center',
      flex: 1,
    },
    gaugeContainer: {
      alignItems: 'center',
      marginBottom: 8,
    },
    gaugeBackground: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: '#f8f9fa',
      borderWidth: 2,
      borderColor: '#e0e0e0',
      justifyContent: 'center',
      alignItems: 'center',
    },
    gaugeFill: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      width: '100%',
      height: '25%',
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
    },
    gaugeText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#2c3e50',
    },
    gaugeLabel: {
      fontSize: 12,
      color: '#666',
      marginTop: 6,
    },
    kpiLegend: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 16,
      marginTop: 12,
    },
    legendItem: {
      alignItems: 'center',
      flexDirection: 'row',
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: 6,
    },
    legendText: {
      fontSize: 11,
      color: '#666',
    },
    chartsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    chartSection: {
      marginBottom: 20,
    },
    chartHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    chartTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333333',
    },
    currentDayIndicator: {
      backgroundColor: '#667eea20',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    currentDayText: {
      fontSize: 12,
      color: '#667eea',
      fontWeight: '500',
    },
    barChart: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      height: 150,
      marginBottom: 20,
    },
    barContainer: {
      flex: 1,
      alignItems: 'center',
    },
    barWrapper: {
      alignItems: 'center',
      flex: 1,
    },
    bar: {
      width: 20,
      borderRadius: 10,
      marginBottom: 8,
    },
    barValue: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 4,
    },
    barStatusLabel: {
      fontSize: 10,
      marginBottom: 4,
    },
    barLabel: {
      fontSize: 12,
      color: '#666',
    },
    legendItems: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 8,
      marginVertical: 4,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
    legendText: {
      fontSize: 12,
      color: '#666',
    },
    exportCard: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    exportButton: {
      backgroundColor: '#667eea',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 16,
      borderRadius: 12,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    exportButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 8,
    },
    exportOptionsModal: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
    },
    exportOptionsContent: {
      backgroundColor: '#ffffff',
      borderRadius: 15,
      padding: 20,
      margin: 20,
      width: '90%',
      maxWidth: 400,
    },
    exportOptionsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 15,
    },
    exportOptionsTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#333333',
    },
    exportOptionsSubtitle: {
      fontSize: 14,
      color: '#666',
      marginBottom: 20,
    },
    exportOptionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 15,
      borderRadius: 10,
      backgroundColor: '#f8f9fa',
      marginBottom: 10,
    },
    exportOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#667eea20',
      justifyContent: 'center',
      alignItems: 'center',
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
    },
    enhancedChartsContainer: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 15,
    },
    headerActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20,
    },
    headerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
    },
    headerButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '500',
      marginLeft: 4,
    },
    realtimeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(76, 175, 80, 0.2)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginTop: 10,
      alignSelf: 'flex-start',
    },
    realtimeBadgeText: {
      color: '#4CAF50',
      fontSize: 12,
      fontWeight: '500',
      marginLeft: 4,
    },
    liveIndicator: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    primaryStatsRow: {
      flexDirection: 'row',
      marginBottom: 20,
    },
    primaryStatItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      padding: 15,
      borderRadius: 12,
      marginRight: 10,
    },
    primaryStatValue: {
      fontSize: 24,
      fontWeight: 'bold',
      marginLeft: 12,
    },
    primaryStatLabel: {
      fontSize: 12,
      marginLeft: 12,
      marginTop: 2,
    },
    statIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#667eea20',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    performanceIndicators: {
      marginTop: 20,
    },
    performanceTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 15,
    },
    indicatorRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    indicator: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    indicatorDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 8,
    },
    indicatorLabel: {
      fontSize: 12,
      color: '#666',
      flex: 1,
    },
    customRangeButton: {
      borderColor: '#667eea',
      borderWidth: 1,
    },
    insightsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 15,
      padding: 20,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    insightItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 15,
    },
    insightContent: {
      marginLeft: 12,
      flex: 1,
    },
    insightTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 4,
    },
    bar: {
      width: 20,
      backgroundColor: '#667eea',
      borderRadius: 10,
      marginBottom: 8,
    },
    barLabel: {
      fontSize: 12,
      color: '#333333',
      marginBottom: 2,
      fontSize: 14,
      marginTop: 8,
    },
    barValue: {
      fontSize: 10,
      color: '#333333',
    },
    exportCard: {
      backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      marginHorizontal: 20,
      marginBottom: 30,
      borderRadius: 20,
      padding: 24,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    enhancedExportSection: {
      backgroundColor: 'linear-gradient(135deg, #FF6B6B 0%, #4ECDC4 100%)',
      marginHorizontal: 20,
      marginBottom: 30,
      borderRadius: 20,
      padding: 20,
      elevation: 8,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    exportToggleButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingVertical: 16,
      paddingHorizontal: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
    },
    exportToggleText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 8,
      marginRight: 8,
      flex: 1,
      textShadow: '0 1px 2px rgba(0,0,0,0.2)',
    },
    exportToggleIcon: {
      marginLeft: 4,
    },
    inlineExportOptions: {
      marginTop: 16,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: 12,
      padding: 4,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    inlineExportOption: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.15)',
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 8,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    inlineExportIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#ffffff',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
    },
    inlineExportText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#ffffff',
      flex: 1,
    },
    exportButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingVertical: 16,
      paddingHorizontal: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
    },
    exportButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 8,
      textShadow: '0 1px 2px rgba(0,0,0,0.2)',
    },
    primaryStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 24,
    },
    primaryStatItem: {
      flex: 1,
      backgroundColor: 'linear-gradient(135deg, #667eea 0%, #8B5CF6 100%)',
      padding: 20,
      borderRadius: 16,
      alignItems: 'center',
      marginHorizontal: 6,
      elevation: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    primaryStatValue: {
      fontSize: 26,
      fontWeight: 'bold',
      color: '#ffffff',
      marginTop: 8,
      marginBottom: 4,
      textShadow: '0 2px 4px rgba(0,0,0,0.1)',
    },
    primaryStatLabel: {
      fontSize: 13,
      color: 'rgba(255, 255, 255, 0.9)',
      fontWeight: '500',
    },
    statIconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    performanceIndicators: {
      marginTop: 20,
      paddingTop: 16,
    },
    headerContent: {
      flex: 1,
      alignItems: 'center',
    },
    animatedHeaderButton: {
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    pulsingBadge: {
      backgroundColor: 'rgba(76, 175, 80, 0.1)',
      borderWidth: 1,
      borderColor: 'rgba(76, 175, 80, 0.3)',
    },
    performanceTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#333',
      marginBottom: 12,
    },
    indicatorRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    indicator: {
      alignItems: 'center',
      flex: 1,
    },
    indicatorDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      marginBottom: 6,
    },
    indicatorLabel: {
      fontSize: 11,
      color: '#666',
      textAlign: 'center',
      fontWeight: '500',
    },
    currentDayIndicator: {
      backgroundColor: '#e3f2fd',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },
    currentDayText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#1976d2',
    },
    barStatusLabel: {
      fontSize: 10,
      fontWeight: '600',
      marginTop: 4,
      textAlign: 'center',
    },
    legendItems: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: 12,
      marginBottom: 8,
    },
    legendDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      marginRight: 6,
    },
    legendText: {
      fontSize: 12,
      color: '#666',
      fontSize: 14,
    },
    barWrapper: {
      alignItems: 'center',
      flex: 1,
    },
    exportOptionsModal: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
    },
    exportOptionsContent: {
      backgroundColor: '#ffffff',
      borderRadius: 15,
      padding: 20,
      marginHorizontal: 20,
      width: '90%',
      maxWidth: 400,
      elevation: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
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
    headerActions: {
      position: 'absolute',
      top: 60,
      right: 20,
      flexDirection: 'row',
    },
    headerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      marginLeft: 8,
    },
    headerButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '500',
      marginLeft: 6,
    },
    realtimeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(76, 175, 80, 0.2)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginTop: 8,
      alignSelf: 'flex-start',
    },
    realtimeBadgeText: {
      color: '#4CAF50',
      fontSize: 12,
      fontWeight: '500',
      marginLeft: 4,
    },
    liveIndicator: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    enhancedChartsContainer: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '600',
      color: '#333333',
      marginBottom: 15,
    },

    // Smart Header Styles
    mainHeader: {
      alignItems: 'center',
      marginBottom: 24,
      paddingTop: 20,
    },
    mainTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: '#fff',
      marginBottom: 8,
      textAlign: 'center',
    },
    mainSubtitle: {
      fontSize: 14,
      color: '#fff',
      opacity: 0.9,
      textAlign: 'center',
    },
    smartHeader: {
      paddingHorizontal: 20,
      paddingBottom: 20,
    },
    dateRangeSection: {
      marginBottom: 20,
    },
    viewToggleSection: {
      marginBottom: 20,
    },
    liveStatusSection: {
      alignItems: 'center',
    },
    sectionLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: '#fff',
      marginBottom: 8,
      opacity: 0.9,
    },
    timeRangeButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    timeRangeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    activeTimeRangeButton: {
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
    },
    timeRangeButtonText: {
      fontSize: 12,
      color: '#fff',
      fontWeight: '500',
      marginLeft: 4,
    },
    activeTimeRangeButtonText: {
      color: '#667eea',
      fontWeight: '600',
    },
    viewButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    viewButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    activeViewButton: {
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
    },
    viewButtonText: {
      fontSize: 12,
      color: '#fff',
      fontWeight: '500',
      marginLeft: 4,
    },
    activeViewButtonText: {
      color: '#2c3e50',
      fontWeight: '600',
    },
    liveStatusButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    liveStatusOn: {
      backgroundColor: 'rgba(76, 175, 80, 0.3)',
    },
    liveStatusOff: {
      backgroundColor: 'rgba(244, 67, 54, 0.3)',
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
    statusDotOn: {
      backgroundColor: '#4CAF50',
    },
    statusDotOff: {
      backgroundColor: '#F44336',
    },
    liveStatusText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#fff',
    },

    // Attendance Health Summary Styles
    attendanceHealthCard: {
      backgroundColor: 'linear-gradient(135deg, #ffffff 0%, #f8fff8 100%)',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 24,
      padding: 28,
      elevation: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 12,
      borderWidth: 2,
      borderColor: 'rgba(78, 205, 196, 0.2)',
    },
    healthCardTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 20,
      textAlign: 'center',
    },
    healthMetricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    healthMetric: {
      width: '48%',
      alignItems: 'center',
      marginBottom: 20,
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(0, 0, 0, 0.05)',
    },
    circularProgress: {
      width: 60,
      height: 60,
      borderRadius: 30,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    progressRing: {
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 4,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#fff',
    },
    progressText: {
      fontSize: 16,
      fontWeight: '700',
    },
    metricLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: '#666',
      marginBottom: 4,
      textAlign: 'center',
    },
    metricValue: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 4,
      textAlign: 'center',
    },
    metricInsight: {
      fontSize: 10,
      color: '#666',
      textAlign: 'center',
      fontStyle: 'italic',
    },

    // Enhanced Productivity Card Styles
    enhancedProductivityCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 15,
      padding: 16,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    productivityMain: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 24,
    },
    productivityScoreLarge: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginRight: 20,
    },
    scoreValueLarge: {
      fontSize: 48,
      fontWeight: '800',
    },
    scoreLabelLarge: {
      fontSize: 20,
      color: '#666',
      marginLeft: 4,
    },
    productivityDetails: {
      flex: 1,
    },
    productivityLabel: {
      fontSize: 24,
      fontWeight: '700',
      marginBottom: 4,
    },
    productivitySubtitle: {
      fontSize: 14,
      color: '#666',
    },
    productivityBreakdown: {
      borderTopWidth: 1,
      borderTopColor: 'rgba(0, 0, 0, 0.1)',
      paddingTop: 20,
    },
    breakdownTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 16,
    },
    breakdownItem: {
      marginBottom: 12,
    },
    breakdownHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    breakdownLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: '#333',
    },
    breakdownValue: {
      fontSize: 14,
      fontWeight: '600',
      color: '#666',
    },
    breakdownBar: {
      height: 8,
      backgroundColor: 'rgba(0, 0, 0, 0.1)',
      borderRadius: 4,
      overflow: 'hidden',
    },
    breakdownFill: {
      height: '100%',
      borderRadius: 4,
    },

    // Clean Header Styles
    cleanHeader: {
      backgroundColor: '#ffffff',
      paddingVertical: 16,
      paddingHorizontal: 20,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    headerTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: '#2c3e50',
    },
    headerDate: {
      fontSize: 14,
      color: '#666',
      fontWeight: '500',
    },
    headerBottom: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    headerLeft: {
      flex: 1,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 4,
    },
    headerDate: {
      fontSize: 14,
      color: '#666',
      fontWeight: '500',
    },
    headerCenter: {
      flex: 2,
      alignItems: 'center',
    },
    dateFilterContainer: {
      flexDirection: 'row',
      backgroundColor: '#f8f9fa',
      borderRadius: 20,
      padding: 4,
    },
    dateFilterButton: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: 'transparent',
    },
    activeDateFilter: {
      backgroundColor: '#667eea',
    },
    dateFilterText: {
      fontSize: 12,
      fontWeight: '500',
      color: '#666',
    },
    activeDateFilterText: {
      color: '#fff',
      fontWeight: '600',
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    statusIndicator: {
      backgroundColor: '#f8f9fa',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    statusText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#2c3e50',
    },
    liveToggleButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#f8f9fa',
      justifyContent: 'center',
      alignItems: 'center',
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusDotLive: {
      backgroundColor: '#4CAF50',
    },
    statusDotOffline: {
      backgroundColor: '#F44336',
    },

    // Enhanced Stats Grid Styles - Simplified
    enhancedStatsCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 8,
      padding: 20,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    enhancedCardTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#2c3e50',
    },
    cardBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#f0f0f0',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    cardBadgeText: {
      fontSize: 12,
      color: '#2c3e50',
      fontWeight: '500',
      marginLeft: 4,
    },
    primaryStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20,
    },
    primaryStatItem: {
      flex: 1,
      backgroundColor: '#f8f9fa',
      borderRadius: 8,
      padding: 16,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    primaryStatIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#ffffff',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    primaryStatValue: {
      fontSize: 20,
      fontWeight: '700',
      color: '#2c3e50',
    },
    primaryStatLabel: {
      fontSize: 12,
      color: '#666',
      fontWeight: '500',
    },
    statTrend: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#f8f9fa',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 10,
      marginTop: 8,
    },
    trendText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#2c3e50',
      marginLeft: 4,
      padding: 16,
      borderWidth: 1,
      borderColor: '#e0e0e0',
      marginBottom: 12,
    },
    statIconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#ffffff',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
      borderWidth: 1,
      borderColor: '#e0e0e0',
      backgroundColor: 'linear-gradient(135deg, #FF8E53 0%, #FF5722 100%)',
    },
    statValue: {
      fontSize: 20,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 4,
    },
    statLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: '#666',
      marginBottom: 8,
    },
    statMiniProgress: {
      width: '100%',
      height: 4,
      backgroundColor: 'rgba(0, 0, 0, 0.1)',
      borderRadius: 2,
      overflow: 'hidden',
    },
    miniProgressFill: {
      height: '100%',
      borderRadius: 2,
    },
    statsSummaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(78, 205, 196, 0.1)',
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: 'rgba(78, 205, 196, 0.2)',
    },
    summaryItem: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: 'rgba(78, 205, 196, 0.1)',
      borderRadius: 16,
      padding: 12,
    },
    summaryLabel: {
      fontSize: 10,
      fontWeight: '600',
      color: '#666',
      marginBottom: 4,
      textAlign: 'center',
    },
    summaryValue: {
      fontSize: 16,
      fontWeight: '700',
      color: '#2c3e50',
      textAlign: 'center',
    },
    summaryDivider: {
      width: 1,
      height: 32,
      backgroundColor: 'rgba(0, 0, 0, 0.1)',
      marginHorizontal: 16,
    },

    // Charts Section Styles
    chartsSection: {
      marginHorizontal: 20,
      marginBottom: 24,
    },
    sectionTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 20,
      textAlign: 'center',
    },

    // Actionable Insights Styles
    actionableInsightsCard: {
      backgroundColor: 'linear-gradient(135deg, #ffffff 0%, #f8fff8 100%)',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 24,
      padding: 28,
      elevation: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.2,
      shadowRadius: 12,
      borderWidth: 2,
      borderColor: 'rgba(78, 205, 196, 0.2)',
    },
    insightsHeader: {
      marginBottom: 24,
      alignItems: 'center',
    },
    insightsTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 8,
    },
    insightsSubtitle: {
      fontSize: 14,
      color: '#666',
      textAlign: 'center',
    },
    insightsList: {
      gap: 16,
    },
    insightCard: {
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderRadius: 16,
    },
    insightCardTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#2c3e50',
      marginBottom: 4,
    },
    insightDescription: {
      fontSize: 14,
      color: '#666',
      lineHeight: 20,
    },
    actionsSection: {
      borderTopWidth: 1,
      borderTopColor: 'rgba(0, 0, 0, 0.1)',
      paddingTop: 16,
      marginTop: 16,
    },
    actionsTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 12,
    },
    actionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(76, 175, 80, 0.1)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      marginBottom: 8,
    },
    actionText: {
      fontSize: 13,
      fontWeight: '500',
      color: '#2c3e50',
      marginLeft: 8,
    },
    actionText: {
      fontSize: 13,
      fontWeight: '500',
      color: '#2c3e50',
      marginLeft: 4,
    },
    statusAbsent: {
      backgroundColor: '#F44336',
    },
    insightsFooterCard: {
      backgroundColor: '#ffffff',
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 8,
      padding: 16,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    insightsFooterTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 12,
      textAlign: 'center',
    },
    warningCardsContainer: {
      gap: 12,
    },
    warningCard: {
      backgroundColor: '#fff3e0',
      borderRadius: 8,
      padding: 12,
      borderWidth: 1,
      borderColor: '#ffebee',
    },
    warningHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    warningTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: '#e65100',
      flex: 1,
    },
    warningDescription: {
      fontSize: 12,
      color: '#666',
      lineHeight: 18,
      marginBottom: 12,
    },
    tipsContainer: {
      backgroundColor: '#f8f9fa',
      borderRadius: 6,
      padding: 10,
    },
    tipsTitle: {
      fontSize: 12,
      fontWeight: '600',
      color: '#2c3e50',
      marginBottom: 6,
    },
    tipItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },
    tipText: {
      fontSize: 11,
      color: '#666',
      marginLeft: 4,
      flex: 1,
    },
    bottomNavigation: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      backgroundColor: '#fff',
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
      minHeight: 60,
    },
    navItem: {
      alignItems: 'center',
      paddingVertical: 6,
    },
    navText: {
      fontSize: 11,
      fontWeight: '500',
      color: '#667eea',
      marginTop: 4,
    },

    // Additional styles for enhanced Attendance Summary
    cardSubtitle: {
      fontSize: 14,
      color: '#666',
      fontWeight: '500',
    },
    primaryStatSubtext: {
      fontSize: 10,
      color: '#999',
      fontWeight: '400',
      marginTop: 2,
    },
    statSubtext: {
      fontSize: 10,
      color: '#999',
      fontWeight: '400',
      marginTop: 2,
    },
    additionalStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 16,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: '#f0f0f0',
    },
    additionalStatItem: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      paddingHorizontal: 8,
    },
    additionalStatIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#f8f9fa',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 8,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    additionalStatContent: {
      flex: 1,
    },
    additionalStatValue: {
      fontSize: 14,
      fontWeight: '700',
      color: '#2c3e50',
    },
    additionalStatLabel: {
      fontSize: 10,
      color: '#666',
      fontWeight: '500',
    },
  });

export default ReportsScreen;
