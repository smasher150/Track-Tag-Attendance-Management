import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Dummy user database
const DUMMY_USERS = [
  {
    id: '1',
    email: 'john.doe@company.com',
    phone: '+1234567890',
    password: 'password123',
    name: 'John Doe',
    role: 'employee',
    department: 'Engineering'
  },
  {
    id: '2',
    email: 'admin@company.com',
    phone: '+1234567891',
    password: 'admin123',
    name: 'Admin User',
    role: 'admin',
    department: 'HR'
  },
  {
    id: '3',
    email: 'jane.smith@company.com',
    phone: '+1234567892',
    password: 'password123',
    name: 'Jane Smith',
    role: 'employee',
    department: 'Marketing'
  }
];

// Storage keys
const TOKEN_KEY = 'auth_token';
const USER_KEY = 'user_data';
const PROFILE_PHOTO_PREFIX = 'profile_photo_';
const PENDING_REQUESTS_KEY = 'pending_registration_requests';
const USER_ID_CARD_PREFIX = 'user_id_card_';
const APPROVED_USERS_KEY = 'approved_users';

class AuthService {
  // Login with biometric authentication
  async loginWithBiometric() {
    // Simulate biometric authentication
    // In a real app, you would use expo-local-authentication
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const user = DUMMY_USERS[0]; // John Doe
        resolve({ 
          success: true, 
          user: user,
          token: 'mock-biometric-token-' + Date.now(),
          message: 'Biometric authentication successful'
        });
      }, 1000); // Simulate biometric scan delay
    });
  }

  // Check if biometric is enabled
  async isBiometricEnabled() {
    try {
      const enabled = await AsyncStorage.getItem('biometric_enabled');
      return enabled === 'true';
    } catch (error) {
      return false;
    }
  }

  // Enable/disable biometric authentication
  async setBiometricEnabled(enabled) {
    try {
      await AsyncStorage.setItem('biometric_enabled', enabled.toString());
    } catch (error) {
      console.error('Failed to save biometric setting:', error);
    }
  }

  // Get approved users from storage or fallback to dummy users
  async getApprovedUsers() {
    try {
      const stored = await AsyncStorage.getItem(APPROVED_USERS_KEY);
      if (stored) {
        const approvedUsers = JSON.parse(stored);
        // Merge with dummy users to ensure admins are always available
        const adminUsers = DUMMY_USERS.filter(u => u.role === 'admin');
        return [...adminUsers, ...approvedUsers];
      }
      return DUMMY_USERS;
    } catch (error) {
      console.error('Error getting approved users:', error);
      return DUMMY_USERS;
    }
  }

  // Save approved users to storage
  async saveApprovedUsers(users) {
    try {
      // Filter out admin users (they're in the dummy array)
      const nonAdminUsers = users.filter(u => u.role !== 'admin');
      await AsyncStorage.setItem(APPROVED_USERS_KEY, JSON.stringify(nonAdminUsers));
    } catch (error) {
      console.error('Error saving approved users:', error);
      throw error;
    }
  }

  // Simulate API delay
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Generate dummy JWT token
  generateToken(user, rememberMe = true) {
    const expiration = rememberMe 
      ? Date.now() + (30 * 24 * 60 * 60 * 1000) // 30 days if remember me
      : Date.now() + (1 * 60 * 60 * 1000); // 1 hour if not remember me
    
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      exp: expiration
    };
    return btoa(JSON.stringify(payload));
  }

  // Login with email/password
  async login(email, password, rememberMe = true) {
    await this.delay(1000); // Simulate network delay

    const approvedUsers = await this.getApprovedUsers();
    const user = approvedUsers.find(u => 
      u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );

    if (!user) {
      throw new Error('Invalid email or password');
    }

    const token = this.generateToken(user, rememberMe);
    const userData = { ...user };
    delete userData.password; // Remove password from stored data

    const storedPhoto = await AsyncStorage.getItem(`${PROFILE_PHOTO_PREFIX}${user.id}`);
    if (storedPhoto) {
      userData.profilePhotoUri = storedPhoto;
    }

    // Store token and user data only if rememberMe is true
    if (rememberMe) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));
    }

    return { token, user: userData };
  }

  // Login with phone/OTP
  async loginWithPhone(phone, otp) {
    await this.delay(1000);

    // For demo purposes, accept any 4-digit OTP
    if (otp.length !== 4 || !/^\d{4}$/.test(otp)) {
      throw new Error('Invalid OTP. Please enter a 4-digit code.');
    }

    const approvedUsers = await this.getApprovedUsers();
    const user = approvedUsers.find(u => u.phone === phone);
    if (!user) {
      throw new Error('Phone number not registered');
    }

    const token = this.generateToken(user);
    const userData = { ...user };
    delete userData.password;

    const storedPhoto = await AsyncStorage.getItem(`${PROFILE_PHOTO_PREFIX}${user.id}`);
    if (storedPhoto) {
      userData.profilePhotoUri = storedPhoto;
    }

    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));

    return { token, user: userData };
  }

  // Send OTP (dummy implementation)
  async sendOTP(phone) {
    await this.delay(500);

    const approvedUsers = await this.getApprovedUsers();
    const user = approvedUsers.find(u => u.phone === phone);
    if (!user) {
      throw new Error('Phone number not registered');
    }

    // In real app, this would send actual OTP
    console.log(`OTP sent to ${phone}: 1234`); // Dummy OTP for demo
    return { success: true, message: 'OTP sent successfully' };
  }

  // Reset password (dummy implementation)
  async resetPassword(email) {
    await this.delay(1000);

    console.log(`Password reset requested for ${email}`);

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error('Please enter a valid email address');
    }

    // Check if email exists in approved users
    const approvedUsers = await this.getApprovedUsers();
    const user = approvedUsers.find(u => 
      u.email.toLowerCase() === email.toLowerCase()
    );
    
    if (!user) {
      throw new Error('No account found with this email address');
    }

    // In a real app, this would send a reset link or OTP to the email
    // For demo purposes, we'll simulate sending a reset link
    console.log(`Password reset link sent to ${email}`);
    
    return {
      success: true,
      message: `Password reset link has been sent to ${email}. Please check your email and follow the instructions to reset your password.\n\nNote: This is a demo implementation. In a real app, you would receive an actual email with reset instructions.`
    };
  }

  // Register new user - creates a pending request for admin approval
  async register(userData) {
    await this.delay(1000);

    console.log('DEBUG: Starting registration for:', userData.email);

    // Check if email already exists in approved users
    const approvedUsers = await this.getApprovedUsers();
    const existingUser = approvedUsers.find(u => 
      u.email.toLowerCase() === userData.email.toLowerCase()
    );
    if (existingUser) {
      throw new Error('Email already registered');
    }

    // Check if phone already exists in approved users
    const existingPhone = approvedUsers.find(u => u.phone === userData.phone);
    if (existingPhone) {
      throw new Error('Phone number already registered');
    }

    // Check if there's already a pending request with this email or phone
    const pendingRequests = await this.getPendingRequests();
    const existingPendingEmail = pendingRequests.find(r => 
      r.email.toLowerCase() === userData.email.toLowerCase()
    );
    if (existingPendingEmail) {
      throw new Error('Registration request already pending. Please wait for admin approval.');
    }

    const existingPendingPhone = pendingRequests.find(r => r.phone === userData.phone);
    if (existingPendingPhone) {
      throw new Error('Registration request already pending. Please wait for admin approval.');
    }

    // Validate all user data before creating request
    if (!userData.name || !userData.email || !userData.phone || !userData.password || !userData.department) {
      throw new Error('All required fields must be completed');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
      throw new Error('Please enter a valid email address');
    }

    // Validate phone format
    const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
    if (!phoneRegex.test(userData.phone)) {
      throw new Error('Please enter a valid phone number');
    }

    // Validate password length
    if (userData.password.length < 6) {
      throw new Error('Password must be at least 6 characters long');
    }

    console.log('DEBUG: User data validation completed for:', userData.email);

    // Create pending registration request only after all validation passes
    const request = {
      id: Date.now().toString(),
      ...userData,
      status: 'pending',
      requestedAt: Date.now(),
      role: 'employee', // Will be assigned when approved
      // Include device info for reference only
      deviceInfo: {
        platform: Platform?.OS || 'unknown',
        deviceId: await this.getDeviceId(),
        registeredAt: Date.now()
      }
    };

    console.log('DEBUG: Creating registration request:', request.id);

    // Save to pending requests
    pendingRequests.push(request);
    await AsyncStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify(pendingRequests));
    console.log('DEBUG: Registration request saved to storage');

    // Verify the request was saved
    const verifyPendingRequests = await this.getPendingRequests();
    console.log('DEBUG: Final verification - pending requests:', verifyPendingRequests.length);

    // Return success - user must wait for admin approval
    return { 
      success: true, 
      message: 'Registration request submitted successfully. Please wait for admin approval.',
      requestId: request.id,
      debugInfo: {
        pendingRequestsCount: verifyPendingRequests.length
      }
    };
  }

  // Get pending registration requests (used by admin service)
  async getPendingRequests() {
    try {
      const stored = await AsyncStorage.getItem(PENDING_REQUESTS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error getting pending requests:', error);
      return [];
    }
  }

  // Accept a registration request (called by admin)
  async acceptRegistrationRequest(requestId) {
    try {
      const pendingRequests = await this.getPendingRequests();
      const request = pendingRequests.find(r => r.id === requestId);
      
      if (!request) {
        throw new Error('Registration request not found');
      }

      // Create the user with ID card information
      const newUser = {
        id: Date.now().toString(),
        email: request.email,
        phone: request.phone,
        password: request.password,
        name: request.name,
        department: request.department,
        role: request.role || 'employee',
        // Include ID card information
        studentId: request.studentId,
        studentName: request.studentName,
        faceVerified: request.faceVerified || false,
        idCardScanned: request.idCardScanned || false,
        idCardScannedAt: request.idCardScannedAt || null
      };

      // Get current approved users and add the new user
      const currentApprovedUsers = await this.getApprovedUsers();
      const updatedApprovedUsers = [...currentApprovedUsers, newUser];
      
      // Save updated approved users list
      await this.saveApprovedUsers(updatedApprovedUsers);

      // Store ID card information separately
      if (request.studentId) {
        const idCardData = {
          studentId: request.studentId,
          studentName: request.studentName,
          faceVerified: request.faceVerified || false,
          faceSimilarity: request.faceSimilarity || null,
          idCardScanned: request.idCardScanned || false,
          idCardScannedAt: request.idCardScannedAt || null,
          registeredAt: Date.now()
        };
        await AsyncStorage.setItem(`${USER_ID_CARD_PREFIX}${newUser.id}`, JSON.stringify(idCardData));
      }

      // Remove from pending requests
      const updatedRequests = pendingRequests.filter(r => r.id !== requestId);
      await AsyncStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify(updatedRequests));

      return { success: true, user: newUser };
    } catch (error) {
      console.error('Error accepting registration request:', error);
      throw error;
    }
  }

  // Reject a registration request (called by admin)
  async rejectRegistrationRequest(requestId) {
    try {
      const pendingRequests = await this.getPendingRequests();
      const updatedRequests = pendingRequests.filter(r => r.id !== requestId);
      await AsyncStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify(updatedRequests));
      return { success: true };
    } catch (error) {
      console.error('Error rejecting registration request:', error);
      throw error;
    }
  }

  // Delete user profile (called by admin)
  async deleteUser(userId) {
    try {
      const approvedUsers = await this.getApprovedUsers();
      const userIndex = approvedUsers.findIndex(u => u.id === userId);
      if (userIndex === -1) {
        throw new Error('User not found');
      }

      // Don't allow deleting admin users
      if (approvedUsers[userIndex].role === 'admin') {
        throw new Error('Cannot delete admin users');
      }

      // Remove from approved users
      const updatedApprovedUsers = approvedUsers.filter(u => u.id !== userId);
      await this.saveApprovedUsers(updatedApprovedUsers);

      // Remove profile photo if exists
      const photoKey = `${PROFILE_PHOTO_PREFIX}${userId}`;
      await AsyncStorage.removeItem(photoKey);

      // Remove ID card data if exists
      const idCardKey = `${USER_ID_CARD_PREFIX}${userId}`;
      await AsyncStorage.removeItem(idCardKey);

      return { success: true };
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }

  // Get user ID card information
  async getUserIdCardInfo(userId) {
    try {
      const idCardData = await AsyncStorage.getItem(`${USER_ID_CARD_PREFIX}${userId}`);
      return idCardData ? JSON.parse(idCardData) : null;
    } catch (error) {
      console.error('Error getting ID card info:', error);
      return null;
    }
  }

  // Update user ID card information
  async updateUserIdCardInfo(userId, idCardInfo) {
    try {
      const currentInfo = await this.getUserIdCardInfo(userId);
      const updatedInfo = { ...currentInfo, ...idCardInfo, updatedAt: Date.now() };
      await AsyncStorage.setItem(`${USER_ID_CARD_PREFIX}${userId}`, JSON.stringify(updatedInfo));
      return updatedInfo;
    } catch (error) {
      console.error('Error updating ID card info:', error);
      throw error;
    }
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

      const user = JSON.parse(userData);

      // Load ID card information if available
      const idCardData = await AsyncStorage.getItem(`${USER_ID_CARD_PREFIX}${user.id}`);
      if (idCardData) {
        user.idCardInfo = JSON.parse(idCardData);
      }

      return user;
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  }

  // Update profile photo for current user
  async updateProfilePhoto(photoUri) {
    const currentUser = await this.getCurrentUser();
    if (!currentUser) {
      throw new Error('No authenticated user found');
    }

    const updatedUser = {
      ...currentUser,
      profilePhotoUri: photoUri || null,
    };

    await AsyncStorage.setItem(USER_KEY, JSON.stringify(updatedUser));

    const storageKey = `${PROFILE_PHOTO_PREFIX}${currentUser.id}`;
    if (photoUri) {
      await AsyncStorage.setItem(storageKey, photoUri);
    } else {
      await AsyncStorage.removeItem(storageKey);
    }

    return updatedUser;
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

  // Get device ID (simplified implementation)
  async getDeviceId() {
    try {
      // In a real app, you would use a proper device ID library
      // For demo purposes, we'll create a simple pseudo-unique ID
      const existingId = await AsyncStorage.getItem('device_id');
      if (existingId) {
        return existingId;
      }
      
      const newId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      await AsyncStorage.setItem('device_id', newId);
      return newId;
    } catch (error) {
      console.error('Error getting device ID:', error);
      return 'unknown_device';
    }
  }

  // Test method to create a sample registration request (for debugging)
  async createTestRegistration() {
    try {
      const testRequest = {
        id: 'test_' + Date.now(),
        name: 'Test User',
        email: 'test@example.com',
        phone: '+1234567890',
        password: 'test123',
        department: 'Test Department',
        status: 'pending',
        requestedAt: Date.now(),
        role: 'employee',
        deviceInfo: {
          platform: 'test',
          deviceId: 'test_device_id',
          registeredAt: Date.now()
        }
      };
      
      const pendingRequests = await this.getPendingRequests();
      pendingRequests.push(testRequest);
      await AsyncStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify(pendingRequests));
      console.log('Test registration request created:', testRequest.id);
      return testRequest;
    } catch (error) {
      console.error('Error creating test registration request:', error);
      throw error;
    }
  }

  // Get auth token
  async getToken() {
    return await AsyncStorage.getItem(TOKEN_KEY);
  }
}

export default new AuthService();
