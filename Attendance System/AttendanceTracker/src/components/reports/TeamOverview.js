import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import reportsService from '../../services/reportsService';
import DateRangePicker from '../common/DateRangePicker';

const { width } = Dimensions.get('window');

const TeamOverview = ({ navigation }) => {
  const [teamReport, setTeamReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(null);
  const [customEndDate, setCustomEndDate] = useState(null);
  const [selectedDepartment, setSelectedDepartment] = useState('all');

  const departments = ['all', 'Engineering', 'Marketing', 'Sales', 'HR'];

  useEffect(() => {
    loadTeamReport();
  }, [customStartDate, customEndDate, selectedDepartment]);

  const loadTeamReport = async () => {
    try {
      setLoading(true);
      const report = await reportsService.generateTeamOverviewReport(
        customStartDate,
        customEndDate,
        selectedDepartment === 'all' ? null : selectedDepartment
      );
      setTeamReport(report);
    } catch (error) {
      console.error('Error loading team report:', error);
      Alert.alert('Error', 'Failed to load team overview');
    } finally {
      setLoading(false);
    }
  };

  const handleDateRangeApply = (start, end) => {
    setCustomStartDate(start);
    setCustomEndDate(end);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const renderDepartmentFilter = () => (
    <View style={styles.departmentFilter}>
      <Text style={styles.filterTitle}>Department</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {departments.map((dept) => (
          <TouchableOpacity
            key={dept}
            style={[
              styles.departmentButton,
              selectedDepartment === dept && styles.activeDepartmentButton
            ]}
            onPress={() => setSelectedDepartment(dept)}
          >
            <Text style={[
              styles.departmentButtonText,
              selectedDepartment === dept && styles.activeDepartmentButtonText
            ]}>
              {dept === 'all' ? 'All Departments' : dept}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderTeamStats = () => {
    if (!teamReport || !teamReport.teamStats) return null;

    const stats = teamReport.teamStats;

    return (
      <View style={styles.teamStatsContainer}>
        <Text style={styles.sectionTitle}>Team Overview</Text>
        
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="people" size={24} color="#667eea" />
            </View>
            <Text style={styles.statValue}>{stats.totalMembers}</Text>
            <Text style={styles.statLabel}>Total Members</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="time" size={24} color="#4CAF50" />
            </View>
            <Text style={styles.statValue}>{`${Math.round(stats.totalWorkHours)}h`}</Text>
            <Text style={styles.statLabel}>Total Hours</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="calendar-checkmark" size={24} color="#FF9800" />
            </View>
            <Text style={styles.statValue}>{Math.round(stats.averageAttendance)}%</Text>
            <Text style={styles.statLabel}>Avg Attendance</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Ionicons name="trending-up" size={24} color="#9C27B0" />
            </View>
            <Text style={styles.statValue}>{Math.round(stats.averageProductivity)}</Text>
            <Text style={styles.statLabel}>Avg Productivity</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderTopPerformers = () => {
    if (!teamReport || !teamReport.teamStats.topPerformers) return null;

    return (
      <View style={styles.topPerformersContainer}>
        <Text style={styles.sectionTitle}>Top Performers</Text>
        
        {teamReport.teamStats.topPerformers.map((performer, index) => (
          <View key={index} style={styles.performerCard}>
            <View style={styles.performerRank}>
              <Text style={styles.rankNumber}>#{index + 1}</Text>
            </View>
            <View style={styles.performerInfo}>
              <Text style={styles.performerName}>{performer.name}</Text>
              <Text style={styles.performerDepartment}>{performer.department}</Text>
            </View>
            <View style={styles.performerMetrics}>
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>{performer.productivity}</Text>
                <Text style={styles.metricLabel}>Productivity</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>{performer.attendance}%</Text>
                <Text style={styles.metricLabel}>Attendance</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>{`${performer.workHours}h`}</Text>
                <Text style={styles.metricLabel}>Hours</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderDepartmentBreakdown = () => {
    if (!teamReport || !teamReport.charts) return null;

    const { departmentPerformance } = teamReport.charts;

    return (
      <View style={styles.departmentBreakdownContainer}>
        <Text style={styles.sectionTitle}>Department Performance</Text>
        
        {departmentPerformance.map((dept, index) => (
          <View key={index} style={styles.departmentCard}>
            <View style={styles.departmentHeader}>
              <Text style={styles.departmentName}>{dept.department}</Text>
              <Text style={styles.memberCount}>{dept.memberCount} members</Text>
            </View>
            
            <View style={styles.departmentMetrics}>
              <View style={styles.departmentMetric}>
                <Text style={styles.metricLabel}>Productivity</Text>
                <Text style={styles.metricValue}>{dept.averageProductivity}</Text>
              </View>
              <View style={styles.departmentMetric}>
                <Text style={styles.metricLabel}>Attendance</Text>
                <Text style={styles.metricValue}>{dept.averageAttendance}%</Text>
              </View>
              <View style={styles.departmentMetric}>
                <Text style={styles.metricLabel}>Total Hours</Text>
                <Text style={styles.metricValue}>{`${dept.totalHours}h`}</Text>
              </View>
            </View>
            
            {/* Performance bars */}
            <View style={styles.performanceBars}>
              <View style={styles.performanceBar}>
                <Text style={styles.barLabel}>Productivity</Text>
                <View style={styles.barContainer}>
                  <View 
                    style={[
                      styles.barFill,
                      { 
                        width: `${Math.min(dept.averageProductivity, 100)}%`,
                        backgroundColor: dept.averageProductivity >= 80 ? '#4CAF50' : 
                                       dept.averageProductivity >= 60 ? '#FF9800' : '#F44336'
                      }
                    ]} 
                  />
                </View>
              </View>
              
              <View style={styles.performanceBar}>
                <Text style={styles.barLabel}>Attendance</Text>
                <View style={styles.barContainer}>
                  <View 
                    style={[
                      styles.barFill,
                      { 
                        width: `${Math.min(dept.averageAttendance, 100)}%`,
                        backgroundColor: dept.averageAttendance >= 90 ? '#4CAF50' : 
                                       dept.averageAttendance >= 75 ? '#FF9800' : '#F44336'
                      }
                    ]} 
                  />
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderProductivityDistribution = () => {
    if (!teamReport || !teamReport.charts) return null;

    const { productivityDistribution } = teamReport.charts;

    return (
      <View style={styles.distributionContainer}>
        <Text style={styles.sectionTitle}>Productivity Distribution</Text>
        
        {productivityDistribution.map((item, index) => (
          <View key={index} style={styles.distributionItem}>
            <Text style={styles.rangeLabel}>{item.range}</Text>
            <View style={styles.distributionBar}>
              <View 
                style={[
                  styles.distributionFill,
                  { 
                    width: `${item.percentage}%`,
                    backgroundColor: item.range.includes('Excellent') ? '#4CAF50' :
                                   item.range.includes('Good') ? '#8BC34A' :
                                   item.range.includes('Average') ? '#FF9800' :
                                   item.range.includes('Below') ? '#FF5722' : '#F44336'
                  }
                ]} 
              />
            </View>
            <Text style={styles.distributionText}>{item.count} ({item.percentage}%)</Text>
          </View>
        ))}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading team overview...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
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
        <Text style={styles.headerTitle}>Team Overview</Text>
        <Text style={styles.headerSubtitle}>
          {customStartDate && customEndDate 
            ? `${formatDate(customStartDate)} - ${formatDate(customEndDate)}`
            : 'Current Month'
          }
        </Text>
        
        <TouchableOpacity 
          style={styles.dateRangeButton}
          onPress={() => setShowDateRangePicker(true)}
        >
          <Ionicons name="calendar" size={16} color="#fff" />
          <Text style={styles.dateRangeButtonText}>Date Range</Text>
        </TouchableOpacity>
      </LinearGradient>

      {/* Department Filter */}
      {renderDepartmentFilter()}

      {/* Team Stats */}
      {renderTeamStats()}

      {/* Top Performers */}
      {renderTopPerformers()}

      {/* Department Breakdown */}
      {renderDepartmentBreakdown()}

      {/* Productivity Distribution */}
      {renderProductivityDistribution()}

      {/* Date Range Picker Modal */}
      <DateRangePicker
        visible={showDateRangePicker}
        onClose={() => setShowDateRangePicker(false)}
        onApply={handleDateRangeApply}
        initialStartDate={customStartDate || new Date()}
        initialEndDate={customEndDate || new Date()}
        title="Select Date Range for Team Report"
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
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
    color: '#fff',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
    marginBottom: 15,
  },
  dateRangeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  dateRangeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  departmentFilter: {
    backgroundColor: '#fff',
    margin: 20,
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  departmentButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginRight: 10,
  },
  activeDepartmentButton: {
    backgroundColor: '#667eea',
  },
  departmentButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeDepartmentButtonText: {
    color: '#fff',
  },
  teamStatsContainer: {
    margin: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f0f8ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  topPerformersContainer: {
    margin: 20,
  },
  performerCard: {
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
  performerRank: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  rankNumber: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  performerInfo: {
    flex: 1,
  },
  performerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  performerDepartment: {
    fontSize: 14,
    color: '#666',
  },
  performerMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricItem: {
    alignItems: 'center',
    marginLeft: 15,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  departmentBreakdownContainer: {
    margin: 20,
  },
  departmentCard: {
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
  departmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  departmentName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  memberCount: {
    fontSize: 14,
    color: '#666',
  },
  departmentMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  departmentMetric: {
    alignItems: 'center',
  },
  performanceBars: {
    marginTop: 10,
  },
  performanceBar: {
    marginBottom: 10,
  },
  barLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  barContainer: {
    height: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  distributionContainer: {
    margin: 20,
  },
  distributionItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rangeLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 10,
  },
  distributionBar: {
    height: 20,
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 10,
  },
  distributionFill: {
    height: '100%',
    borderRadius: 10,
  },
  distributionText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'right',
  },
});

export default TeamOverview;
