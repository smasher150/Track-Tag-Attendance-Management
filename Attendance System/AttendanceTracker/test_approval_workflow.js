/**
 * Test script to verify the admin approval workflow
 * This script simulates the complete flow from registration to login
 */

// Import the authService (adjust path as needed)
// Note: This would need to be run in a React Native environment
// This is just documentation of the test steps

const testApprovalWorkflow = async () => {
  console.log('=== Testing Admin Approval Workflow ===\n');

  try {
    // Step 1: Test user registration (creates pending request)
    console.log('1. Testing user registration...');
    const testUser = {
      name: 'Test Student',
      email: 'test.student@example.com',
      phone: '+1234567899',
      password: 'testpass123',
      department: 'Computer Science'
    };

    const registrationResult = await authService.register(testUser);
    console.log('✓ Registration request created:', registrationResult.message);
    console.log('Request ID:', registrationResult.requestId);

    // Step 2: Verify user cannot login yet
    console.log('\n2. Testing login before approval...');
    try {
      await authService.login(testUser.email, testUser.password);
      console.log('✗ ERROR: User should not be able to login before approval');
    } catch (error) {
      console.log('✓ Expected error:', error.message);
    }

    // Step 3: Admin views pending requests
    console.log('\n3. Admin viewing pending requests...');
    const pendingRequests = await authService.getPendingRequests();
    const testRequest = pendingRequests.find(r => r.email === testUser.email);
    if (testRequest) {
      console.log('✓ Pending request found:', testRequest.name, testRequest.email);
    } else {
      console.log('✗ ERROR: Pending request not found');
    }

    // Step 4: Admin approves the request
    console.log('\n4. Admin approving request...');
    if (testRequest) {
      const approvalResult = await authService.acceptRegistrationRequest(testRequest.id);
      console.log('✓ Request approved:', approvalResult.user.name);
    }

    // Step 5: Verify request is no longer pending
    console.log('\n5. Verifying request removed from pending...');
    const updatedPendingRequests = await authService.getPendingRequests();
    const stillPending = updatedPendingRequests.find(r => r.email === testUser.email);
    if (!stillPending) {
      console.log('✓ Request removed from pending list');
    } else {
      console.log('✗ ERROR: Request still pending');
    }

    // Step 6: Test successful login after approval
    console.log('\n6. Testing login after approval...');
    try {
      const loginResult = await authService.login(testUser.email, testUser.password);
      console.log('✓ Login successful:', loginResult.user.name);
      console.log('User role:', loginResult.user.role);
    } catch (error) {
      console.log('✗ ERROR: Login failed after approval:', error.message);
    }

    // Step 7: Test OTP login
    console.log('\n7. Testing OTP login...');
    try {
      await authService.sendOTP(testUser.phone);
      console.log('✓ OTP sent successfully');
      
      const otpLoginResult = await authService.loginWithPhone(testUser.phone, '1234');
      console.log('✓ OTP login successful:', otpLoginResult.user.name);
    } catch (error) {
      console.log('✗ ERROR: OTP login failed:', error.message);
    }

    console.log('\n=== Test Complete ===');

  } catch (error) {
    console.error('Test failed:', error);
  }
};

// Export for use in testing environment
module.exports = { testApprovalWorkflow };

/*
Manual Testing Steps:

1. Open the app and go to Sign Up
2. Fill in registration form with test data
3. Complete ID card scanning process
4. Try to login - should fail with "Invalid email or password"
5. Login as admin (admin@company.com / admin123)
6. Go to Admin Dashboard
7. Find pending registration request
8. Click "Accept" on the request
9. Logout as admin
10. Try to login as the new user - should succeed

Expected Results:
- Registration creates pending request
- Login fails before approval
- Admin can see and approve requests
- Login succeeds after approval
- OTP login also works after approval
*/
