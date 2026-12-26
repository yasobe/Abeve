import type { ButtonHTMLAttributes } from 'react';
import type { ButtonProps } from './component.types';
import { cssColors, cssFontSize } from './css';
import { radius, spacing, touchSize } from './tokens';

type FormAttributes = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'name' | 'value' | 'formNoValidate'
>;

const KINDS = {
  main: [cssColors.accent, cssColors.onAccent, cssColors.accent],
  plain: [cssColors.surface, cssColors.text, cssColors.controlBorder],
  danger: [cssColors.danger, cssColors.onDanger, cssColors.danger],
} as const;

export function Button({
  label,
  onPress,
  disabled = false,
  kind = 'plain',
  type = 'button',
  ...form
}: ButtonProps & FormAttributes) {
  const [background, color, border] = KINDS[kind];
  return (
    <button
      {...form}
      disabled={disabled}
      onClick={onPress}
      style={{
        background,
        border: `1px solid ${border}`,
        borderRadius: radius,
        color,
        cursor: disabled ? 'default' : 'pointer',
        font: 'inherit',
        fontSize: cssFontSize.body,
        minHeight: touchSize,
        minWidth: touchSize,
        opacity: disabled ? 0.5 : 1,
        padding: `${spacing.small}px ${spacing.medium}px`,
      }}
      type={type}
    >
      {label}
    </button>
  );
}
