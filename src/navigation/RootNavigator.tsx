import React, { useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import LibraryScreen from '../screens/LibraryScreen';
import SearchScreen from '../screens/SearchScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import { countOcrResults } from '../db/repositories/ocrResultsRepo';
import { checkPermission } from '../services/permissionsService';

const Tab = createBottomTabNavigator();

export default function RootNavigator() {
  const [ready, setReady] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [initialRoute, setInitialRoute] = useState<'Search' | 'Library'>('Library');

  useEffect(() => {
    const init = async () => {
      const permission = await checkPermission();
      const isGranted =
        permission.status === 'granted_full' ||
        permission.status === 'granted_partial';

      if (!isGranted) {
        // Show onboarding if permission not yet granted
        setShowOnboarding(true);
        setReady(true);
        return;
      }

      // Permission already granted — decide initial tab
      const count = await countOcrResults();
      setInitialRoute(count > 0 ? 'Search' : 'Library');
      setReady(true);
    };

    init().catch(console.error);
  }, []);

  if (!ready) return null;

  if (showOnboarding) {
    return (
      <OnboardingScreen
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  return (
    <Tab.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textHint,
      }}
    >
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Library"
        component={LibraryScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="images-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}