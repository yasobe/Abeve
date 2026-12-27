import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { Button } from './button.native';
import { Options } from './choice.native';
import type { MenuProps } from './component.types';
import { Line } from './line.native';
import { Sheet } from './sheet.native';

/** On a phone a menu comes from the bottom, close to the thumb. */
export function Menu<Id extends string>({
  label,
  items,
  chosen,
  onSelect,
  closeLabel,
}: MenuProps<Id>) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    setIsOpen(false);
  };
  const select = (id: Id) => {
    close();
    onSelect(id);
  };
  return (
    <>
      <Button
        label={label}
        onPress={() => {
          setIsOpen(true);
        }}
      />
      <Sheet closeLabel={closeLabel} isOpen={isOpen} onClose={close} title={label}>
        {chosen === undefined ? (
          <View>
            {items.map((item, index) => (
              <Fragment key={item.id}>
                {index > 0 && <Line />}
                <Button
                  kind="quiet"
                  label={item.label}
                  onPress={() => {
                    select(item.id);
                  }}
                />
              </Fragment>
            ))}
          </View>
        ) : (
          <Options
            label={label}
            onChange={select}
            options={items.map((item) => ({ value: item.id, label: item.label }))}
            value={chosen}
          />
        )}
      </Sheet>
    </>
  );
}
