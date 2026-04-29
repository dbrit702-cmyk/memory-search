import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { usePermissions } from '../permissions/usePermissions';
import { screenshotSource } from '../media/screenshotSource';
import { theme } from './theme';
import { open } from '@op-engineering/op-sqlite';
import TextRecognition from '@react-native-ml-kit/text-recognition';

export default function HomeScreen() {
  const { permissionState, request, openAppSettings } = usePermissions();
  const [count, setCount] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [testResults, setTestResults] = React.useState<string[]>([]);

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

  function log(msg: string) {
    setTestResults(prev => [...prev, msg]);
  }

  async function runSmokeTests() {
    setTestResults([]);
    log('Starting smoke tests...');

    // TEST 1 - URI BEHAVIOR
    try {
      log('--- TEST 1: URI Behavior ---');
      const { assets } = await screenshotSource.listAssets();
      if (assets.length > 0) {
        const uri = assets[0].uri;
        log('URI type: ' + uri.substring(0, 30));
        if (uri.startsWith('file://')) {
          log('PASSED TEST 1: file:// URI detected');
        } else if (uri.startsWith('content://')) {
          log('WARNING TEST 1: content:// URI - toFileUri() will be needed');
        } else {
          log('WARNING TEST 1: Unknown URI type');
        }
      } else {
        log('WARNING TEST 1: No assets found');
      }
    } catch (e: any) {
      log('FAILED TEST 1: ' + e.message);
    }

    // TEST 2 - OCR LINKAGE
    try {
      log('--- TEST 2: OCR Linkage ---');
      const { assets } = await screenshotSource.listAssets();
      if (assets.length > 0) {
        const asset = assets[0];
        const uri = asset.uri.startsWith('file://')
          ? asset.uri
          : await screenshotSource.resolveUri(asset);
        log('OCR URI: ' + uri.substring(0, 30));
        const result = await TextRecognition.recognize(uri);
        log('PASSED TEST 2: OCR returned ' + result.blocks.length + ' blocks');
        if (result.text.length > 0) {
          log('Sample text: ' + result.text.substring(0, 50));
        } else {
          log('Note: No text found in first screenshot');
        }
      } else {
        log('WARNING TEST 2: No assets found');
      }
    } catch (e: any) {
      log('FAILED TEST 2: ' + e.message);
    }

    // TEST 3 - FTS5 VERIFICATION
    try {
      log('--- TEST 3: FTS5 Verification ---');
      const db = open({ name: 'smoke_test.db' });
      db.execute('CREATE VIRTUAL TABLE IF NOT EXISTS fts_check USING fts5(content)');
      db.execute("INSERT INTO fts_check VALUES ('hello world')");
      const result = db.execute("SELECT * FROM fts_check WHERE fts_check MATCH 'hello'") as any;
      const pragmaResult = db.execute('PRAGMA compile_options') as any;
      log('TEST 3 result keys: ' + Object.keys(result).join(', '));
      log('TEST 3 result: ' + JSON.stringify(result).substring(0, 150));
      const options: string[] = pragmaResult.rows?._array?.map((r: any) => r.compile_option)
        ?? pragmaResult.rows?.map((r: any) => r.compile_option)
        ?? [];
      const hasFts5 = options.some((o: string) => o.includes('FTS5'));
      db.execute('DROP TABLE IF EXISTS fts_check');
      db.close();
      log('PASSED TEST 3: FTS5 compiled and query ran');
      log('FTS5 in compile options: ' + (hasFts5 ? 'YES' : 'NOT FOUND'));
    } catch (e: any) {
      log('FAILED TEST 3: ' + e.message);
    }

    // TEST 4 - INSERT PERFORMANCE
    try {
      log('--- TEST 4: Insert Performance ---');
      const db = open({ name: 'perf_test.db' });
      db.execute('CREATE TABLE IF NOT EXISTS perf_test (id INTEGER PRIMARY KEY, val TEXT)');
      const start = Date.now();
      await db.transaction(async (tx) => {
        for (let i = 0; i < 5000; i++) {
          tx.execute('INSERT INTO perf_test VALUES (?, ?)', [i, 'value_' + i]);
        }
      });
      const elapsed = Date.now() - start;
      db.execute('DROP TABLE perf_test');
      db.close();
      if (elapsed < 1000) {
        log('PASSED TEST 4: 5000 inserts in ' + elapsed + 'ms');
      } else {
        log('SLOW TEST 4: 5000 inserts took ' + elapsed + 'ms (over 1000ms)');
      }
    } catch (e: any) {
      log('FAILED TEST 4: ' + e.message);
    }

    log('--- Smoke tests complete ---');
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {permissionState === 'unknown' && (
        <View style={styles.center}>
          <Text style={styles.headline}>Search what you remember</Text>
          <Text style={styles.body}>
            Memory Search reads your screenshots and indexes the text entirely
            on your device. Nothing is uploaded or shared.
          </Text>
          <View style={styles.pills}>
            <Text style={styles.pill}>On-device only</Text>
            <Text style={styles.pill}>No cloud</Text>
            <Text style={styles.pill}>No account</Text>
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
                Limited access - only some images visible. Tap to grant full access.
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
              <Text style={styles.countNumber}>{count ?? '-'}</Text>
            </>
          )}
          <TouchableOpacity style={styles.testButton} onPress={runSmokeTests}>
            <Text style={styles.buttonText}>Run Smoke Tests</Text>
          </TouchableOpacity>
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

      {testResults.length > 0 && (
        <View style={styles.testResults}>
          {testResults.map((result, index) => (
            <Text key={index} style={styles.testResultText}>
              {result}
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flexGrow: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.md,
    minHeight: 400,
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
  testButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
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
  testResults: {
    margin: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
  },
  testResultText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginBottom: 4,
    fontFamily: 'monospace',
  },
});