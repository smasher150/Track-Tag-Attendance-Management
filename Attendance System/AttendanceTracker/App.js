import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

// Import screens
import LoginScreen from './src/components/auth/LoginScreen';
import SignupScreen from './src/components/auth/SignupScreen';
import HomeScreen from './src/components/home/HomeScreen';
import AttendanceScreen from './src/components/attendance/AttendanceScreen';
import MapScreen from './src/components/map/MapScreen';
import ProfileScreen from './src/components/profile/ProfileScreen';
import ReportsScreen from './src/components/reports/ReportsScreen';
import TeamsScreen from './src/components/team/TeamsScreen';
import AdminScreen from './src/components/admin/AdminScreen';
import TeammateReportScreen from './src/components/reports/TeammateReportScreen';
import SplashScreen from './src/components/splash/SplashScreen';
import ErrorBoundary from './src/components/common/ErrorBoundary';

// Import services
import authService from './src/services/authService';
import attendanceService from './src/services/attendanceService';
import dataService from './src/services/dataService';
import notificationService from './src/services/notificationService';
import reportsService from './src/services/reportsService';
import offlineService from './src/services/offlineService';
import adminService from './src/services/adminService';
import scannerProfileService from './src/services/scannerProfileService';
import realtimeService from './src/services/realtimeService';
import locationService from './src/services/locationService';

const IoniconFallbacks = {
  'face-recognition': 'person-circle-outline',
};

Object.entries(IoniconFallbacks).forEach(([invalidName, fallbackName]) => {
  if (Ionicons?.glyphMap) {
    if (!Ionicons.glyphMap[invalidName] && Ionicons.glyphMap[fallbackName]) {
      Ionicons.glyphMap[invalidName] = Ionicons.glyphMap[fallbackName];
    }
  }
});

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Auth Stack Navigator
function AuthStack({ onLogin }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login">
        {(props) => <LoginScreen {...props} onLogin={onLogin} />}
      </Stack.Screen>
      <Stack.Screen name="Signup">
        {(props) => <SignupScreen {...props} onLogin={onLogin} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

// Main Tab Navigator
function MainTabs({ onLogout, user }) {
  const isAdmin = user?.role === 'admin';
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Attendance') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'Teams') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'Reports') {
            iconName = focused ? 'bar-chart' : 'bar-chart-outline';
          } else if (route.name === 'Map') {
            iconName = focused ? 'map' : 'map-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size || 24} color={color} />;
        },
        tabBarActiveTintColor: '#667eea',
        tabBarInactiveTintColor: '#666',
        headerShown: false,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '500',
          marginBottom: 3,
        },
        tabBarStyle: {
          paddingBottom: 8,
          paddingTop: 8,
          height: 65,
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#e0e0e0',
        },
        tabBarItemStyle: {
          paddingVertical: 3,
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      {!isAdmin && <Tab.Screen name="Attendance" component={AttendanceScreen} />}
      {isAdmin && <Tab.Screen name="Teams" component={TeamsScreen} />}
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Map" component={MapScreen} />
      <Tab.Screen
        name="Profile"
        children={({ navigation }) => <ProfileScreen onLogout={onLogout} navigation={navigation} />}
      />
    </Tab.Navigator>
  );
}

// Main App Stack Navigator
function AppStack({ onLogout, user }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs">
        {() => <MainTabs onLogout={onLogout} user={user} />}
      </Stack.Screen>
      <Stack.Screen
        name="Map"
        component={MapScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Admin"
        component={AdminScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TeammateReport"
        component={TeammateReportScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// App Component
export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      setIsLoading(true);

      // Initialize services
      await offlineService.initialize();
      await dataService.initialize();
      await attendanceService.initialize();
      await notificationService.initialize();
      await reportsService.initialize();
      await adminService.initialize();
      await scannerProfileService.initialize();
      // Location service will be initialized when needed
      
      // Enable real-time updates
      realtimeService.enableRealtime(15000); // 15 seconds interval

      // Check authentication status and auto-login if user exists with valid token
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setIsAuthenticated(true); // Auto-login existing user with valid token
      }
    } catch (error) {
      console.error('Error initializing app:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (userData) => {
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
      setUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const handleSplashFinish = () => {
    setShowSplash(false);
  };

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <NavigationContainer>
        <StatusBar style="dark" />
        {isAuthenticated ? (
          <AppStack onLogout={handleLogout} user={user} />
        ) : (
          <AuthStack onLogin={handleLogin} />
        )}
      </NavigationContainer>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
});
