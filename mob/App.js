import React, { useContext } from 'react';
import { ActivityIndicator, View, TouchableOpacity } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, AuthContext } from './src/AuthContext';

import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import BookingsScreen from './src/screens/BookingsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import VehiclesScreen from './src/screens/VehiclesScreen';
import CarDetailScreen from './src/screens/CarDetailScreen';
import ReservationScreen from './src/screens/ReservationScreen';
import AdminScreen from './src/screens/AdminScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ProfileStack = createNativeStackNavigator();

const ProfileStackScreen = () => {
  const { logout } = useContext(AuthContext);
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: '#FAFAFA' },
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: 18, fontWeight: '700', color: '#1C2A3A' },
        headerTintColor: '#1C2A3A',
      }}
    >
      <ProfileStack.Screen 
        name="Profile" 
        component={ProfileScreen} 
        options={{ 
          title: 'Profile',
          headerRight: () => (
            <TouchableOpacity style={{ marginRight: 16 }} onPress={logout}>
              <Ionicons name="log-out-outline" size={24} color="#1C2A3A" />
            </TouchableOpacity>
          )
        }} 
      />
      <ProfileStack.Screen 
        name="Vehicles" 
        component={VehiclesScreen} 
        options={{ title: 'My Vehicles' }} 
      />
      <ProfileStack.Screen 
        name="CarDetail" 
        component={CarDetailScreen} 
        options={({ route }) => ({ title: route.params?.car ? 'Edit Car' : 'Add Car' })} 
      />
    </ProfileStack.Navigator>
  );
};

const MainTabs = () => {
  const { userInfo, logout } = useContext(AuthContext);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'DashboardTab') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'BookTab') iconName = focused ? 'add-circle' : 'add-circle-outline';
          else if (route.name === 'BookingsTab') iconName = focused ? 'bookmarks' : 'bookmarks-outline';
          else if (route.name === 'ProfileTab') iconName = focused ? 'person' : 'person-outline';
          else if (route.name === 'AdminTab') iconName = focused ? 'shield-checkmark' : 'shield-checkmark-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#C9A25B',
        tabBarInactiveTintColor: 'gray',
        headerShown: true, // We want titles for tabs
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: '#FAFAFA' },
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: 18, fontWeight: '700', color: '#1C2A3A' },
        headerRight: () => (
          <TouchableOpacity style={{ marginRight: 16 }} onPress={logout}>
            <Ionicons name="log-out-outline" size={24} color="#1C2A3A" />
          </TouchableOpacity>
        ),
      })}
    >
      <Tab.Screen name="DashboardTab" component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="BookTab" component={ReservationScreen} options={{ title: 'Book' }} />
      <Tab.Screen name="BookingsTab" component={BookingsScreen} options={{ title: 'My Bookings' }} />
      <Tab.Screen name="ProfileTab" component={ProfileStackScreen} options={{ title: 'Profile', headerShown: false }} />
      {userInfo?.is_admin && (
        <Tab.Screen name="AdminTab" component={AdminScreen} options={{ title: 'Admin' }} />
      )}
    </Tab.Navigator>
  );
};

const AppNav = () => {
  const { userToken, isLoading } = useContext(AuthContext);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#C9A25B" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShadowVisible: false }}>
        {userToken == null ? (
          // Unauthenticated Stack
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: '', headerBackTitle: 'Login' }} />
          </>
        ) : (
          // Authenticated Stack
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppNav />
    </AuthProvider>
  );
}
