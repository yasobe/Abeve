'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { MenuProps } from './component.types';
import { Icon } from './icon';
import { moveFocus } from './move-focus';

export function Menu<Id extends string>({ label, items, chosen, onSelect }: MenuProps<Id>) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const role = chosen === undefined ? 'menuitem' : 'menuitemradio';

  useEffect(() => {
    if (!isOpen) return;
    const chosenOne = list.current?.querySelector<HTMLElement>('[aria-checked=true]');
    (chosenOne ?? list.current?.querySelector('button'))?.focus();
  }, [isOpen]);

  function close() {
    setIsOpen(false);
    button.current?.focus();
  }

  return (
    <div
      className="ui-menu"
      // The keyboard focus stays in the menu. Safari takes it from a button that is pressed, and then
      // the press that closes the menu would open it again.
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        aria-controls={isOpen ? id : undefined}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="ui-button"
        onClick={() => {
          if (isOpen) close();
          else setIsOpen(true);
        }}
        ref={button}
        type="button"
      >
        {label}
        <Icon name="down" />
      </button>
      {isOpen && (
        <div
          aria-label={label}
          id={id}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
            else moveFocus(event, role, 'ArrowDown', 'ArrowUp');
          }}
          ref={list}
          role="menu"
        >
          {items.map((item) => (
            <button
              aria-checked={chosen === undefined ? undefined : item.id === chosen}
              className="ui-menu-item"
              key={item.id}
              onClick={() => {
                close();
                onSelect(item.id);
              }}
              role={role}
              tabIndex={-1}
              type="button"
            >
              {item.label}
              {item.id === chosen && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
