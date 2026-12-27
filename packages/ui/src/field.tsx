import { useId, type InputHTMLAttributes } from 'react';
import type { FieldProps } from './component.types';

type FormAttributes = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'name' | 'required' | 'defaultValue'
>;

const KINDS = {
  text: { type: 'text' },
  search: { type: 'search', autoComplete: 'off', enterKeyHint: 'search' },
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
    <div className="ui-field">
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
        value={value}
      />
      {problem !== null && (
        <span className="ui-problem" id={`${id}-problem`} role="alert">
          {problem}
        </span>
      )}
    </div>
  );
}
