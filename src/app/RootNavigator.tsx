import React from 'react';
import { Modal, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from './HomeScreen';
import SearchScreen from './SearchScreen';
import OnboardingScreen from './OnboardingScreen';
import SettingsScreen from './SettingsScreen';
import WalkthroughTooltip, { TooltipStep } from './WalkthroughTooltip';
import { theme } from './theme';
import { getDatabase } from '../db/database';
import { initializeDatabase } from '../db/migrations/001_init';

const Tab = createBottomTabNavigator();

const WALKTHROUGH_STEPS: TooltipStep[] = [
  {
    title: 'Welcome to Memory Search',
    body: 'Find any screenshot instantly by searching for the text or content inside it. Everything happens on your device — nothing is uploaded.',
    position: 'center',
  },
  {
    title: 'Step 1 — Scan your screenshots',
    body: 'Go to the Library tab and tap "Scan for New Screenshots" first. This finds all your screenshots and saves them to your local index.',
    position: 'bottom',
    yOffset: 140,
    actionLabel: 'Got it',
  },
  {
    title: 'Step 2 — Start Indexing',
    body: 'Tap "Start Indexing" to read the text and visual content inside every screenshot. This takes a few minutes but only needs to be done once.',
    position: 'bottom',
    yOffset: 140,
    actionLabel: 'Got it',
  },
  {
    title: 'Step 3 — Search anything',
    body: 'Once indexed, tap the Search tab and type any word you remember seeing in a screenshot. Results appear instantly.',
    position: 'bottom',
    yOffset: 140,
    actionLabel: "Let's go",
  },
];

function TabNavigator({ onOpenSettings }: { onOpenSettings: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Library"
      screenOptions={({ route }) => ({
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
          fontWeight: theme.fontWeight.semibold,
          marginBottom: 4,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'search';

          if (route.name === 'Search') {
            iconName = focused ? 'search' : 'search-outline';
          } else if (route.name === 'Library') {
            iconName = focused ? 'library' : 'library-outline';
          }

          return (
            <View style={styles.tabIconContainer}>
              {focused && <View style={styles.tabIndicator} />}
              <Ionicons name={iconName} size={22} color={color} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Search"
        component={SearchScreen}
      />
      <Tab.Screen
        name="Library"
        children={() => (
          <HomeScreen onOpenSettings={onOpenSettings} />
        )}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);
  const [showWalkthrough, setShowWalkthrough] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const db = getDatabase();
    initializeDatabase(db);

    const onboardingResult = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'onboarding_complete'"
    );
    const onboardingComplete = onboardingResult.rows?.[0]?.value ?? null;

    const walkthroughResult = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'walkthrough_complete'"
    );
    const walkthroughComplete = walkthroughResult.rows?.[0]?.value ?? null;

    if (!onboardingComplete) {
      setShowOnboarding(true);
    } else if (!walkthroughComplete) {
      setShowWalkthrough(true);
    }

    setReady(true);
  }, []);

  function handleOnboardingComplete() {
    const db = getDatabase();
    db.executeSync(
      "INSERT OR REPLACE INTO app_state (key, value) VALUES ('onboarding_complete', '1')"
    );
    setShowOnboarding(false);
    setShowWalkthrough(true);
  }

  function handleWalkthroughComplete() {
    const db = getDatabase();
    db.executeSync(
      "INSERT OR REPLACE INTO app_state (key, value) VALUES ('walkthrough_complete', '1')"
    );
    setShowWalkthrough(false);
  }

  if (!ready) return null;

  return (
    <>
      <NavigationContainer>
        <TabNavigator onOpenSettings={() => setShowSettings(true)} />
      </NavigationContainer>

      <Modal
        visible={showOnboarding}
        animationType="slide"
        onRequestClose={() => {}}>
        <OnboardingScreen onComplete={handleOnboardingComplete} />
      </Modal>

      <Modal
        visible={showSettings}
        animationType="slide"
        onRequestClose={() => setShowSettings(false)}>
        <SettingsScreen onClose={() => setShowSettings(false)} />
      </Modal>

      <WalkthroughTooltip
        steps={WALKTHROUGH_STEPS}
        visible={showWalkthrough}
        onComplete={handleWalkthroughComplete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 28,
  },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    width: 20,
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.colors.primary,
  },
});