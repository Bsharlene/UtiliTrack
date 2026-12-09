import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { Loading, Screen, Title, Subtitle, Button, Brand, colors, fonts } from '../components/ui';
import { logOut } from '../data/api';

import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import JoinRoomScreen from '../screens/JoinRoomScreen';
import RatesScreen from '../screens/RatesScreen';
import HomeScreen from '../screens/HomeScreen';
import NewReadingScreen from '../screens/NewReadingScreen';
import BatchReadingScreen from '../screens/BatchReadingScreen';
import BillPreviewScreen from '../screens/BillPreviewScreen';
import BillDetailsScreen from '../screens/BillDetailsScreen';
import HistoryScreen from '../screens/HistoryScreen';
import UsageChartScreen from '../screens/UsageChartScreen';
import SummaryScreen from '../screens/SummaryScreen';
import RoomsScreen from '../screens/RoomsScreen';
import RoomFormScreen from '../screens/RoomFormScreen';
import InviteTenantScreen from '../screens/InviteTenantScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const headerOptions = {
  headerStyle: { backgroundColor: colors.bg2 },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.heading, fontSize: 17 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};

const icon = (name) => {
  const TabIcon = ({ focused, color }) => <Ionicons name={focused ? name : `${name}-outline`} size={22} color={color} />;
  return TabIcon;
};

const tabOptions = {
  ...headerOptions,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.muted,
  tabBarStyle: {
    backgroundColor: 'rgba(11,17,25,0.97)',
    borderTopColor: colors.border,
    height: 70,
    paddingTop: 6,
    paddingBottom: 10,
  },
  tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16, paddingBottom: 2 },
  sceneStyle: { backgroundColor: colors.bg },
};

function MainTabs() {
  const { profile } = useAuth();
  const isOwner = profile.role === 'household' || profile.role === 'landlord';
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: icon('home'), title: 'UtiliTrack', tabBarLabel: 'Home' }} />
      {isOwner ? (
        <Tab.Screen
          name="Read"
          component={profile.role === 'landlord' ? BatchReadingScreen : NewReadingScreen}
          options={{ tabBarIcon: icon('create'), title: 'New reading', tabBarLabel: 'Read' }}
        />
      ) : null}
      {profile.role === 'landlord' ? (
        <Tab.Screen name="Rooms" component={RoomsScreen} options={{ tabBarIcon: icon('bed') }} />
      ) : null}
      <Tab.Screen name="History" component={HistoryScreen} options={{ tabBarIcon: icon('time') }} />
      <Tab.Screen name="Summary" component={SummaryScreen} options={{ tabBarIcon: icon('stats-chart'), title: 'Cycle summary', tabBarLabel: 'Summary' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarIcon: icon('person-circle') }} />
    </Tab.Navigator>
  );
}

function ProblemScreen({ title, text }) {
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ marginTop: 40, marginBottom: 24 }}><Brand size="md" /></View>
      <Title>{title}</Title>
      <Subtitle>{text}</Subtitle>
      <Button title="Log out" variant="secondary" onPress={logOut} />
    </Screen>
  );
}

export default function RootNavigator() {
  const { user, profile, initializing, profileError } = useAuth();

  if (initializing) return <Loading text="Loading UtiliTrack…" />;

  if (!user) {
    return (
      <Stack.Navigator screenOptions={headerOptions}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
        <Stack.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Create account' }} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Reset password' }} />
      </Stack.Navigator>
    );
  }

  if (profileError) return <ProblemScreen title="Could not load your account" text={profileError} />;
  if (!profile) return <Loading text="Setting up your account…" />;
  if (profile.role === 'admin') {
    return <ProblemScreen title="Admin account" text="Admin accounts use the UtiliTrack admin website, not the mobile app." />;
  }

  if (profile.role === 'tenant' && !profile.roomId) {
    return (
      <Stack.Navigator screenOptions={headerOptions}>
        <Stack.Screen name="JoinRoom" component={JoinRoomScreen} options={{ title: 'Join your room' }} />
      </Stack.Navigator>
    );
  }

  if (!profile.setupDone) {
    return (
      <Stack.Navigator screenOptions={headerOptions}>
        <Stack.Screen name="RatesSetup" component={RatesScreen} initialParams={{ firstRun: true }} options={{ title: 'Set up your rates' }} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="NewReading" component={NewReadingScreen} options={{ title: 'New reading' }} />
      <Stack.Screen name="BatchReading" component={BatchReadingScreen} options={{ title: 'Batch reading' }} />
      <Stack.Screen name="BillPreview" component={BillPreviewScreen} options={{ title: 'Bill preview' }} />
      <Stack.Screen name="BillDetails" component={BillDetailsScreen} options={{ title: 'Bill details' }} />
      <Stack.Screen name="UsageChart" component={UsageChartScreen} options={{ title: 'Usage chart' }} />
      <Stack.Screen name="RoomForm" component={RoomFormScreen} options={{ title: 'Room' }} />
      <Stack.Screen name="InviteTenant" component={InviteTenantScreen} options={{ title: 'Invite tenant' }} />
      <Stack.Screen name="Rates" component={RatesScreen} options={{ title: 'Rates and charges' }} />
    </Stack.Navigator>
  );
}
