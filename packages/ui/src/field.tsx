import { useId, type InputHTMLAttributes } from 'react';
import type { FieldProps } from './component.types';
import { cssColors, cssFontSize } from './css';
import { radius, spacing, touchSize } from './tokens';

type FormAttributes = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'name' | 'required' | 'defaultValue'
>;

const KINDS = {
  text: { type: 'text' },
  email: { type: 'email', autoComplete: 'email', dir: 'ltr' },
  code: { type: 'text', autoComplete: 'one-time-code', inputMode: 'numeric', dir: 'ltr' },
} as const;

export function Field({
  label,
  kind = 'text',
  value,
  onChangeText,
  onSubmit,
  problem = null,
  isReadOnly = false,
  ...form
}: FieldProps & FormAttributes) {
  const id = useId();
  return (
    <div style={{ display: 'grid', gap: spacing.small, width: '100%' }}>
      <label htmlFor={id}>{label}</label>
      <input
        {...form}
        {...KINDS[kind]}
        aria-describedby={problem === null ? undefined : `${id}-problem`}
        aria-invalid={problem !== null}
        id={id}
        onChange={(event) => onChangeText?.(event.target.value)}
        onKeyDown={
          onSubmit &&
          ((event) => {
            // Enter also ends a word in Japanese and other languages. That is not a submit.
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) onSubmit();
          })
        }
        readOnly={isReadOnly}
        style={{
          background: cssColors.surface,
          border: `1px solid ${problem === null ? cssColors.controlBorder : cssColors.danger}`,
          borderRadius: radius,
          color: cssColors.text,
          font: 'inherit',
          fontSize: cssFontSize.body,
          minHeight: touchSize,
          padding: `${spacing.small}px ${spacing.medium}px`,
          width: '100%',
        }}
        value={value}
      />
      {problem !== null && (
        <span id={`${id}-problem`} role="alert" style={{ color: cssColors.danger }}>
          {problem}
        </span>
      )}
    </div>
  );
}
