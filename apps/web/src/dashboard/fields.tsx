import { useId } from 'react';

interface SelectProps {
  label: string;
  name?: string;
  options: readonly { value: string; label: string }[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
}

export function Select({ label, options, onChange, ...select }: SelectProps) {
  const id = useId();
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <select
        {...select}
        id={id}
        onChange={
          onChange &&
          ((event) => {
            onChange(event.target.value);
          })
        }
      >
        {options.map(({ value, label: text }) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
