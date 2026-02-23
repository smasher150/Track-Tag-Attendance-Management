// Global fallback colors - ultimate protection against undefined colors
export const globalColors = {
  primary: '#667eea',
  primaryDark: '#5a6fd8',
  primaryLight: '#7c8ef0',
  background: '#f5f5f5',
  surface: '#ffffff',
  card: '#ffffff',
  text: '#333333',
  textSecondary: '#666666',
  textTertiary: '#999999',
  success: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
  info: '#2196F3',
  border: '#e0e0e0',
  divider: '#f0f0f0',
  inputBackground: '#ffffff',
  inputBorder: '#e0e0e0',
  inputText: '#333333',
  placeholder: '#999999',
  buttonPrimary: '#667eea',
  buttonSecondary: '#f0f0f0',
  buttonText: '#ffffff',
  tabBarBackground: '#ffffff',
  tabBarActive: '#667eea',
  tabBarInactive: '#999999',
  shadow: 'rgba(0, 0, 0, 0.1)',
  gradientStart: '#667eea',
  gradientEnd: '#764ba2',
  breakGeneral: '#FF9800',
  breakLunch: '#4CAF50',
  breakCoffee: '#8D6E63',
  breakPersonal: '#9C27B0',
  chartPrimary: '#667eea',
  chartSecondary: '#4CAF50',
  chartTertiary: '#FF9800',
  chartQuaternary: '#F44336',
  modalOverlay: 'rgba(0, 0, 0, 0.5)',
  modalBackground: '#ffffff',
  loading: '#667eea',
  statusOnline: '#4CAF50',
  statusOffline: '#F44336',
  statusPending: '#FF9800',
  checkIn: '#4CAF50',
  checkOut: '#F44336',
  auto: '#4CAF50',
  manual: '#FF9800',
  productivityExcellent: '#4CAF50',
  productivityGood: '#8BC34A',
  productivityAverage: '#FF9800',
  productivityBelowAverage: '#FF5722',
  productivityNeedsImprovement: '#9E9E9E'
};

// Export a safe getter function that never returns undefined
export const getSafeColors = (colors = null) => {
  if (!colors || typeof colors !== 'object') {
    return globalColors;
  }
  
  // Ensure all required properties exist
  const result = { ...globalColors };
  Object.keys(globalColors).forEach(key => {
    if (colors[key] !== undefined && colors[key] !== null) {
      result[key] = colors[key];
    }
  });
  
  return result;
};
