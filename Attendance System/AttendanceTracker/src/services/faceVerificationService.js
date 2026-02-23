import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import authService from './authService';

// Storage keys
const FACE_EMBEDDINGS_KEY = 'face_embeddings';
const FACE_VERIFICATION_ENABLED_KEY = 'face_verification_enabled';

class FaceVerificationService {
  constructor() {
    this.isEnabled = true; // Enable by default
    this.faceEmbeddings = {}; // Store user face embeddings
    this.similarityThreshold = 0.75; // Minimum similarity score (0-1)
  }

  // Initialize service
  async initialize() {
    try {
      await this.loadSettings();
      await this.loadFaceEmbeddings();
    } catch (error) {
      console.error('Error initializing face verification service:', error);
    }
  }

  // Load settings
  async loadSettings() {
    try {
      const stored = await AsyncStorage.getItem(FACE_VERIFICATION_ENABLED_KEY);
      this.isEnabled = stored !== 'false'; // Default to enabled
    } catch (error) {
      console.error('Error loading face verification settings:', error);
    }
  }

  // Save settings
  async saveSettings() {
    try {
      await AsyncStorage.setItem(FACE_VERIFICATION_ENABLED_KEY, String(this.isEnabled));
    } catch (error) {
      console.error('Error saving face verification settings:', error);
    }
  }

  // Load face embeddings from storage
  async loadFaceEmbeddings() {
    try {
      const stored = await AsyncStorage.getItem(FACE_EMBEDDINGS_KEY);
      this.faceEmbeddings = stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Error loading face embeddings:', error);
      this.faceEmbeddings = {};
    }
  }

  // Save face embeddings to storage
  async saveFaceEmbeddings() {
    try {
      await AsyncStorage.setItem(FACE_EMBEDDINGS_KEY, JSON.stringify(this.faceEmbeddings));
    } catch (error) {
      console.error('Error saving face embeddings:', error);
    }
  }

  // Extract face features from image (simplified - in production use ML Kit or TensorFlow Lite)
  async extractFaceFeatures(imageUri) {
    try {
      // In a real implementation, this would use:
      // - ML Kit Face Detection (Android/iOS)
      // - TensorFlow Lite face recognition model
      // - Or cloud API (AWS Rekognition, Google Vision, etc.)
      
      // For now, we'll create a mock embedding based on image URI
      // This is a placeholder - replace with actual face recognition
      // In production, use ML Kit Face Detection or TensorFlow Lite
      
      // Mock feature extraction (in production, use actual ML model)
      const mockEmbedding = this.generateMockEmbedding(imageUri);
      
      return {
        embedding: mockEmbedding,
        confidence: 0.95,
        faceDetected: true,
      };
    } catch (error) {
      console.error('Error extracting face features:', error);
      throw new Error('Failed to extract face features');
    }
  }

  // Generate mock embedding (replace with actual ML model)
  generateMockEmbedding(imageUri) {
    // This is a placeholder - in production, use actual face recognition
    // For demo purposes, we'll create a deterministic hash-based embedding
    let hash = 0;
    const sample = imageUri.substring(imageUri.length - 50); // Use last 50 chars of URI
    for (let i = 0; i < sample.length; i++) {
      const char = sample.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    
    // Generate 128-dimensional embedding (typical for face recognition)
    const embedding = [];
    for (let i = 0; i < 128; i++) {
      const seed = hash + i;
      embedding.push(Math.sin(seed) * 0.5 + 0.5); // Normalize to 0-1
    }
    
    return embedding;
  }

  // Calculate cosine similarity between two embeddings
  calculateSimilarity(embedding1, embedding2) {
    if (embedding1.length !== embedding2.length) {
      return 0;
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i];
      norm1 += embedding1[i] * embedding1[i];
      norm2 += embedding2[i] * embedding2[i];
    }

    norm1 = Math.sqrt(norm1);
    norm2 = Math.sqrt(norm2);

    if (norm1 === 0 || norm2 === 0) {
      return 0;
    }

    return dotProduct / (norm1 * norm2);
  }

  // Register user's face during signup/profile setup
  async registerFace(imageUri, userId) {
    try {
      const features = await this.extractFaceFeatures(imageUri);
      
      if (!features.faceDetected) {
        throw new Error('No face detected in image. Please try again.');
      }

      if (features.confidence < 0.7) {
        throw new Error('Face detection confidence too low. Please ensure good lighting and face visibility.');
      }

      // Store embedding for user
      this.faceEmbeddings[userId] = {
        embedding: features.embedding,
        registeredAt: Date.now(),
        imageUri: imageUri, // Store reference (in production, store securely)
      };

      await this.saveFaceEmbeddings();
      
      return {
        success: true,
        confidence: features.confidence,
      };
    } catch (error) {
      console.error('Error registering face:', error);
      throw error;
    }
  }

  // Verify face against registered face
  async verifyFace(imageUri, userId) {
    try {
      // Check if face verification is enabled
      if (!this.isEnabled) {
        return { verified: true, reason: 'Face verification disabled' };
      }

      // Check if user has registered face
      if (!this.faceEmbeddings[userId]) {
        throw new Error('Face not registered. Please register your face in profile settings.');
      }

      // Extract features from captured image
      const capturedFeatures = await this.extractFaceFeatures(imageUri);
      
      if (!capturedFeatures.faceDetected) {
        return {
          verified: false,
          reason: 'No face detected. Please ensure your face is clearly visible.',
          confidence: 0,
        };
      }

      // Get registered embedding
      const registeredEmbedding = this.faceEmbeddings[userId].embedding;

      // Calculate similarity
      const similarity = this.calculateSimilarity(
        capturedFeatures.embedding,
        registeredEmbedding
      );

      const verified = similarity >= this.similarityThreshold;

      return {
        verified,
        similarity,
        confidence: capturedFeatures.confidence,
        reason: verified 
          ? 'Face verified successfully' 
          : `Face verification failed. Similarity: ${(similarity * 100).toFixed(1)}% (required: ${(this.similarityThreshold * 100).toFixed(1)}%)`,
      };
    } catch (error) {
      console.error('Error verifying face:', error);
      return {
        verified: false,
        reason: error.message || 'Face verification failed',
        confidence: 0,
      };
    }
  }

  // Check if user has registered face
  hasRegisteredFace(userId) {
    return !!this.faceEmbeddings[userId];
  }

  // Enable/disable face verification
  async setEnabled(enabled) {
    this.isEnabled = enabled;
    await this.saveSettings();
  }

  // Get enabled status
  getEnabled() {
    return this.isEnabled;
  }

  // Delete registered face
  async deleteRegisteredFace(userId) {
    try {
      delete this.faceEmbeddings[userId];
      await this.saveFaceEmbeddings();
      return true;
    } catch (error) {
      console.error('Error deleting registered face:', error);
      return false;
    }
  }

  // Update similarity threshold
  setSimilarityThreshold(threshold) {
    if (threshold >= 0 && threshold <= 1) {
      this.similarityThreshold = threshold;
    }
  }

  // Get similarity threshold
  getSimilarityThreshold() {
    return this.similarityThreshold;
  }
}

export default new FaceVerificationService();

