import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  AppState,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from './theme';
import { usePermissions } from '../permissions/usePermissions';
import { checkPermission } from '../permissions/permissionsService';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Props {
  onComplete: () => void;
}

type OnboardingStep = 'welcome' | 'permission';

export default function OnboardingScreen({ onComplete }: Props) {
  const { request } = usePermissions();
  const insets = useSafeAreaInsets();
  const [step, setStep] = React.useState<OnboardingStep>('welcome');
  const [permissionDenied, setPermissionDenied] = React.useState(false);

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        await new Promise(r => setTimeout(r, 500));
        const permission = await checkPermission();
        if (permission === 'granted-full' || permission === 'granted-partial') {
          onComplete();
        }
      }
    });
    return () => subscription.remove();
  }, []);

  async function handleAllow() {
    setPermissionDenied(false);
    await request();
    await new Promise(r => setTimeout(r, 500));
    const permission = await checkPermission();
    if (permission === 'granted-full' || permission === 'granted-partial') {
      onComplete();
    } else {
      setPermissionDenied(true);
    }
  }

  function handleSkip() {
    onComplete();
  }

  if (step === 'welcome') {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.heroSection}>
          <View style={styles.iconWrapper}>
            <View style={styles.iconGlow} />
            <View style={styles.iconContainer}>
              <Text style={styles.iconText}>🔍</Text>
            </View>
          </View>
          <Text style={styles.tagline}>Memory Search</Text>
          <Text style={styles.headline}>Find the screenshot{'\n'}you forgot you saved.</Text>
          <Text style={styles.body}>
            Search the text and content inside your screenshots — entirely on your device.
            Nothing leaves your phone.
          </Text>
        </View>

        <View style={styles.featuresSection}>
          <View style={styles.featureRow}>
            <View style={styles.featureNumberBadge}>
              <Text style={styles.featureNumber}>1</Text>
            </View>
            <Text style={styles.featureText}>Allow access to your screenshots</Text>
          </View>
          <View style={styles.featureRow}>
            <View style={styles.featureNumberBadge}>
              <Text style={styles.featureNumber}>2</Text>
            </View>
            <Text style={styles.featureText}>We index the text and content inside them</Text>
          </View>
          <View style={styles.featureRow}>
            <View style={styles.featureNumberBadge}>
              <Text style={styles.featureNumber}>3</Text>
            </View>
            <Text style={styles.featureText}>Search anything — instantly, on your device</Text>
          </View>
        </View>

        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={styles.allowButton}
            onPress={() => setStep('permission')}
            activeOpacity={0.85}>
            <Text style={styles.allowButtonText}>Get Started</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.heroSection}>
        <View style={styles.permissionIconContainer}>
          <Text style={styles.permissionIconText}>📸</Text>
        </View>
        <Text style={styles.headline}>Allow screenshot access</Text>
        <Text style={styles.body}>
          Memory Search needs access to your photos to read the text and content
          inside your screenshots. Your data never leaves your device.
        </Text>
      </View>

      <View style={styles.featuresSection}>
        <View style={styles.privacyRow}>
          <Text style={styles.privacyDot}>🔒</Text>
          <Text style={styles.featureText}>Only screenshots are read — not your personal photos</Text>
        </View>
        <View style={styles.privacyRow}>
          <Text style={styles.privacyDot}>📵</Text>
          <Text style={styles.featureText}>No internet connection required</Text>
        </View>
        <View style={styles.privacyRow}>
          <Text style={styles.privacyDot}>🗄️</Text>
          <Text style={styles.featureText}>All data stays on this device forever</Text>
        </View>
      </View>

      {permissionDenied && (
        <View style={styles.deniedBanner}>
          <Text style={styles.deniedText}>
            Access was not granted. Memory Search cannot work without photo access.
            Please allow access to continue.
          </Text>
        </View>
      )}

      <View style={styles.bottomSection}>
        <View style={styles.privacyNote}>
          <Text style={styles.privacyNoteText}>
            Memory Search only reads screenshots to build a local search index.
            Your data never leaves your phone.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.allowButton}
          onPress={handleAllow}
          activeOpacity={0.85}>
          <Text style={styles.allowButtonText}>Allow Access to Screenshots</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
          activeOpacity={0.6}>
          <Text style={styles.skipButtonText}>Not now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: 'space-between',
  },
  heroSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: theme.spacing.xl,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xl,
  },
  iconGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: theme.colors.primaryGlow,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.primary,
  },
  iconText: {
    fontSize: 36,
  },
  permissionIconContainer: {
    width: 80,
    height: 80,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.lg,
  },
  permissionIconText: {
    fontSize: 36,
  },
  tagline: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.primary,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  headline: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.textPrimary,
    textAlign: 'center',
    lineHeight: 36,
    marginBottom: theme.spacing.md,
  },
  body: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.regular,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: theme.spacing.sm,
  },
  featuresSection: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  featureNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureNumber: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  featureDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
    flexShrink: 0,
  },
  featureText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  privacyDot: {
    fontSize: 18,
    width: 28,
    textAlign: 'center',
  },
  deniedBanner: {
    backgroundColor: theme.colors.errorDim,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.error,
    marginBottom: theme.spacing.sm,
  },
  deniedText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.error,
    textAlign: 'center',
    lineHeight: 20,
  },
  bottomSection: {
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  privacyNote: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.sm,
  },
  privacyNoteText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    textAlign: 'center',
    lineHeight: 18,
  },
  allowButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    ...theme.shadow.primary,
  },
  allowButtonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    letterSpacing: 0.3,
  },
  skipButton: {
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
  },
  skipButtonText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
  },
});