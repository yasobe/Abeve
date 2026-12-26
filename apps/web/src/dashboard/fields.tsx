import { cssColors, cssFontSize, radius, spacing, touchSize } from '@repo/ui';
import { useId, type CSSProperties } from 'react';

const box: CSSProperties = {
  background: cssColors.surface,
  border: `1px solid ${cssColors.controlBorder}`,
  borderRadius: radius,
  color: cssColors.text,
  font: 'inherit',
  fontSize: cssFontSize.body,
  minHeight: touchSize,
  padding: `${spacing.small}px ${spacing.medium}px`,
  width: '100%',
};
const field: CSSProperties = { display: 'grid', gap: spacing.small, width: '100%' };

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
    <div style={field}>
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
        style={box}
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

interface DateFieldProps {
  label: string;
  name: string;
  defaultValue: string | null;
}

export function DateField({ label, name, defaultValue }: DateFieldProps) {
  const id = useId();
  return (
    <div style={field}>
      <label htmlFor={id}>{label}</label>
      <input defaultValue={defaultValue ?? ''} id={id} name={name} style={box} type="date" />
    </div>
  );
}
