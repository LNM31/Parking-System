import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, SafeAreaView, RefreshControl } from 'react-native';
import { AuthContext } from '../AuthContext';
import { apiFetch, buyTokens } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const DashboardScreen = ({ navigation }) => {
  const { userInfo, fetchUserProfile } = useContext(AuthContext);
  const [activeReservations, setActiveReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [buying, setBuying] = useState(false);

  const fetchData = async () => {
    try {
      await fetchUserProfile();
      const active = await apiFetch('/reservations/', { method: 'GET' });
      setActiveReservations(active.filter(r => r.status === 'ACTIVE' || r.status === 'PENDING' || r.status === 'CHECKED_IN'));
    } catch (e) {
      console.log('Error fetching dashboard data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleBuyTokens = async () => {
    try {
      setBuying(true);
      await buyTokens(1);
      await fetchUserProfile();
    } catch (e) {
      console.log('Error buying tokens', e);
    } finally {
      setBuying(false);
    }
  };

  if (!userInfo || loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#C9A66B" />
      </View>
    );
  }

  const primaryCar = userInfo.cars?.find(c => c.is_default) || userInfo.cars?.[0];
  const activeSession = activeReservations.find(r => r.status === 'CHECKED_IN' || r.status === 'ACTIVE');

  const renderPunchCar = (index) => {
    const isDone = index < userInfo.loyalty_sessions;
    return (
      <View key={index} style={[styles.punchCar, isDone ? styles.punchCarDone : styles.punchCarEmpty]}>
        <Ionicons name="car" size={32} color={isDone ? '#C9A66B' : '#dddbd7'} />
        <View style={[styles.punchDot, { backgroundColor: isDone ? '#C9A66B' : '#dddbd7' }]} />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        
        {/* Topbar */}
        <View style={styles.topbar}>
          <View style={styles.topbarRow}>
            <View>
              <Text style={styles.greeting}>Good morning,</Text>
              <Text style={styles.username}>{userInfo.name}</Text>
            </View>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{userInfo.name.substring(0, 2).toUpperCase()}</Text>
            </View>
          </View>

          <View style={styles.tokenPill}>
            <Ionicons name="cash" size={16} color="#C9A66B" />
            <Text style={styles.tokenLabel}>Tokens</Text>
            <Text style={styles.tokenValue}>{userInfo.tokens}</Text>
            <View style={styles.tokenDivider} />
            <TouchableOpacity onPress={handleBuyTokens} disabled={buying}>
              {buying ? <ActivityIndicator size="small" color="#C9A66B" /> : <Text style={styles.tokenBuy}>+ Buy</Text>}
            </TouchableOpacity>
          </View>

          {primaryCar && (
            <View style={styles.vehicleStrip}>
              <View style={styles.carSvgWrap}>
                <Ionicons name="car-sport" size={32} color="rgba(255,255,255,0.75)" />
              </View>
              <View style={styles.plate}>
                <View style={styles.plateEu}>
                  <Text style={styles.plateCc}>RO</Text>
                </View>
                <View style={styles.plateNumWrap}>
                  <Text style={styles.plateNum}>{primaryCar.plate_nr}</Text>
                </View>
              </View>
              <View style={styles.vehicleLabel}>
                <Text style={styles.vehicleName}>{primaryCar.nickname || primaryCar.mark || 'Vehicle'}</Text>
                <Text style={styles.vehicleTagLine}>{primaryCar.is_default ? 'Primary vehicle' : 'Registered vehicle'}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.punchCard}>
            <View style={styles.punchHeader}>
              <Text style={styles.punchTitle}>Loyalty card</Text>
              <Text style={styles.punchProgress}>{userInfo.loyalty_sessions} / 3</Text>
            </View>
            <Text style={styles.punchSub}>Sessions of 1+ hours · {3 - userInfo.loyalty_sessions} more to earn a free token</Text>
            <View style={styles.punchCars}>
              {[0, 1, 2].map(renderPunchCar)}
            </View>
            <View style={styles.punchReward}>
              <Ionicons name="gift" size={15} color="#A67C3D" />
              <Text style={styles.punchRewardText}>Complete 3 sessions to earn <Text style={{fontWeight: '500', color: '#1F2A37'}}>1 free token</Text></Text>
            </View>
          </View>
        </View>

        {activeSession && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current session</Text>
            <View style={styles.activeCard}>
              <View style={styles.activeBadge}>
                <View style={styles.pulse} />
                <Text style={styles.activeBadgeText}>Active</Text>
              </View>
              <Text style={styles.activeLocation}>{activeSession.name || 'Parking Spot'}</Text>
              <Text style={styles.activeSpot}>Vehicle ID: {activeSession.vehicle_id}</Text>
              <View style={styles.activeMeta}>
                <View><Text style={styles.metaLabel}>Started</Text><Text style={styles.metaValue}>{new Date(activeSession.start_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text></View>
                <View><Text style={styles.metaLabel}>Status</Text><Text style={[styles.metaValue, styles.goldText]}>{activeSession.status}</Text></View>
              </View>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <View style={styles.quickActions}>
            <TouchableOpacity style={[styles.qaCard, styles.qaAccent]} onPress={() => navigation.navigate('BookTab')}>
              <View style={[styles.qaIcon, {backgroundColor: 'rgba(255,255,255,0.28)'}]}><Ionicons name="add-circle" size={18} color="#1F2A37" /></View>
              <View><Text style={[styles.qaLabel, {color: '#1F2A37'}]}>New reservation</Text><Text style={[styles.qaSub, {color: 'rgba(31,42,55,0.6)'}]}>Book a spot now</Text></View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.qaCard} onPress={() => navigation.navigate('ProfileTab')}>
              <View style={styles.qaIcon}><Ionicons name="cash" size={18} color="#A67C3D" /></View>
              <View><Text style={styles.qaLabel}>Buy tokens</Text><Text style={styles.qaSub}>Top up balance</Text></View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.qaCard} onPress={() => navigation.navigate('BookingsTab')}>
              <View style={styles.qaIcon}><Ionicons name="bookmarks" size={18} color="#A67C3D" /></View>
              <View><Text style={styles.qaLabel}>My Bookings</Text><Text style={styles.qaSub}>View all bookings</Text></View>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F1ED' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F2F1ED' },
  scrollContent: { paddingBottom: 40 },
  topbar: { backgroundColor: '#1F2A37', padding: 20, paddingTop: 10 },
  topbarRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  greeting: { fontSize: 13, color: 'rgba(255,255,255,0.55)', marginBottom: 2 },
  username: { fontSize: 17, fontWeight: '500', color: '#fff' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#C9A66B', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '500', color: '#1F2A37' },
  tokenPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(201,166,107,0.15)', borderWidth: 0.5, borderColor: 'rgba(201,166,107,0.3)', borderRadius: 20, paddingVertical: 7, paddingHorizontal: 16, marginBottom: 14 },
  tokenLabel: { fontSize: 11, color: 'rgba(255,255,255,0.5)', marginLeft: 8, marginRight: 8 },
  tokenValue: { fontSize: 16, fontWeight: '500', color: '#C9A66B' },
  tokenDivider: { width: 0.5, height: 18, backgroundColor: 'rgba(201,166,107,0.3)', marginHorizontal: 10 },
  tokenBuy: { fontSize: 11, color: '#C9A66B', opacity: 0.75 },
  vehicleStrip: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center' },
  carSvgWrap: { width: 44, alignItems: 'center', marginRight: 14 },
  plate: { flexDirection: 'row', backgroundColor: '#f5f5f3', borderRadius: 6, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)', height: 38, marginRight: 14, overflow: 'hidden' },
  plateEu: { backgroundColor: '#003399', width: 26, alignItems: 'center', justifyContent: 'center' },
  plateCc: { fontSize: 10, fontWeight: '700', color: '#FFD700' },
  plateNumWrap: { justifyContent: 'center', paddingHorizontal: 10 },
  plateNum: { fontSize: 16, fontWeight: '700', color: '#111', letterSpacing: 1 },
  vehicleLabel: { flex: 1 },
  vehicleName: { fontSize: 13, fontWeight: '500', color: '#fff' },
  vehicleTagLine: { fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  section: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: { fontSize: 11, fontWeight: '500', letterSpacing: 1, color: '#4A5A6A', textTransform: 'uppercase', marginBottom: 10 },
  punchCard: { backgroundColor: '#fff', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.07)', borderRadius: 14, padding: 14 },
  punchHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  punchTitle: { fontSize: 13, fontWeight: '500', color: '#1F2A37' },
  punchProgress: { fontSize: 12, color: '#A67C3D', fontWeight: '500' },
  punchSub: { fontSize: 11, color: '#8D949C', marginBottom: 12 },
  punchCars: { flexDirection: 'row', justifyContent: 'space-between' },
  punchCar: { alignItems: 'center' },
  punchDot: { width: 6, height: 6, borderRadius: 3, marginTop: 4 },
  punchReward: { marginTop: 12, paddingTop: 10, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.06)', flexDirection: 'row', alignItems: 'center' },
  punchRewardText: { fontSize: 11, color: '#8D949C', marginLeft: 8 },
  activeCard: { backgroundColor: '#1F2A37', borderRadius: 14, padding: 16 },
  activeBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(39,180,100,0.18)', borderWidth: 0.5, borderColor: 'rgba(39,180,100,0.3)', borderRadius: 20, paddingVertical: 3, paddingHorizontal: 10, marginBottom: 10 },
  pulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#3fd47a', marginRight: 5 },
  activeBadgeText: { fontSize: 11, color: '#3fd47a' },
  activeLocation: { fontSize: 15, fontWeight: '500', color: '#fff', marginBottom: 3 },
  activeSpot: { fontSize: 12, color: 'rgba(255,255,255,0.45)', marginBottom: 14 },
  activeMeta: { flexDirection: 'row', justifyContent: 'space-between', paddingRight: 40 },
  metaLabel: { fontSize: 10, color: 'rgba(255,255,255,0.4)', marginBottom: 2 },
  metaValue: { fontSize: 14, fontWeight: '500', color: '#fff' },
  goldText: { color: '#C9A66B' },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  qaCard: { width: '48%', backgroundColor: '#fff', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.07)', borderRadius: 12, padding: 14, marginBottom: 10 },
  qaAccent: { backgroundColor: '#C9A66B', borderColor: 'transparent' },
  qaIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#faf3e6', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  qaLabel: { fontSize: 13, fontWeight: '500', color: '#1F2A37' },
  qaSub: { fontSize: 11, color: '#8D949C' },
});

export default DashboardScreen;
