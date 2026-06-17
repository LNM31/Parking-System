import React, { useContext, useState, useCallback, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView } from 'react-native';
import { AuthContext } from '../AuthContext';
import { apiFetch } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const VehiclesScreen = ({ navigation }) => {
  const { logout } = useContext(AuthContext);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'My Vehicles',
      headerTitleAlign: 'center',
      headerStyle: { backgroundColor: '#FAFAFA' },
      headerShadowVisible: false,
      headerTitleStyle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1C2A3A',
      },
      headerLeft: () => (
         <TouchableOpacity style={{ marginLeft: 16 }} onPress={() => navigation.canGoBack() ? navigation.goBack() : logout()}>
            <Ionicons name={navigation.canGoBack() ? "arrow-back" : "log-out-outline"} size={24} color="#1C2A3A" />
         </TouchableOpacity>
      ),
      headerRight: () => (
         <TouchableOpacity style={{ marginRight: 16 }} onPress={() => navigation.navigate('CarDetail')}>
            <Ionicons name="add" size={28} color="#C9A25B" />
         </TouchableOpacity>
      )
    });
  }, [navigation, logout]);

  const fetchCars = async () => {
    try {
      setLoading(true);
      const data = await apiFetch('/cars/');
      setCars(data);
    } catch (e) {
      Alert.alert('Error', 'Failed to fetch vehicles');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCars();
    }, [])
  );

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('CarDetail', { car: item })}
    >
      <View style={styles.cardLeft}>
        <View style={styles.countryPatch}>
          <View style={styles.euStarsContainer}>
            <Ionicons name="star" size={4} color="#FFD700" />
            <Ionicons name="star" size={4} color="#FFD700" />
            <Ionicons name="star" size={4} color="#FFD700" />
          </View>
          <Text style={styles.countryText}>RO</Text>
        </View>
        <View style={styles.cardTextContainer}>
          <Text style={styles.plate}>{item.plate_nr}</Text>
          <Text style={styles.nickname}>{item.nickname || item.mark || 'Vehicle'}</Text>
        </View>
      </View>
      
      <View style={styles.cardRight}>
        {item.is_default && (
          <View style={styles.primaryBadge}>
            <Text style={styles.primaryBadgeText}>Primary</Text>
          </View>
        )}
        <TouchableOpacity style={styles.optionsBtn} onPress={() => navigation.navigate('CarDetail', { car: item })}>
          <Ionicons name="ellipsis-vertical" size={20} color="#1C2A3A" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.listHeader}>
      <Text style={styles.mainTitle}>My Vehicles</Text>
      <Text style={styles.mainSubtitle}>These are the license plates associated with your account.</Text>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.listFooter}>
      <TouchableOpacity style={styles.dashedButton} onPress={() => navigation.navigate('CarDetail')}>
        <View style={styles.dashedIconContainer}>
          <Ionicons name="add" size={24} color="#C9A25B" />
        </View>
        <Text style={styles.dashedButtonText}>Add another vehicle</Text>
      </TouchableOpacity>

      <View style={styles.infoBox}>
        <View style={styles.infoIconContainer}>
          <Ionicons name="information" size={16} color="#FFF" />
        </View>
        <View style={styles.infoTextContainer}>
          <Text style={styles.infoTitle}>Important</Text>
          <Text style={styles.infoSubtitle}>You can add up to 5 vehicles to your account.</Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#C9A25B" />
        </View>
      ) : (
        <FlatList
          data={cars}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  listHeader: {
    marginBottom: 24,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 8,
  },
  mainSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    paddingRight: 20,
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 12,
    marginBottom: 16,
    paddingRight: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryPatch: {
    width: 45,
    height: 75,
    backgroundColor: '#0D1E4C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  euStarsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 16,
    justifyContent: 'center',
    marginBottom: 4,
  },
  countryText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cardTextContainer: {
    marginLeft: 16,
    paddingVertical: 12,
  },
  plate: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 4,
  },
  nickname: {
    fontSize: 14,
    color: '#8E8E93',
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  primaryBadge: {
    backgroundColor: '#E6F4EA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 12,
  },
  primaryBadgeText: {
    color: '#34A853',
    fontSize: 12,
    fontWeight: '600',
  },
  optionsBtn: {
    padding: 4,
  },
  listFooter: {
    marginTop: 10,
  },
  dashedButton: {
    borderWidth: 1.5,
    borderColor: '#E8D5B5',
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
    backgroundColor: '#FDFBF7',
  },
  dashedIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#C9A25B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  dashedButtonText: {
    color: '#C9A25B',
    fontSize: 15,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#F4F4F5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'flex-start',
  },
  infoIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1C2A3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C2A3A',
    marginBottom: 4,
  },
  infoSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
  },
});

export default VehiclesScreen;
