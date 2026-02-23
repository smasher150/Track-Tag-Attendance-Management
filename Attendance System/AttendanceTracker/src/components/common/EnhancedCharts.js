import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const EnhancedCharts = ({ type, data, title, colors = null }) => {
  const defaultColors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
  const chartColors = colors || defaultColors;

  const renderPieChart = (data) => {
    if (!data || data.length === 0) return null;

    const total = data.reduce((sum, item) => sum + item.value, 0);
    let currentAngle = 0;

    return (
      <View style={styles.pieChartContainer}>
        <View style={styles.pieChart}>
          {data.map((item, index) => {
            const percentage = (item.value / total) * 100;
            const angle = (percentage / 100) * 360;
            const startAngle = currentAngle;
            const endAngle = currentAngle + angle;
            
            currentAngle += angle;

            return (
              <View key={index} style={styles.pieSlice}>
                <View style={[
                  styles.pieSliceContent,
                  {
                    backgroundColor: chartColors[index % chartColors.length],
                    transform: [
                      { rotate: `${startAngle}deg` },
                      { translateX: 0 },
                    ]
                  }
                ]}>
                  <Text style={styles.pieSliceText}>
                    {percentage.toFixed(1)}%
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        
        {/* Legend */}
        <View style={styles.pieLegend}>
          {data.map((item, index) => (
            <View key={index} style={styles.legendItem}>
              <View style={[
                styles.legendColor,
                { backgroundColor: chartColors[index % chartColors.length] }
              ]} />
              <Text style={styles.legendText}>{item.label}</Text>
              <Text style={styles.legendValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderTrendLine = (data) => {
    if (!data || data.length < 2) return null;

    const maxValue = Math.max(...data.map(d => d.value));
    const minValue = Math.min(...data.map(d => d.value));
    const range = maxValue - minValue || 1;

    // Calculate trend
    const firstValue = data[0].value;
    const lastValue = data[data.length - 1].value;
    const trend = lastValue > firstValue ? 'up' : lastValue < firstValue ? 'down' : 'stable';
    const trendPercentage = ((lastValue - firstValue) / firstValue * 100).toFixed(1);

    return (
      <View style={styles.trendContainer}>
        <View style={styles.trendHeader}>
          <Text style={styles.trendTitle}>{title}</Text>
          <View style={[
            styles.trendIndicator,
            { backgroundColor: trend === 'up' ? '#4CAF50' : trend === 'down' ? '#F44336' : '#FF9800' }
          ]}>
            <Ionicons 
              name={trend === 'up' ? 'trending-up' : trend === 'down' ? 'trending-down' : 'trending-up-outline'} 
              size={16} 
              color="#fff" 
            />
            <Text style={styles.trendText}>
              {trend === 'stable' ? '0%' : `${Math.abs(trendPercentage)}%`}
            </Text>
          </View>
        </View>

        <View style={styles.trendChart}>
          <View style={styles.trendGrid}>
            {/* Grid lines */}
            {[0, 1, 2, 3, 4].map(i => (
              <View key={i} style={styles.gridLine} />
            ))}
          </View>

          {/* Data points and lines */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.trendData}>
              {data.map((point, index) => {
                const normalizedValue = ((point.value - minValue) / range) * 100;
                const isLastPoint = index === data.length - 1;
                
                return (
                  <View key={index} style={styles.dataPointContainer}>
                    {/* Line to previous point */}
                    {index > 0 && (
                      <View style={styles.trendLineConnector}>
                        <View style={[
                          styles.connectorLine,
                          {
                            backgroundColor: trend === 'up' ? '#4CAF50' : 
                                           trend === 'down' ? '#F44336' : '#FF9800'
                          }
                        ]} />
                      </View>
                    )}
                    
                    {/* Data point */}
                    <View style={styles.dataPoint}>
                      <View style={[
                        styles.pointDot,
                        { 
                          backgroundColor: isLastPoint ? 
                            (trend === 'up' ? '#4CAF50' : trend === 'down' ? '#F44336' : '#FF9800') : 
                            '#667eea',
                          transform: [{ translateY: -normalizedValue + 50 }]
                        }
                      ]} />
                      <Text style={styles.dataLabel}>{point.label}</Text>
                      <Text style={styles.dataValue}>{point.value}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    );
  };

  const renderProgressBars = (data) => {
    if (!data || data.length === 0) return null;

    const maxValue = Math.max(...data.map(d => d.value));

    return (
      <View style={styles.progressContainer}>
        <Text style={styles.progressTitle}>{title}</Text>
        
        {data.map((item, index) => {
          const percentage = (item.value / maxValue) * 100;
          const color = chartColors[index % chartColors.length];
          
          return (
            <View key={index} style={styles.progressItem}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>{item.label}</Text>
                <Text style={styles.progressValue}>{item.value}</Text>
              </View>
              
              <View style={styles.progressBar}>
                <LinearGradient
                  colors={[color, `${color}88`]}
                  style={[
                    styles.progressFill,
                    { width: `${percentage}%` }
                  ]}
                />
              </View>
              
              <Text style={styles.progressPercentage}>
                {percentage.toFixed(1)}%
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderRadarChart = (data) => {
    if (!data || data.length === 0) return null;

    const maxValue = Math.max(...data.map(d => d.value));
    const angleStep = 360 / data.length;

    return (
      <View style={styles.radarContainer}>
        <Text style={styles.radarTitle}>{title}</Text>
        
        <View style={styles.radarChart}>
          {/* Radar grid */}
          {[1, 2, 3, 4, 5].map(level => (
            <View key={level} style={[
              styles.radarLevel,
              { 
                width: level * 30,
                height: level * 30,
                borderRadius: level * 15
              }
            ]} />
          ))}
          
          {/* Data points */}
          {data.map((item, index) => {
            const angle = (index * angleStep - 90) * (Math.PI / 180);
            const value = (item.value / maxValue) * 100;
            const radius = (value / 100) * 60;
            
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            
            return (
              <View key={index} style={[
                styles.radarPoint,
                {
                  transform: [{ translateX: x }, { translateY: y }]
                }
              ]}>
                <View style={[
                  styles.radarDot,
                  { backgroundColor: chartColors[index % chartColors.length] }
                ]} />
                <Text style={styles.radarLabel}>{item.label}</Text>
              </View>
            );
          })}
        </View>
        
        {/* Radar legend */}
        <View style={styles.radarLegend}>
          {data.map((item, index) => (
            <View key={index} style={styles.radarLegendItem}>
              <View style={[
                styles.radarLegendColor,
                { backgroundColor: chartColors[index % chartColors.length] }
              ]} />
              <Text style={styles.radarLegendText}>
                {item.label}: {item.value}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderChart = () => {
    switch (type) {
      case 'pie':
        return renderPieChart(data);
      case 'trend':
        return renderTrendLine(data);
      case 'progress':
        return renderProgressBars(data);
      case 'radar':
        return renderRadarChart(data);
      default:
        return <Text style={styles.errorText}>Unsupported chart type</Text>;
    }
  };

  return (
    <View style={styles.container}>
      {title && type !== 'trend' && type !== 'progress' && type !== 'radar' && (
        <Text style={styles.chartTitle}>{title}</Text>
      )}
      {renderChart()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    margin: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    padding: 20,
  },
  // Pie Chart Styles
  pieChartContainer: {
    alignItems: 'center',
  },
  pieChart: {
    width: 200,
    height: 200,
    borderRadius: 100,
    position: 'relative',
    marginBottom: 20,
  },
  pieSlice: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  pieSliceContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pieSliceText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  pieLegend: {
    width: '100%',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  legendColor: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 10,
  },
  legendText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  legendValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginLeft: 10,
  },
  // Trend Line Styles
  trendContainer: {
    marginBottom: 20,
  },
  trendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  trendTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  trendIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trendText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  trendChart: {
    height: 200,
    position: 'relative',
  },
  trendGrid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#f0f0f0',
  },
  trendData: {
    flexDirection: 'row',
    height: 200,
    alignItems: 'flex-end',
    paddingHorizontal: 10,
  },
  dataPointContainer: {
    alignItems: 'center',
    minWidth: 60,
  },
  trendLineConnector: {
    position: 'absolute',
    top: 0,
    height: 2,
    zIndex: 1,
  },
  connectorLine: {
    height: '100%',
    width: '100%',
  },
  dataPoint: {
    alignItems: 'center',
    zIndex: 2,
  },
  pointDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 5,
  },
  dataLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  dataValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 2,
  },
  // Progress Bars Styles
  progressContainer: {
    marginBottom: 20,
  },
  progressTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  progressItem: {
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  progressBar: {
    height: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 5,
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  progressPercentage: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
  },
  // Radar Chart Styles
  radarContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  radarTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  radarChart: {
    width: 150,
    height: 150,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  radarLevel: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: 'transparent',
  },
  radarPoint: {
    position: 'absolute',
    alignItems: 'center',
  },
  radarDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  radarLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  radarLegend: {
    width: '100%',
  },
  radarLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  radarLegendColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  radarLegendText: {
    fontSize: 14,
    color: '#333',
  },
});

export default EnhancedCharts;
