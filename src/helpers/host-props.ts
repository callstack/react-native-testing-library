import type {
  AccessibilityActionInfo,
  AccessibilityState,
  AccessibilityValue,
  StyleProp,
  ViewStyle,
} from 'react-native';

export type HostProps = {
  accessibilityActions?: ReadonlyArray<AccessibilityActionInfo>;
  accessibilityElementsHidden?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
  accessibilityRole?: string;
  accessibilityState?: AccessibilityState;
  accessibilityValue?: AccessibilityValue;
  accessibilityViewIsModal?: boolean;
  accessible?: boolean;
  alt?: string;
  'aria-busy'?: boolean;
  'aria-checked'?: boolean | 'mixed';
  'aria-disabled'?: boolean;
  'aria-expanded'?: boolean;
  'aria-hidden'?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-modal'?: boolean;
  'aria-selected'?: boolean;
  'aria-valuemax'?: number;
  'aria-valuemin'?: number;
  'aria-valuenow'?: number;
  'aria-valuetext'?: string;
  disabled?: boolean;
  importantForAccessibility?: string;
  onMoveShouldSetResponder?: () => boolean | undefined;
  onStartShouldSetResponder?: () => boolean | undefined;
  pointerEvents?: ViewStyle['pointerEvents'];
  role?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export type ScrollViewHostProps = HostProps & {
  refreshControl?: { props?: { onRefresh?: () => void } };
};

export type SwitchHostProps = HostProps & {
  value?: boolean;
};

export type TextInputHostProps = HostProps & {
  defaultValue?: string;
  editable?: boolean;
  maxLength?: number;
  placeholder?: string;
  readOnly?: boolean;
  value?: string;
};
