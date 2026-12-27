import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addMonths, monthOf, todayText, weeksOf } from './calendar';
import { Button } from './button.native';
import type { DateFieldProps } from './component.types';
import { Icon } from './icon.native';
import { Sheet } from './sheet.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing, touchSize } from './tokens';

interface NativeDateFieldProps extends DateFieldProps {
  /** For the names of the days and the months. */
  locale: string;
  emptyLabel: string;
  previousLabel: string;
  nextLabel: string;
  closeLabel: string;
}

/** A phone has no date field that follows the look, the language and the direction together. */
export function DateField({
  label,
  value = '',
  onChange,
  locale,
  emptyLabel,
  previousLabel,
  nextLabel,
  closeLabel,
}: NativeDateFieldProps) {
  const { colors, line, radius } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value));

  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
      new Date(`${day}T00:00:00Z`),
    );
  const long = (day: string) => format(day, { day: 'numeric', month: 'long', year: 'numeric' });
  const weeks = weeksOf(month);
  const someDay = weeks.flat().find((day) => day !== null) ?? todayText(new Date());
  const monthName = format(someDay, { month: 'long', year: 'numeric' });
  // Any week that starts on Sunday.
  const weekdays = [4, 5, 6, 7, 8, 9, 10].map((day) =>
    format(`2026-01-${String(day).padStart(2, '0')}`, { weekday: 'narrow' }),
  );
  const shown = value === '' ? emptyLabel : long(value);
  const close = () => {
    setIsOpen(false);
  };

  return (
    <View style={styles.field}>
      <AppText isBold>{label}</AppText>
      <Pressable
        aria-label={[label, shown].join('. ')}
        onPress={() => {
          setMonth(monthOf(value === '' ? todayText(new Date()) : value));
          setIsOpen(true);
        }}
        role="button"
        style={[
          styles.box,
          {
            backgroundColor: colors.surface,
            borderColor: colors.controlBorder,
            borderRadius: radius.control,
            borderWidth: line.control,
          },
        ]}
      >
        <AppText color={value === '' ? 'textMuted' : 'text'}>{shown}</AppText>
        <Icon color="textMuted" name="calendar" />
      </Pressable>
      <Sheet closeLabel={closeLabel} isOpen={isOpen} onClose={close} title={label}>
        <View style={styles.months}>
          <Button
            label={previousLabel}
            onPress={() => {
              setMonth(addMonths(month, -1));
            }}
          />
          <Button
            label={nextLabel}
            onPress={() => {
              setMonth(addMonths(month, 1));
            }}
          />
        </View>
        <View aria-live="polite">
          <AppText isBold>{monthName}</AppText>
        </View>
        <View aria-label={monthName} role="radiogroup" style={styles.days}>
          {/* Every day says its own name to a screen reader. */}
          <View aria-hidden style={styles.week}>
            {weekdays.map((name, weekday) => (
              <View key={weekday} style={styles.weekday}>
                <AppText color="textMuted" kind="small">
                  {name}
                </AppText>
              </View>
            ))}
          </View>
          {weeks.map((week, index) => (
            <View key={index} style={styles.week}>
              {week.map((day, weekday) =>
                day === null ? (
                  <View key={weekday} style={styles.day} />
                ) : (
                  <Pressable
                    aria-checked={day === value}
                    aria-label={format(day, { weekday: 'long', day: 'numeric', month: 'long' })}
                    key={weekday}
                    onPress={() => {
                      onChange?.(day);
                      close();
                    }}
                    role="radio"
                    style={[
                      styles.day,
                      { borderRadius: radius.control },
                      day === value && { backgroundColor: colors.accent },
                    ]}
                  >
                    <AppText color={day === value ? 'onAccent' : 'text'} isBold={day === value}>
                      {Number(day.slice(-2))}
                    </AppText>
                  </Pressable>
                ),
              )}
            </View>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  box: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.small,
    justifyContent: 'space-between',
    minHeight: touchSize,
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
  },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.small },
  // Seven days with room for a finger need nearly the whole width of a small phone.
  days: { marginHorizontal: 4 - spacing.page },
  week: { flexDirection: 'row' },
  weekday: { alignItems: 'center', flexBasis: 0, flexGrow: 1 },
  day: {
    alignItems: 'center',
    flexBasis: 0,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: touchSize,
  },
});
