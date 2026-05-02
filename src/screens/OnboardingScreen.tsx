import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

interface Props {
  onComplete: () => void;
}

const { width } = Dimensions.get('window');

interface IllustrationItem {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  isArrow?: boolean;
}

interface Step {
  id: number;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  headline: string;
  body: string;
  illustration?: IllustrationItem[];
  callout?: string;
  calloutIcon?: keyof typeof Ionicons.glyphMap;
}

const STEPS: Step[] = [
  {
    id: 1,
    icon: 'search',
    iconBg: colors.primary,
    headline: 'Find the screenshot\nyou forgot you saved',
    body: 'Memory Search makes your screenshots searchable by content — not just by date.',
  },
  {
    id: 2,
    icon: 'lock-closed',
    iconBg: '#00897B',
    headline: 'Your photos never\nleave your device',
    body: 'Memory Search reads your screenshots entirely on-device. No cloud. No account. No uploads. Ever.',
    illustration: [
      { icon: 'phone-portrait-outline', label: 'Your phone', isArrow: false },
      { icon: 'arrow-forward', label: '', isArrow: true },
      { icon: 'hardware-chip-outline', label: 'On-device AI', isArrow: false },
      { icon: 'arrow-forward', label: '', isArrow: true },
      { icon: 'search-circle-outline', label: 'Search index', isArrow: false },
    ],
  },
  {
    id: 3,
    icon: 'albums-outline',
    iconBg: '#7B1FA2',
    headline: 'Step 1 — Scan your\nscreenshots',
    body: 'Tap the button below in the Library tab. Memory Search discovers every screenshot on your device.',
    illustration: [
      { icon: 'images-outline', label: 'Screenshots', isArrow: false },
      { icon: 'arrow-forward', label: '', isArrow: true },
      { icon: 'server-outline', label: 'Database', isArrow: false },
    ],
    callout: '"Make My Screenshots Searchable"',
    calloutIcon: 'hand-left-outline',
  },
  {
    id: 4,
    icon: 'flash-outline',
    iconBg: '#E65100',
    headline: 'Step 2 — Index\neverything',
    body: 'Tap "Index All Screenshots". Memory Search reads every screenshot and extracts text, labels, dates, and codes.',
    illustration: [
      { icon: 'document-text-outline', label: 'Text', isArrow: false },
      { icon: 'pricetag-outline', label: 'Labels', isArrow: false },
      { icon: 'calendar-outline', label: 'Dates', isArrow: false },
      { icon: 'qr-code-outline', label: 'QR codes', isArrow: false },
    ],
    callout: '"Index All Screenshots"',
    calloutIcon: 'hand-left-outline',
  },
  {
    id: 5,
    icon: 'sparkles-outline',
    iconBg: colors.primary,
    headline: 'Step 3 — Search\nanything',
    body: 'Type any word, date, label, or code you remember. Memory Search finds the right screenshot instantly.',
    illustration: [
      { icon: 'receipt-outline', label: 'receipt', isArrow: false },
      { icon: 'cube-outline', label: 'tracking', isArrow: false },
      { icon: 'wifi-outline', label: 'wifi', isArrow: false },
      { icon: 'card-outline', label: 'gcash', isArrow: false },
    ],
  },
];

export default function OnboardingScreen({ onComplete }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  const goToStep = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
    setCurrentStep(index);
  };

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      goToStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      goToStep(currentStep - 1);
    }
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setCurrentStep(index);
  };

  const isLast = currentStep === STEPS.length - 1;

  return (
    <SafeAreaView style={styles.container}>

      {/* Skip button */}
      {!isLast && (
        <TouchableOpacity style={styles.skipButton} onPress={onComplete}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      )}

      {/* Progress dots */}
      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === currentStep && styles.dotActive]}
          />
        ))}
      </View>

      {/* Swipeable steps */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        scrollEventThrottle={16}
        style={styles.scrollView}
      >
        {STEPS.map((s) => (
          <View key={s.id} style={styles.slide}>

            {/* Main icon */}
            <View style={[styles.iconContainer, { backgroundColor: s.iconBg }]}>
              <Ionicons name={s.icon} size={52} color="#fff" />
            </View>

            {/* Headline */}
            <Text style={styles.headline}>{s.headline}</Text>

            {/* Body */}
            <Text style={styles.body}>{s.body}</Text>

            {/* Illustration */}
            {s.illustration && (
              <View style={styles.illustrationCard}>
                <View style={styles.illustrationRow}>
                  {s.illustration.map((item, j) => (
                    item.isArrow ? (
                      <Ionicons
                        key={j}
                        name={item.icon}
                        size={18}
                        color={colors.textHint}
                        style={styles.arrowIcon}
                      />
                    ) : (
                      <View key={j} style={styles.illustrationItem}>
                        <View style={styles.illustrationIconBg}>
                          <Ionicons
                            name={item.icon}
                            size={24}
                            color={colors.primary}
                          />
                        </View>
                        {item.label ? (
                          <Text style={styles.illustrationLabel}>
                            {item.label}
                          </Text>
                        ) : null}
                      </View>
                    )
                  ))}
                </View>
              </View>
            )}

            {/* Callout */}
            {s.callout && s.calloutIcon && (
              <View style={styles.calloutCard}>
                <Ionicons
                  name={s.calloutIcon}
                  size={20}
                  color={colors.primary}
                />
                <Text style={styles.calloutText}>{s.callout}</Text>
              </View>
            )}

          </View>
        ))}
      </ScrollView>

      {/* Navigation */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        {currentStep > 0 ? (
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
            <Text style={styles.backText}> Back</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.backPlaceholder} />
        )}

        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
        >
          <Text style={styles.nextText}>
            {isLast ? 'Allow Access' : 'Next'}
          </Text>
          {!isLast && (
            <Ionicons
              name="arrow-forward"
              size={16}
              color="#fff"
              style={{ marginLeft: 6 }}
            />
          )}
        </TouchableOpacity>
      </View>

      {/* Footer note on last step */}
      {isLast && (
        <Text style={[styles.footerNote, { paddingBottom: insets.bottom + 16 }]}>
          You'll be asked to grant photo access on the next screen.
        </Text>
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 24,
  },
  skipButton: {
    position: 'absolute',
    top: 24,
    right: 24,
    zIndex: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 14,
    color: colors.textHint,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceVariant,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  slide: {
    width,
    flex: 1,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  iconContainer: {
    width: 104,
    height: 104,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headline: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 34,
  },
  body: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 28,
  },
  illustrationCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    width: '100%',
    marginBottom: 16,
  },
  illustrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  illustrationItem: {
    alignItems: 'center',
    minWidth: 60,
  },
  illustrationIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  illustrationLabel: {
    fontSize: 11,
    color: colors.textHint,
    textAlign: 'center',
  },
  arrowIcon: {
    marginHorizontal: 4,
  },
  calloutCard: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  calloutText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '700',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 0,
    gap: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backText: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  backPlaceholder: {
    width: 80,
  },
  nextButton: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    flexDirection: 'row',
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
  },
  nextText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  footerNote: {
    fontSize: 12,
    color: colors.textHint,
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 18,
  },
});