// Example of how to use the colors file in any component
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const ColorExample = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Color Usage Example</Text>
      
      <TouchableOpacity style={styles.primaryButton}>
        <Text style={styles.buttonText}>Primary Button</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.successButton}>
        <Text style={styles.buttonText}>Success Button</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.warningButton}>
        <Text style={styles.buttonText}>Warning Button</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.errorButton}>
        <Text style={styles.buttonText}>Error Button</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 20,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: '#667eea',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  successButton: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  warningButton: {
    backgroundColor: '#FF9800',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  errorButton: {
    backgroundColor: '#F44336',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ColorExample;
