import { useId, type InputHTMLAttributes } from 'react';
import type { DateFieldProps } from './component.types';

type FormAttributes = Pick<InputHTMLAttributes<HTMLInputElement>, 'name' | 'defaultValue'>;

/** The calendar is the one of the browser: it knows the language, the keyboard and the screen reader. */
export function DateField({ label, value, onChange, ...form }: DateFieldProps & FormAttributes) {
  const id = useId();
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...form}
        id={id}
        onChange={
          // Without a handler there is nothing to send, so a page of the server can show it too.
          onChange &&
          ((event) => {
            onChange(event.target.value);
          })
        }
        type="date"
        value={value}
      />
    </div>
  );
}
