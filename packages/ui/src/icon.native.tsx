import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ICONS, type IconName } from './icons';
import { useTheme } from './theme.native';
import type { Colors } from './tokens';

interface IconProps {
  name: IconName;
  color?: keyof Colors;
  size?: number;
}

/** Always next to words that say the same, so a screen reader skips it. */
export function Icon({ name, color = 'text', size = 24 }: IconProps) {
  const { colors } = useTheme();
  return (
    <Svg
      {...(Platform.OS === 'web'
        ? { 'aria-hidden': true }
        : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' })}
      height={size}
      viewBox="0 0 256 256"
      width={size}
    >
      <Path d={ICONS[name]} fill={colors[color]} />
    </Svg>
  );
}
