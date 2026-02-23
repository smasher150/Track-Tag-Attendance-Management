import AsyncStorage from '@react-native-async-storage/async-storage';
import { Buffer } from 'buffer';

// Polyfill for btoa/atob in React Native
global.Buffer = Buffer;
if (!global.btoa) {
  global.btoa = str => Buffer.from(str, 'binary').toString('base64');
}
if (!global.atob) {
  global.atob = b64Encoded =>
    Buffer.from(b64Encoded, 'base64').toString('binary');
}

// Dummy user database
const DUMMY_USERS = [
  {
    id: '1',
    email: 'john.doe@company.com',
    phone: '+1234567890',
    password: 'password123',
    name: 'John Doe',
    role: 'employee',
    department: 'Engineering',
  },
  {
    id: '2',
    email: 'admin@company.com',
    phone: '+1234567891',
    password: 'admin123',
    name: 'Admin User',
    role: 'admin',
    department: 'HR',
  },
  {
    id: '3',
    email: 'jane.smith@company.com',
    phone: '+1234567892',
    password: 'password123',
    name: 'Jane Smith',
    role: 'employee',
    department: 'Marketing',
  },
];

// Storage keys
const TOKEN_KEY = 'auth_token';
const USER_KEY = 'user_data';

class AuthService {
  // Simulate API delay
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Generate dummy JWT token
  generateToken(user) {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    };
    return btoa(JSON.stringify(payload));
  }

  // Login with email/password
  async login(email, password) {
    await this.delay(1000); // Simulate network delay

    const user = DUMMY_USERS.find(
      u =>
        u.email.toLowerCase() === email.toLowerCase() &&
        u.password === password,
    );

    if (!user) {
      throw new Error('Invalid email or password');
    }

    const token = this.generateToken(user);
    const userData = { ...user };
    delete userData.password; // Remove password from stored data

    // Store token and user data
    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));

    return { token, user: userData };
  }

  // Login with phone/OTP
  async loginWithPhone(phone, otp) {
    await this.delay(1000);

    // For demo purposes, accept any 4-digit OTP
    if (otp.length !== 4 || !/^\d{4}$/.test(otp)) {
      throw new Error('Invalid OTP. Please enter a 4-digit code.');
    }

    const user = DUMMY_USERS.find(u => u.phone === phone);
    if (!user) {
      throw new Error('Phone number not registered');
    }

    const token = this.generateToken(user);
    const userData = { ...user };
    delete userData.password;

    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));

    return { token, user: userData };
  }

  // Send OTP (dummy implementation)
  async sendOTP(phone) {
    await this.delay(500);

    const user = DUMMY_USERS.find(u => u.phone === phone);
    if (!user) {
      throw new Error('Phone number not registered');
    }

    // In real app, this would send actual OTP
    console.log(`OTP sent to ${phone}: 1234`); // Dummy OTP for demo
    return { success: true, message: 'OTP sent successfully' };
  }

  // Register new user
  async register(userData) {
    await this.delay(1000);

    // Check if email already exists
    const existingUser = DUMMY_USERS.find(
      u => u.email.toLowerCase() === userData.email.toLowerCase(),
    );
    if (existingUser) {
      throw new Error('Email already registered');
    }

    // Check if phone already exists
    const existingPhone = DUMMY_USERS.find(u => u.phone === userData.phone);
    if (existingPhone) {
      throw new Error('Phone number already registered');
    }

    const newUser = {
      id: Date.now().toString(),
      ...userData,
      role: 'employee',
    };

    // In real app, this would save to backend
    DUMMY_USERS.push(newUser);

    const token = this.generateToken(newUser);
    const userDataToStore = { ...newUser };
    delete userDataToStore.password;

    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(userDataToStore));

    return { token, user: userDataToStore };
  }

  // Get current user from storage
  async getCurrentUser() {
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      const userData = await AsyncStorage.getItem(USER_KEY);

      if (!token || !userData) {
        return null;
      }

      // Verify token expiry
      const payload = JSON.parse(atob(token));
      if (payload.exp < Date.now()) {
        await this.logout();
        return null;
      }

      return JSON.parse(userData);
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  }

  // Check if user is authenticated
  async isAuthenticated() {
    const user = await this.getCurrentUser();
    return user !== null;
  }

  // Logout
  async logout() {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
  }

  // Get auth token
  async getToken() {
    return await AsyncStorage.getItem(TOKEN_KEY);
  }
}

export default new AuthService();
