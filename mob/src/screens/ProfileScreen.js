import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { AuthContext } from '../AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { buyTokens } from '../api';

const ProfileScreen = ({ navigation }) => {
  const { userInfo, fetchUserProfile, logout } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchUserProfile();
    }, [])
  );

  const handleBuyTokens = async () => {
    try {
      setLoading(true);
      await buyTokens(10); // Buy 10 tokens for mock payment
      await fetchUserProfile();
      Alert.alert('Success', 'Successfully purchased 10 tokens!');
    } catch (e) {
      Alert.alert('Error', 'Failed to buy tokens');
    } finally {
      setLoading(false);
    }
  };

  if (!userInfo) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#C9A25B" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        
        {/* User Info Header */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{userInfo.name.substring(0, 2).toUpperCase()}</Text>
          </View>
          <Text style={styles.userName}>{userInfo.name}</Text>
          <Text style={styles.userEmail}>{userInfo.email}</Text>
          <Text style={styles.userPhone}>{userInfo.phone_nr}</Text>
        </View>

        {/* Tokens & Loyalty Info */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconWrap}>
              <Ionicons name="cash" size={24} color="#C9A25B" />
            </View>
            <Text style={styles.statValue}>{userInfo.tokens}</Text>
            <Text style={styles.statLabel}>Tokens</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIconWrap}>
              <Ionicons name="star" size={24} color="#C9A25B" />
            </View>
            <Text style={styles.statValue}>{userInfo.loyalty_sessions} / 3</Text>
            <Text style={styles.statLabel}>Loyalty Progress</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Actions</Text>
          
          <TouchableOpacity style={styles.actionBtn} onPress={handleBuyTokens} disabled={loading}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(201,162,91,0.1)' }]}>
              <Ionicons name="card" size={20} color="#C9A25B" />
            </View>
            <Text style={styles.actionText}>Buy Tokens (10)</Text>
            {loading ? <ActivityIndicator color="#C9A25B" size="small" /> : <Ionicons name="chevron-forward" size={20} color="#8D949C" />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Vehicles')}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(31,42,55,0.1)' }]}>
              <Ionicons name="car" size={20} color="#1F2A37" />
            </View>
            <Text style={styles.actionText}>My Vehicles</Text>
            <Ionicons name="chevron-forward" size={20} color="#8D949C" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={logout}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(255,59,48,0.1)' }]}>
              <Ionicons name="log-out" size={20} color="#FF3B30" />
            </View>
            <Text style={[styles.actionText, { color: '#FF3B30' }]}>Logout</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F1ED',
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#C9A66B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2A37',
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2A37',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#8D949C',
    marginBottom: 2,
  },
  userPhone: {
    fontSize: 14,
    color: '#8D949C',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginHorizontal: 5,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.07)',
  },
  statIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#faf3e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2A37',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: '#8D949C',
  },
  section: {
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5A6A',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 15,
    marginLeft: 5,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.07)',
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  actionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2A37',
  },
});

export default ProfileScreen;
