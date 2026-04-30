import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  View,
  StyleSheet,
  Animated,
  Image,
  Dimensions,
} from 'react-native';
import RootNavigator from './src/app/RootNavigator';
import { theme } from './src/app/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

SplashScreen.preventAutoHideAsync();

export default function App() {
  const [appReady, setAppReady] = React.useState(false);
  const splashOpacity = React.useRef(new Animated.Value(1)).current;
  const splashScale = React.useRef(new Animated.Value(0.92)).current;
  const appOpacity = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    async function prepare() {
      await SplashScreen.hideAsync();
      setAppReady(true);

      Animated.parallel([
        Animated.timing(splashScale, {
          toValue: 1.12,
          duration: 2800,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(1800),
          Animated.timing(splashOpacity, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.delay(1800),
          Animated.timing(appOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }

    prepare();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={theme.colors.background} />

      <Animated.View style={[styles.appContainer, { opacity: appOpacity }]}>
        {appReady && <RootNavigator />}
      </Animated.View>

      <Animated.View
        style={[
          styles.splashContainer,
          {
            opacity: splashOpacity,
          },
        ]}
        pointerEvents="none">
        <Animated.View
          style={[
            styles.splashContent,
            {
              transform: [{ scale: splashScale }],
            },
          ]}>
          <Image
            source={require('./assets/splash-icon.png')}
            style={styles.splashImage}
            resizeMode="contain"
          />
        </Animated.View>
      </Animated.View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashImage: {
    width: SCREEN_WIDTH * 0.75,
    height: SCREEN_WIDTH * 0.75,
  },
});