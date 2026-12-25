import type {
  AccessibilityActionInfo,
  AccessibilityState,
  AccessibilityValue,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type { TestInstance } from 'test-renderer';

type HostProps = {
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

type ScrollViewHostProps = HostProps & {
  refreshControl?: { props?: { onRefresh?: () => void } };
};

type SwitchHostProps = HostProps & {
  value?: boolean;
};

type TextInputHostProps = HostProps & {
  defaultValue?: string;
  editable?: boolean;
  maxLength?: number;
  placeholder?: string;
  readOnly?: boolean;
  value?: string;
};

/** Gives types to the props of a host element. The types are not checked at runtime. */
export function getHostProps(instance: TestInstance): HostProps {
  return instance.props;
}

/** Same as `getHostProps`, for a host `ScrollView`. */
export function getScrollViewHostProps(instance: TestInstance): ScrollViewHostProps {
  return instance.props;
}

/** Same as `getHostProps`, for a host `Switch`. */
export function getSwitchHostProps(instance: TestInstance): SwitchHostProps {
  return instance.props;
}

/** Same as `getHostProps`, for a host `TextInput`. */
export function getTextInputHostProps(instance: TestInstance): TextInputHostProps {
  return instance.props;
}
