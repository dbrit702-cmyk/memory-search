import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import RootNavigator from './src/navigation/RootNavigator';
import { runMigrations } from './src/db/migrations/001_init';
import { recoverStaleRun } from './src/db/repositories/indexRunsRepo';
import { pause } from './src/indexer/indexCoordinator';

export default function App() {
  useEffect(() => {
    // Run migrations and recover any stale indexing state on cold start
    const init = async () => {
      await runMigrations();
      await recoverStaleRun();
    };
    init().catch((e) => console.error('Init failed:', e));
  }, []);

  useEffect(() => {
    // Pause indexing when app goes to background
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        pause();
        console.log('[App] Backgrounded — indexing paused');
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="light" backgroundColor="#121212" />
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}