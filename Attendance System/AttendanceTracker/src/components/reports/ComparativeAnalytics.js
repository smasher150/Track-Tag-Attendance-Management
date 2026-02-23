import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const ComparativeAnalytics = ({ comparativeReport, onPeriodSelect }) => {

  if (!comparativeReport || !comparativeReport.comparisons) {
    return null;
  }

  const formatChange = (change) => {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(1)}%`;
  };

  const getChangeColor = (change) => {
    if (change > 0) return '#4CAF50'; // Green for positive
    if (change < 0) return '#F44336'; // Red for negative
    return '#FF9800'; // Orange for neutral
  };

  const getChangeIcon = (change) => {
    if (change > 0) return 'trending-up';
    if (change < 0) return 'trending-down';
    return 'trending-up-outline';
  };

  const renderComparisonCard = (title, data, icon, unit = '') => {
    return (
      <View style={styles.comparisonCard}>
        <View style={styles.comparisonHeader}>
          <View style={styles.comparisonIcon}>
            <Ionicons name={icon} size={20} color="#667eea" />
          </View>
          <Text style={styles.comparisonTitle}>{title}</Text>
        </View>
        
        <View style={styles.comparisonValues}>
          <View style={styles.valueColumn}>
            <Text style={styles.valueLabel}>Current</Text>
            <Text style={styles.currentValue}>
              {data.current}{unit}
            </Text>
          </View>
          
          <View style={styles.valueColumn}>
            <Text style={styles.valueLabel}>Previous</Text>
            <Text style={styles.previousValue}>
              {data.previous}{unit}
            </Text>
          </View>
          
          <View style={styles.changeColumn}>
            <Text style={styles.valueLabel}>Change</Text>
            <View style={styles.changeContainer}>
              <Ionicons 
                name={getChangeIcon(data.change)} 
                size={16} 
                color={getChangeColor(data.change)} 
              />
              <Text style={[
                styles.changeValue,
                { color: getChangeColor(data.change) }
              ]}>
                {formatChange(data.change)}
              </Text>
            </View>
            <Text style={styles.absoluteChange}>
              ({data.absoluteChange > 0 ? '+' : ''}{data.absoluteChange.toFixed(1)}{unit})
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderSummarySection = () => {
    const comparisons = comparativeReport.comparisons;
    const positiveChanges = Object.values(comparisons).filter(c => c.change > 0).length;
    const negativeChanges = Object.values(comparisons).filter(c => c.change < 0).length;
    const totalMetrics = Object.values(comparisons).length;

    return (
      <View style={styles.summarySection}>
        <Text style={styles.summaryTitle}>Performance Summary</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: '#4CAF50' }]}>
              {positiveChanges}
            </Text>
            <Text style={styles.summaryLabel}>Improved</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: '#F44336' }]}>
              {negativeChanges}
            </Text>
            <Text style={styles.summaryLabel}>Declined</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: '#667eea' }]}>
              {totalMetrics}
            </Text>
            <Text style={styles.summaryLabel}>Total Metrics</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderKeyInsights = () => {
    const insights = [];
    const comparisons = comparativeReport.comparisons;

    // Generate insights based on comparisons
    if (comparisons.attendance.change > 5) {
      insights.push({
        type: 'positive',
        text: `Attendance improved by ${formatChange(comparisons.attendance.change)} compared to previous period`
      });
    } else if (comparisons.attendance.change < -5) {
      insights.push({
        type: 'warning',
        text: `Attendance declined by ${formatChange(comparisons.attendance.change)} compared to previous period`
      });
    }

    if (comparisons.productivity.change > 10) {
      insights.push({
        type: 'positive',
        text: `Productivity score increased by ${formatChange(comparisons.productivity.change)}`
      });
    } else if (comparisons.productivity.change < -10) {
      insights.push({
        type: 'warning',
        text: `Productivity score decreased by ${formatChange(comparisons.productivity.change)}`
      });
    }

    if (comparisons.workHours.change > 15) {
      insights.push({
        type: 'info',
        text: `Work hours increased significantly by ${formatChange(comparisons.workHours.change)}`
      });
    }

    if (insights.length === 0) {
      insights.push({
        type: 'info',
        text: 'Performance metrics are relatively stable compared to the previous period'
      });
    }

    return (
      <View style={styles.insightsSection}>
        <Text style={styles.insightsTitle}>Key Insights</Text>
        {insights.map((insight, index) => (
          <View key={index} style={[
            styles.insightItem,
            { borderLeftColor: insight.type === 'positive' ? '#4CAF50' : 
                              insight.type === 'warning' ? '#FF9800' : '#2196F3' }
          ]}>
            <Ionicons 
              name={insight.type === 'positive' ? 'checkmark-circle' : 
                    insight.type === 'warning' ? 'warning' : 'information-circle'} 
              size={16} 
              color={insight.type === 'positive' ? '#4CAF50' : 
                     insight.type === 'warning' ? '#FF9800' : '#2196F3'} 
            />
            <Text style={styles.insightText}>{insight.text}</Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Period Information */}
      <View style={styles.periodInfo}>
        <Text style={styles.periodTitle}>Comparative Analysis</Text>
        <Text style={styles.periodSubtitle}>
          Current vs Previous {comparativeReport.currentPeriod}
        </Text>
      </View>

      {/* Summary Section */}
      {renderSummarySection()}

      {/* Comparison Cards */}
      <View style={styles.comparisonsSection}>
        <Text style={styles.sectionTitle}>Detailed Comparisons</Text>
        
        {renderComparisonCard(
          'Attendance Rate',
          comparativeReport.comparisons.attendance,
          'calendar-checkmark',
          '%'
        )}
        
        {renderComparisonCard(
          'Total Work Hours',
          comparativeReport.comparisons.workHours,
          'time',
          'h'
        )}
        
        {renderComparisonCard(
          'Average Work Hours',
          comparativeReport.comparisons.averageWorkHours,
          'analytics',
          'h'
        )}
        
        {renderComparisonCard(
          'Days Worked',
          comparativeReport.comparisons.daysWorked,
          'calendar',
          ' days'
        )}
        
        {renderComparisonCard(
          'Productivity Score',
          comparativeReport.comparisons.productivity,
          'trending-up',
          ''
        )}
        
        {renderComparisonCard(
          'Total Breaks',
          comparativeReport.comparisons.breaks,
          'pause-circle',
          ''
        )}
        
        {renderComparisonCard(
          'Break Time',
          comparativeReport.comparisons.breakTime,
          'time-outline',
          'm'
        )}
      </View>

      {/* Key Insights */}
      {renderKeyInsights()}

      {/* Period Navigation */}
      <View style={styles.navigationSection}>
        <Text style={styles.navigationTitle}>Compare Different Periods</Text>
        <View style={styles.periodButtons}>
          {['week', 'month', 'quarter', 'year'].map((period) => (
            <TouchableOpacity
              key={period}
              style={[
                styles.periodButton,
                comparativeReport.currentPeriod === period && styles.activePeriodButton
              ]}
              onPress={() => onPeriodSelect && onPeriodSelect(period)}
            >
              <Text style={[
                styles.periodButtonText,
                comparativeReport.currentPeriod === period && styles.activePeriodButtonText
              ]}>
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  periodInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  periodTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  periodSubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  summarySection: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  comparisonsSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  comparisonCard: {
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
  comparisonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  comparisonIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e8ebff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  comparisonTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  comparisonValues: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  valueColumn: {
    flex: 1,
    alignItems: 'center',
  },
  valueLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  currentValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  previousValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
  },
  changeColumn: {
    flex: 1,
    alignItems: 'center',
  },
  changeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  changeValue: {
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  absoluteChange: {
    fontSize: 12,
    color: '#666',
  },
  insightsSection: {
    backgroundColor: '#f0f8ff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  insightsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingLeft: 10,
    borderLeftWidth: 3,
  },
  insightText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 10,
    flex: 1,
    lineHeight: 20,
  },
  navigationSection: {
    marginBottom: 20,
  },
  navigationTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  periodButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  periodButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  activePeriodButton: {
    backgroundColor: '#667eea',
  },
  periodButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  activePeriodButtonText: {
    color: '#fff',
  },
});

export default ComparativeAnalytics;
