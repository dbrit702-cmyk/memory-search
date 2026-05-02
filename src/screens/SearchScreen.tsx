import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';
import { search, SearchResult } from '../search/searchService';
import ResultDetailScreen from './ResultDetailScreen';
import { isRunning } from '../indexer/indexCoordinator';

const EXAMPLE_CHIPS = [
  'receipt', 'tracking', 'address',
  'wifi', 'qr code', 'gcash',
];

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function chipColor(source: string): string {
  switch (source) {
    case 'text': return colors.primary;
    case 'visual': return '#9C27B0';
    case 'code': return '#FF6F00';
    case 'date': return '#00897B';
    default: return colors.textHint;
  }
}

function SnippetText({ text }: { text: string }) {
  const parts = text.split(/(<mark>.*?<\/mark>)/g);
  return (
    <Text style={styles.resultSnippet} numberOfLines={2}>
      {parts.map((part, i) => {
        if (part.startsWith('<mark>')) {
          const inner = part.replace(/<\/?mark>/g, '');
          return (
            <Text key={i} style={styles.resultSnippetHighlight}>
              {inner}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!text.trim()) {
      setResults([]);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      const found = await search(text);
      setResults(found);
      setHasSearched(true);
      setLoading(false);
    }, 300);
  }, []);

  const handleChipPress = useCallback((chip: string) => {
    setQuery(chip);
    handleQueryChange(chip);
  }, [handleQueryChange]);

  const renderResult = useCallback(({ item }: { item: SearchResult }) => (
    <TouchableOpacity
      style={styles.resultCard}
      onPress={() => setSelectedResult(item)}
      activeOpacity={0.7}
    >
      <Image
        source={{ uri: item.uri }}
        style={styles.thumbnail}
        contentFit="cover"
      />
      <View style={styles.resultContent}>
        <View style={styles.resultHeader}>
          <View
            style={[
              styles.matchChip,
              { backgroundColor: chipColor(item.matchReason.source) },
            ]}
          >
            <Text style={styles.matchChipText}>
              {item.matchReason.chipLabel}
            </Text>
          </View>
          <Text style={styles.resultDate}>{formatDate(item.createdAt)}</Text>
        </View>
        {item.matchReason.snippet ? (
          <SnippetText text={item.matchReason.snippet} />
        ) : null}
      </View>
    </TouchableOpacity>
  ), []);

  return (
    <View style={styles.container}>

      {/* Still indexing banner */}
      {isRunning() && (
        <View style={styles.indexingBanner}>
          <Text style={styles.indexingBannerText}>
            Still indexing — results may be incomplete.
          </Text>
        </View>
      )}

      {/* Search bar */}
      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search your screenshots"
          placeholderTextColor={colors.textHint}
          value={query}
          onChangeText={handleQueryChange}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {loading && (
          <ActivityIndicator
            style={styles.searchSpinner}
            color={colors.primary}
            size="small"
          />
        )}
      </View>

      {/* Example chips — shown when no query */}
      {!query && (
        <View style={styles.chipsContainer}>
          <Text style={styles.chipsLabel}>Try searching for</Text>
          <View style={styles.chips}>
            {EXAMPLE_CHIPS.map((chip) => (
              <TouchableOpacity
                key={chip}
                style={styles.chip}
                onPress={() => handleChipPress(chip)}
              >
                <Text style={styles.chipText}>{chip}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Results */}
      {query && !loading && hasSearched && results.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyHeadline}>No results for "{query}"</Text>
          <Text style={styles.emptyBody}>
            Try a different keyword, date, visual term, or code.
          </Text>
        </View>
      )}

      {results.length > 0 && (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.assetDbId)}
          renderItem={renderResult}
          contentContainerStyle={styles.resultsList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Detail overlay */}
      {selectedResult && (
        <ResultDetailScreen
          assetDbId={selectedResult.assetDbId}
          uri={selectedResult.uri}
          createdAt={selectedResult.createdAt}
          matchReason={selectedResult.matchReason}
          onClose={() => setSelectedResult(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 48,
  },
  indexingBanner: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  indexingBannerText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderRadius: 28,
    paddingHorizontal: 20,
    height: 52,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 16,
    height: 52,
  },
  searchSpinner: {
    marginLeft: 8,
  },
  chipsContainer: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  chipsLabel: {
    fontSize: 12,
    color: colors.textHint,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyHeadline: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  resultsList: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  resultCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
    height: 96,
  },
  thumbnail: {
    width: 88,
    height: 96,
    backgroundColor: colors.surfaceVariant,
  },
  resultContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  matchChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  matchChipText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  resultDate: {
    fontSize: 11,
    color: colors.textHint,
  },
  resultSnippet: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  resultSnippetHighlight: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});