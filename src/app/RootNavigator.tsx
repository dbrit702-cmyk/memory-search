import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import HomeScreen from './HomeScreen';
import { theme } from './theme';

const Tab = createBottomTabNavigator();

function SearchScreen() {
  return null;
}

export default function RootNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        initialRouteName="Library"
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            borderTopWidth: 1,
            height: 56,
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
          component={HomeScreen}
          options={{
            tabBarIcon: ({ color }) => (
              <Text style={{ fontSize: 20, color }}>📚</Text>
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}