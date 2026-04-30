import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Modal,
} from 'react-native';
import { theme } from './theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface TooltipStep {
  title: string;
  body: string;
  position: 'top' | 'bottom' | 'center';
  yOffset?: number;
  xOffset?: number;
  actionLabel?: string;
}

interface Props {
  steps: TooltipStep[];
  visible: boolean;
  onComplete: () => void;
}

export default function WalkthroughTooltip({ steps, visible, onComplete }: Props) {
  const [currentStep, setCurrentStep] = React.useState(0);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(20)).current;

  React.useEffect(() => {
    if (visible) {
      setCurrentStep(0);
      animateIn();
    }
  }, [visible]);

  function animateIn() {
    fadeAnim.setValue(0);
    slideAnim.setValue(20);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function animateOut(cb: () => void) {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: -20,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(cb);
  }

  function handleNext() {
    if (currentStep < steps.length - 1) {
      animateOut(() => {
        setCurrentStep(prev => prev + 1);
        animateIn();
      });
    } else {
      animateOut(() => onComplete());
    }
  }

  function handleSkip() {
    animateOut(() => onComplete());
  }

  if (!visible || steps.length === 0) return null;

  const step = steps[currentStep];
  const isLast = currentStep === steps.length - 1;

  const tooltipStyle = step.position === 'bottom'
    ? { bottom: (step.yOffset ?? 120) }
    : step.position === 'top'
    ? { top: (step.yOffset ?? 120) }
    : { top: SCREEN_HEIGHT * 0.35 };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleSkip}>
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.tooltip,
            tooltipStyle,
            step.xOffset ? { marginHorizontal: step.xOffset } : {},
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}>
          <View style={styles.stepIndicator}>
            {steps.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.stepDot,
                  i === currentStep && styles.stepDotActive,
                ]}
              />
            ))}
          </View>

          <Text style={styles.tooltipTitle}>{step.title}</Text>
          <Text style={styles.tooltipBody}>{step.body}</Text>

          <View style={styles.tooltipActions}>
            {!isLast && (
              <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={handleNext}
              style={styles.nextButton}>
              <Text style={styles.nextText}>
                {step.actionLabel ?? (isLast ? 'Got it' : 'Next')}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  tooltip: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  stepIndicator: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.textHint,
  },
  stepDotActive: {
    backgroundColor: theme.colors.primary,
    width: 16,
  },
  tooltipTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  tooltipBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 22,
    marginBottom: theme.spacing.lg,
  },
  tooltipActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  skipButton: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  skipText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textHint,
  },
  nextButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.full,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  nextText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
});