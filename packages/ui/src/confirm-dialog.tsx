'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from './button';
import type { ConfirmDialogProps } from './component.types';
import { cssColors, cssFontSize } from './css';
import { Message } from './message';
import { radius, spacing } from './tokens';

/** The browser keeps the keyboard inside the window, and returns it to the button that opened it. */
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
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);

  return (
    <dialog
      aria-describedby={`${id}-text`}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        // Escape. The screen decides, so what it shows and what it knows stay the same.
        event.preventDefault();
        if (!isBusy) onCancel();
      }}
      ref={dialog}
      role="alertdialog"
      style={{
        background: cssColors.surface,
        border: `1px solid ${cssColors.controlBorder}`,
        borderRadius: radius,
        color: cssColors.text,
        maxWidth: `min(26rem, calc(100% - ${2 * spacing.medium}px))`,
        padding: spacing.large,
      }}
    >
      <h2 id={`${id}-title`} style={{ fontSize: cssFontSize.heading, margin: 0 }}>
        {title}
      </h2>
      <p id={`${id}-text`}>{text}</p>
      {problem !== null && <Message kind="problem">{problem}</Message>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.small }}>
        <Button disabled={isBusy} label={cancelLabel} onPress={onCancel} />
        <Button disabled={isBusy} kind="danger" label={confirmLabel} onPress={onConfirm} />
      </div>
    </dialog>
  );
}
