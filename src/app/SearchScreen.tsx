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
  Animated,
  Platform,
  KeyboardAvoidingView,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { theme } from './theme';
import { search, SearchResult } from '../search/searchService';
import { countIndexed } from '../db/repositories/ocrResultsRepo';
import { saveRecentSearch, getRecentSearches } from '../utils/recentSearches';
import { checkAndPromptReview } from '../utils/reviewPrompt';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const CARD_HEIGHT = 112;
const THUMBNAIL_SIZE = 88;
const ACCENT_BAR_WIDTH = 3;
const CARD_PADDING = 12;

function normalizeSnippet(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\uFFFD/g, '')
    .replace(/[\u0080-\u009F]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n+/g, ' ')
    .trim();
}

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searched, setSearched] = React.useState(false);
  const [indexedCount, setIndexedCount] = React.useState(0);
  const [selectedUri, setSelectedUri] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState(false);
  const [recentSearches, setRecentSearches] = React.useState<string[]>([]);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = React.useRef<TextInput>(null);
  const expandAnim = React.useRef(new Animated.Value(0)).current;
  const fadeAnim = React.useRef(new Animated.Value(1)).current;
  const searchCountRef = React.useRef(0);

  React.useEffect(() => {
    setIndexedCount(countIndexed());
    setRecentSearches(getRecentSearches());
  }, []);

  function expandSearchBar() {
    setExpanded(true);
    setRecentSearches(getRecentSearches());
    Animated.timing(expandAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start(() => {
      inputRef.current?.focus();
    });
  }

  function collapseSearchBar() {
    inputRef.current?.blur();
    Animated.timing(expandAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: false,
    }).start(() => {
      setExpanded(false);
      setQuery('');
      setResults([]);
      setSearched(false);
    });
  }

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
      if (found.length > 0) {
        saveRecentSearch(text);
        searchCountRef.current += 1;
        checkAndPromptReview(searchCountRef.current);
      }
    } catch (e) {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function handleRecentSearch(q: string) {
    setQuery(q);
    runSearch(q);
  }

  function formatDate(createdAt: number): string {
    const date = new Date(createdAt);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return diffDays + ' days ago';
    return date.toLocaleDateString('default', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  }

  function formatTime(createdAt: number): string {
    return new Date(createdAt).toLocaleTimeString('default', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function renderSnippet(snippet: string) {
    const normalized = normalizeSnippet(snippet);
    const parts = normalized.split(/(\[[^\]]*\])/g);
    return (
      <Text
        style={styles.snippetText}
        numberOfLines={2}
        ellipsizeMode="tail">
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
    return (
      <TouchableOpacity
        style={styles.resultCard}
        onPress={() => setSelectedUri(item.uri)}
        activeOpacity={0.75}>
        <View style={styles.cardAccentBar} />
        <Image
          source={{ uri: item.uri }}
          style={styles.thumbnail}
          contentFit="cover"
        />
        <View style={styles.resultInfo}>
          <View style={styles.resultHeader}>
            <View style={styles.dateBadge}>
              <Text style={styles.dateBadgeText}>{formatDate(item.created_at)}</Text>
            </View>
            <Text style={styles.timeText}>{formatTime(item.created_at)}</Text>
          </View>
          <View style={styles.snippetWrapper}>
            {renderSnippet(item.snippet)}
          </View>
          <View style={styles.resultFooter}>
            <View style={styles.sourceChip}>
              <Text style={styles.sourceChipText}>Screenshot</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + theme.spacing.sm }]}>
        <Text style={styles.headerTitle}>Memory Search</Text>
        {indexedCount > 0 && (
          <Text style={styles.headerSubtitle}>
            {indexedCount.toLocaleString()} screenshots indexed
          </Text>
        )}
      </View>

      <TouchableOpacity
        style={styles.pillSearchBar}
        onPress={expandSearchBar}
        activeOpacity={0.8}>
        <Ionicons name="search-outline" size={18} color={theme.colors.textHint} />
        <Text style={styles.pillPlaceholder}>
          {query.length > 0 ? query : 'Search your screenshots...'}
        </Text>
        {indexedCount > 0 && (
          <View style={styles.pillBadge}>
            <Text style={styles.pillBadgeText}>{indexedCount.toLocaleString()}</Text>
          </View>
        )}
      </TouchableOpacity>

      {!searched && indexedCount > 0 && (
        <View style={styles.emptyState}>
          <View style={styles.heroIconContainer}>
            <Ionicons name="search" size={32} color={theme.colors.primary} />
          </View>
          <Text style={styles.emptyHeadline}>What do you remember?</Text>
          <Text style={styles.emptyBody}>
            Search the text and visual content inside your screenshots.
          </Text>
          <View style={styles.exampleContainer}>
            <Text style={styles.exampleLabel}>TRY SEARCHING FOR</Text>
            <View style={styles.exampleChips}>
              {['receipt', 'password', 'address', 'april'].map(ex => (
                <TouchableOpacity
                  key={ex}
                  style={styles.exampleChip}
                  onPress={() => {
                    expandSearchBar();
                    setTimeout(() => handleRecentSearch(ex), 350);
                  }}>
                  <Text style={styles.exampleChipText}>{ex}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}

      {!searched && indexedCount === 0 && (
        <View style={styles.emptyState}>
          <View style={styles.heroIconContainer}>
            <Ionicons name="library-outline" size={32} color={theme.colors.textHint} />
          </View>
          <Text style={styles.emptyHeadline}>Nothing indexed yet</Text>
          <Text style={styles.emptyBody}>
            Go to the Library tab and tap Start Indexing to make your screenshots searchable.
          </Text>
        </View>
      )}

      {searched && !searching && results.length === 0 && (
        <View style={styles.emptyState}>
          <View style={styles.heroIconContainer}>
            <Ionicons name="search-outline" size={32} color={theme.colors.textHint} />
          </View>
          <Text style={styles.emptyHeadline}>No results found</Text>
          <Text style={styles.emptyBody}>
            No screenshots matched "{query}". Try different keywords.
          </Text>
        </View>
      )}

      {results.length > 0 && (
        <>
          <View style={styles.resultCountRow}>
            <Text style={styles.resultCount}>
              {results.length} result{results.length === 1 ? '' : 's'}
            </Text>
            <Text style={styles.resultCountQuery}>for "{query}"</Text>
          </View>
          <FlatList
            data={results}
            keyExtractor={item => String(item.id)}
            renderItem={renderResult}
            contentContainerStyle={styles.resultsList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            getItemLayout={(_, index) => ({
              length: CARD_HEIGHT + theme.spacing.sm,
              offset: (CARD_HEIGHT + theme.spacing.sm) * index,
              index,
            })}
          />
        </>
      )}

      {expanded && (
        <Modal
          visible={expanded}
          animationType="fade"
          transparent={false}
          onRequestClose={collapseSearchBar}>
          <KeyboardAvoidingView
            style={[styles.expandedContainer, { backgroundColor: theme.colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

            <View style={[styles.expandedHeader, { paddingTop: insets.top + theme.spacing.sm }]}>
              <TouchableOpacity onPress={collapseSearchBar} style={styles.backButton}>
                <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
              </TouchableOpacity>
              <View style={styles.expandedSearchBar}>
                <Ionicons name="search-outline" size={16} color={theme.colors.textHint} />
                <TextInput
                  ref={inputRef}
                  style={styles.expandedInput}
                  placeholder="Search your screenshots..."
                  placeholderTextColor={theme.colors.textHint}
                  value={query}
                  onChangeText={handleQueryChange}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  selectionColor={theme.colors.primary}
                />
                {query.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setQuery('');
                      setResults([]);
                      setSearched(false);
                    }}>
                    <View style={styles.clearIcon}>
                      <Text style={styles.clearIconText}>✕</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {query.length === 0 && recentSearches.length > 0 && (
              <View style={styles.recentContainer}>
                <Text style={styles.recentLabel}>RECENT SEARCHES</Text>
                {recentSearches.map((q, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.recentRow}
                    onPress={() => handleRecentSearch(q)}>
                    <Ionicons name="time-outline" size={16} color={theme.colors.textHint} />
                    <Text style={styles.recentText}>{q}</Text>
                    <Ionicons name="arrow-forward-outline" size={14} color={theme.colors.textHint} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {searching && (
              <View style={styles.searchingContainer}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text style={styles.searchingText}>Searching...</Text>
              </View>
            )}

            {searched && !searching && results.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyHeadline}>No results found</Text>
                <Text style={styles.emptyBody}>Try different keywords.</Text>
              </View>
            )}

            {results.length > 0 && (
              <>
                <View style={styles.resultCountRow}>
                  <Text style={styles.resultCount}>
                    {results.length} result{results.length === 1 ? '' : 's'}
                  </Text>
                  <Text style={styles.resultCountQuery}>for "{query}"</Text>
                </View>
                <FlatList
                  data={results}
                  keyExtractor={item => String(item.id)}
                  renderItem={renderResult}
                  contentContainerStyle={styles.resultsList}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  ItemSeparatorComponent={() => <View style={styles.separator} />}
                  getItemLayout={(_, index) => ({
                    length: CARD_HEIGHT + theme.spacing.sm,
                    offset: (CARD_HEIGHT + theme.spacing.sm) * index,
                    index,
                  })}
                />
              </>
            )}
          </KeyboardAvoidingView>
        </Modal>
      )}

      <Modal
        visible={selectedUri !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedUri(null)}>
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSelectedUri(null)}>
          <Image
            source={{ uri: selectedUri ?? '' }}
            style={styles.fullImage}
            contentFit="contain"
          />
          <View style={styles.modalDismissContainer}>
            <View style={styles.modalDismissPill}>
              <Text style={styles.modalDismiss}>Tap anywhere to close</Text>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.heavy,
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
    marginTop: 2,
  },
  pillSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.searchBar,
    borderRadius: theme.radius.full,
    marginHorizontal: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  pillPlaceholder: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textHint,
  },
  pillBadge: {
    backgroundColor: theme.colors.primaryGlow,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  pillBadgeText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },
  expandedContainer: {
    flex: 1,
  },
  expandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedSearchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.searchBar,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    gap: theme.spacing.sm,
  },
  expandedInput: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    paddingVertical: 0,
  },
  clearIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearIconText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.bold,
  },
  recentContainer: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  recentLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    fontWeight: theme.fontWeight.semibold,
    letterSpacing: 1,
    marginBottom: theme.spacing.xs,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  recentText: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  heroIconContainer: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyHeadline: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  exampleContainer: {
    marginTop: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  exampleLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
    letterSpacing: 1,
    fontWeight: theme.fontWeight.semibold,
  },
  exampleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  exampleChip: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  exampleChipText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.medium,
  },
  searchingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  searchingText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  resultCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
  },
  resultCount: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  resultCountQuery: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
  },
  resultsList: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    paddingTop: theme.spacing.xs,
  },
  separator: {
    height: theme.spacing.sm,
  },
  resultCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
    height: CARD_HEIGHT,
  },
  cardAccentBar: {
    width: ACCENT_BAR_WIDTH,
    backgroundColor: theme.colors.primary,
  },
  thumbnail: {
    width: THUMBNAIL_SIZE,
    height: THUMBNAIL_SIZE,
    alignSelf: 'center',
    marginLeft: CARD_PADDING - 4,
    marginRight: CARD_PADDING - 4,
    borderRadius: theme.radius.sm,
  },
  resultInfo: {
    flex: 1,
    paddingVertical: CARD_PADDING,
    paddingRight: CARD_PADDING,
    justifyContent: 'space-between',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateBadge: {
    backgroundColor: theme.colors.primaryGlow,
    borderRadius: theme.radius.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  dateBadgeText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },
  timeText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
  },
  snippetWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  snippetText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 19,
  },
  snippetHighlight: {
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.bold,
    backgroundColor: theme.colors.primaryGlow,
  },
  resultFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sourceChip: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: theme.radius.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
  },
  sourceChipText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textHint,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.85,
  },
  modalDismissContainer: {
    position: 'absolute',
    bottom: 40,
  },
  modalDismissPill: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  modalDismiss: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
});