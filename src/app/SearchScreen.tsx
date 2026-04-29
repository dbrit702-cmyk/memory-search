import React from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { theme } from './theme';
import { search, SearchResult } from '../search/searchService';
import { countIndexed } from '../db/repositories/ocrResultsRepo';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function SearchScreen() {
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searched, setSearched] = React.useState(false);
  const [indexedCount, setIndexedCount] = React.useState(0);
  const [selectedUri, setSelectedUri] = React.useState<string | null>(null);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    setIndexedCount(countIndexed());
  }, []);

  function handleQueryChange(text: string) {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.trim().length === 0) {
      setResults([]);
      setSearched(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      runSearch(text);
    }, 300);
  }

  function runSearch(text: string) {
    setSearching(true);
    try {
      const found = search(text);
      setResults(found);
      setSearched(true);
    } catch (e) {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function renderSnippet(snippet: string) {
    const parts = snippet.split(/(\[[^\]]*\])/g);
    return (
      <Text style={styles.snippetText}>
        {parts.map((part, i) => {
          if (part.startsWith('[') && part.endsWith(']')) {
            return (
              <Text key={i} style={styles.snippetHighlight}>
                {part.slice(1, -1)}
              </Text>
            );
          }
          return <Text key={i}>{part}</Text>;
        })}
      </Text>
    );
  }

  function renderResult({ item }: { item: SearchResult }) {
    const date = new Date(item.created_at).toLocaleDateString();
    return (
      <TouchableOpacity
        style={styles.resultCard}
        onPress={() => setSelectedUri(item.uri)}
        activeOpacity={0.7}>
        <Image
          source={{ uri: item.uri }}
          style={styles.thumbnail}
          contentFit="cover"
        />
        <View style={styles.resultInfo}>
          {renderSnippet(item.snippet)}
          <Text style={styles.resultDate}>{date}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.searchBar}
          placeholder="Search your screenshots"
          placeholderTextColor={theme.colors.textHint}
          value={query}
          onChangeText={handleQueryChange}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setQuery('');
              setResults([]);
              setSearched(false);
            }}>
            <Text style={styles.clearButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {results.length > 0 && (
        <Text style={styles.resultCount}>
          {results.length} result{results.length === 1 ? '' : 's'}
        </Text>
      )}

      {indexedCount > 0 && query.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyHeadline}>Search your screenshots</Text>
          <Text style={styles.emptyBody}>
            {indexedCount} screenshot{indexedCount === 1 ? '' : 's'} indexed
          </Text>
        </View>
      )}

      {indexedCount === 0 && query.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyHeadline}>Ready to index your screenshots</Text>
          <Text style={styles.emptyBody}>
            Tap Scan Now on the Library tab to begin. Indexing happens entirely
            on your device.
          </Text>
        </View>
      )}

      {searching && (
        <ActivityIndicator
          size="large"
          color={theme.colors.primary}
          style={styles.spinner}
        />
      )}

      {searched && !searching && results.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyHeadline}>No results for "{query}"</Text>
          <Text style={styles.emptyBody}>
            Try different keywords, or check that screenshots are indexed on
            the Library tab.
          </Text>
        </View>
      )}

      {results.length > 0 && (
        <FlatList
          data={results}
          keyExtractor={item => String(item.id)}
          renderItem={renderResult}
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <Modal
        visible={selectedUri !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedUri(null)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedUri(null)}>
          <Image
            source={{ uri: selectedUri ?? '' }}
            style={styles.fullImage}
            contentFit="contain"
          />
          <Text style={styles.modalDismiss}>Tap anywhere to close</Text>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  searchBar: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  clearButton: {
    marginLeft: theme.spacing.sm,
    padding: theme.spacing.sm,
  },
  clearButtonText: {
    color: theme.colors.textHint,
    fontSize: theme.fontSize.md,
  },
  resultCount: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  emptyHeadline: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  emptyBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  spinner: {
    marginTop: theme.spacing.xl,
  },
  resultsList: {
    padding: theme.spacing.md,
  },
  resultCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
    overflow: 'hidden',
  },
  thumbnail: {
    width: 80,
    height: 80,
  },
  resultInfo: {
    flex: 1,
    padding: theme.spacing.sm,
    justifyContent: 'space-between',
  },
  snippetText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  snippetHighlight: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  resultDate: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    marginTop: theme.spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.85,
  },
  modalDismiss: {
    color: theme.colors.textHint,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.md,
  },
});