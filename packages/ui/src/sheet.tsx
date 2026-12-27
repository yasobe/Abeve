'use client';

import { useId } from 'react';
import { Button } from './button';
import type { SheetProps } from './component.types';
import { useModal } from './use-modal';

/** A window for one thing on the side, that leaves the page as it was. */
export function Sheet({ isOpen, title, closeLabel, onClose, children }: SheetProps) {
  const id = useId();
  const dialog = useModal(isOpen);
  return (
    <dialog
      aria-labelledby={id}
      className="ui-window ui-sheet"
      onCancel={(event) => {
        // Escape. The screen decides, so what it shows and what it knows stay the same.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Outside the window: the dialog itself, and nothing that is in it.
        const box = event.currentTarget.getBoundingClientRect();
        const isInside =
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom;
        if (event.target === event.currentTarget && !isInside) onClose();
      }}
      ref={dialog}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <Button label={closeLabel} onPress={onClose} />
      </header>
      {children}
    </dialog>
  );
}
