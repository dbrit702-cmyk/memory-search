import React from 'react';
import { Modal } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from './HomeScreen';
import SearchScreen from './SearchScreen';
import OnboardingScreen from './OnboardingScreen';
import SettingsScreen from './SettingsScreen';
import { theme } from './theme';
import { getDatabase } from '../db/database';
import { initializeDatabase } from '../db/migrations/001_init';

const Tab = createBottomTabNavigator();

function TabNavigator() {
  const insets = useSafeAreaInsets();
  const [showSettings, setShowSettings] = React.useState(false);

  return (
    <>
      <Tab.Navigator
        initialRouteName="Library"
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            borderTopWidth: 1,
            paddingBottom: insets.bottom,
            height: 56 + insets.bottom,
          },
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.textHint,
          tabBarLabelStyle: {
            fontSize: theme.fontSize.xs,
            fontWeight: '600',
          },
        }}
      >
        <Tab.Screen
          name="Search"
          component={SearchScreen}
          options={{
            tabBarIcon: ({ color }) => (
              <Text style={{ fontSize: 20, color }}>🔍</Text>
            ),
          }}
        />
        <Tab.Screen
          name="Library"
          children={() => (
            <HomeScreen onOpenSettings={() => setShowSettings(true)} />
          )}
          options={{
            tabBarIcon: ({ color }) => (
              <Text style={{ fontSize: 20, color }}>📚</Text>
            ),
          }}
        />
      </Tab.Navigator>

      <Modal
        visible={showSettings}
        animationType="slide"
        onRequestClose={() => setShowSettings(false)}>
        <SettingsScreen onClose={() => setShowSettings(false)} />
      </Modal>
    </>
  );
}

export default function RootNavigator() {
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const db = getDatabase();
    initializeDatabase(db);

    const result = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'onboarding_complete'"
    );
    const completed = result.rows?.[0]?.value ?? null;

    if (!completed) {
      setShowOnboarding(true);
    }

    setReady(true);
  }, []);

  function handleOnboardingComplete() {
    const db = getDatabase();
    db.executeSync(
      "INSERT OR REPLACE INTO app_state (key, value) VALUES ('onboarding_complete', '1')"
    );
    setShowOnboarding(false);
  }

  if (!ready) return null;

  return (
    <>
      <NavigationContainer>
        <TabNavigator />
      </NavigationContainer>

      <Modal
        visible={showOnboarding}
        animationType="slide"
        onRequestClose={() => {}}>
        <OnboardingScreen onComplete={handleOnboardingComplete} />
      </Modal>
    </>
  );
}