import { useEffect, useRef } from 'react';

/** The browser keeps the keyboard inside the window, and returns it to the button that opened it. */
export function useModal(isOpen: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);
  return dialog;
}
