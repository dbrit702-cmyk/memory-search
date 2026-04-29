import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { usePermissions } from '../permissions/usePermissions';
import { screenshotSource } from '../media/screenshotSource';
import { theme } from './theme';

export default function HomeScreen() {
  const { permissionState, request, openAppSettings } = usePermissions();
  const [count, setCount] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (permissionState === 'granted-full' || permissionState === 'granted-partial') {
      countScreenshots();
    }
  }, [permissionState]);

  async function countScreenshots() {
    setLoading(true);
    let total = 0;
    let cursor: string | undefined = undefined;
    try {
      do {
        const { assets, nextCursor } = await screenshotSource.listAssets(cursor);
        total += assets.length;
        cursor = nextCursor;
      } while (cursor);
      setCount(total);
    } catch (e) {
      setCount(0);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      {permissionState === 'unknown' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Search what you remember</Text>
          <Text style={styles.body}>
            Memory Search reads your screenshots and indexes the text — entirely
            on your device. Nothing is uploaded or shared.
          </Text>
          <View style={styles.pills}>
            <Text style={styles.pill}>🔒 On-device only</Text>
            <Text style={styles.pill}>☁️ No cloud</Text>
            <Text style={styles.pill}>👤 No account</Text>
          </View>
          <TouchableOpacity style={styles.button} onPress={request}>
            <Text style={styles.buttonText}>Allow Access</Text>
          </TouchableOpacity>
        </View>
      )}

      {(permissionState === 'granted-full' || permissionState === 'granted-partial') && (
        <View style={styles.center}>
          {permissionState === 'granted-partial' && (
            <View style={styles.amberBanner}>
              <Text style={styles.amberText}>
                Limited access — only some images visible. Tap to grant full
                access.
              </Text>
              <TouchableOpacity onPress={openAppSettings}>
                <Text style={styles.amberLink}>Grant Full Access</Text>
              </TouchableOpacity>
            </View>
          )}
          {loading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          ) : (
            <>
              <Text style={styles.countLabel}>Screenshots found</Text>
              <Text style={styles.countNumber}>{count ?? '—'}</Text>
            </>
          )}
        </View>
      )}

      {permissionState === 'denied' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Permission needed</Text>
          <Text style={styles.body}>
            Memory Search needs access to your screenshots to index them.
          </Text>
          <TouchableOpacity style={styles.button} onPress={request}>
            <Text style={styles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {permissionState === 'blocked' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Permission blocked</Text>
          <Text style={styles.body}>
            Please open Settings and grant photo access to Memory Search.
          </Text>
          <TouchableOpacity style={styles.button} onPress={openAppSettings}>
            <Text style={styles.buttonText}>Open Settings</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.md,
  },
  headline: {
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  body: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
    lineHeight: 20,
  },
  pills: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  pill: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.sm,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  countLabel: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.sm,
  },
  countNumber: {
    fontSize: 64,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  amberBanner: {
    backgroundColor: theme.colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.amber,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    marginBottom: theme.spacing.lg,
    width: '100%',
  },
  amberText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  amberLink: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
});