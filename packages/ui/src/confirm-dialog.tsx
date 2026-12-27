'use client';

import { useId } from 'react';
import { Button } from './button';
import type { ConfirmDialogProps } from './component.types';
import { Message } from './message';
import { useModal } from './use-modal';

export function ConfirmDialog({
  isOpen,
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  isBusy = false,
  problem = null,
}: ConfirmDialogProps) {
  const id = useId();
  const dialog = useModal(isOpen);

  return (
    <dialog
      aria-describedby={`${id}-text`}
      aria-labelledby={`${id}-title`}
      className="ui-window"
      onCancel={(event) => {
        // Escape. The screen decides, so what it shows and what it knows stay the same.
        event.preventDefault();
        if (!isBusy) onCancel();
      }}
      ref={dialog}
      role="alertdialog"
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <p id={`${id}-text`}>{text}</p>
      {problem !== null && <Message kind="problem">{problem}</Message>}
      <div className="ui-buttons">
        <Button disabled={isBusy} label={cancelLabel} onPress={onCancel} />
        <Button disabled={isBusy} kind="danger" label={confirmLabel} onPress={onConfirm} />
      </div>
    </dialog>
  );
}
