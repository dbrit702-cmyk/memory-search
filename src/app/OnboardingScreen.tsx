import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { theme } from './theme';
import { usePermissions } from '../permissions/usePermissions';

interface Props {
  onComplete: () => void;
}

export default function OnboardingScreen({ onComplete }: Props) {
  const { request } = usePermissions();

  async function handleAllow() {
    await request();
    onComplete();
  }

  function handleSkip() {
    onComplete();
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>🔍</Text>
        </View>

        <Text style={styles.headline}>Search what you remember</Text>

        <Text style={styles.body}>
          Memory Search reads your screenshots and indexes the text — entirely
          on your device. Nothing is uploaded or shared.
        </Text>

        <View style={styles.pills}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>🔒  On-device only</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>☁  No cloud</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>👤  No account</Text>
          </View>
        </View>

        <Text style={styles.rationaleText}>
          To scan your screenshots, we need permission to access your photos.
          We only read text from images on your device to build the search index.
        </Text>

        <TouchableOpacity style={styles.allowButton} onPress={handleAllow}>
          <Text style={styles.allowButtonText}>Allow Access</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
          <Text style={styles.skipButtonText}>Not now</Text>
        </TouchableOpacity>

        <View style={styles.privacyContainer}>
          <Text style={styles.privacyText}>
            All processing happens on this device. Your screenshots are never
            uploaded, shared, or accessible outside this app.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.lg,
  },
  icon: {
    fontSize: 40,
  },
  headline: {
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  body: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: theme.spacing.lg,
  },
  pills: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  pill: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.lg,
  },
  pillText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  rationaleText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: theme.spacing.xl,
  },
  allowButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    width: '100%',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  allowButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  skipButton: {
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  skipButtonText: {
    color: theme.colors.textHint,
    fontSize: theme.fontSize.sm,
  },
  privacyContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    width: '100%',
  },
  privacyText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});