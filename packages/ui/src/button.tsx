import type { ButtonHTMLAttributes } from 'react';
import type { ButtonProps } from './component.types';

type FormAttributes = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'name' | 'value' | 'formNoValidate'
>;

export function Button({
  label,
  onPress,
  disabled = false,
  kind = 'plain',
  type = 'button',
  ...form
}: ButtonProps & FormAttributes) {
  return (
    <button
      {...form}
      className="ui-button"
      data-kind={kind}
      disabled={disabled}
      onClick={onPress}
      type={type}
    >
      {label}
    </button>
  );
}
