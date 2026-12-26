'use client';

import type { PlainMessageKey } from '@repo/shared';
import { Button, ConfirmDialog, Message } from '@repo/ui';
import { useState, useTransition } from 'react';
import { useTranslate } from '@/language';

export interface ActionResult {
  /** What went wrong, or `null` when it was done. */
  problem: PlainMessageKey | null;
}

interface ConfirmActionProps {
  label: string;
  text: string;
  confirmLabel: string;
  action: () => Promise<ActionResult>;
  onDone?: () => void;
  disabled?: boolean;
}

/** A button that asks before it does something. The server checks the person again when it is done. */
export function ConfirmAction({
  label,
  text,
  confirmLabel,
  action,
  onDone,
  disabled = false,
}: ConfirmActionProps) {
  const t = useTranslate();
  const [isOpen, setIsOpen] = useState(false);
  const [problem, setProblem] = useState<PlainMessageKey | null>(null);
  const [isBusy, startTransition] = useTransition();

  const confirm = () => {
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action();
      } catch {
        // No connection, or a server that stopped. The server already reported its own problems.
        result = { problem: 'problem.offline' };
      }
      setProblem(result.problem);
      setIsOpen(false);
      if (result.problem === null) onDone?.();
    });
  };

  return (
    <>
      {problem !== null && <Message kind="problem">{t(problem)}</Message>}
      <Button
        disabled={disabled || isBusy}
        label={label}
        onPress={() => {
          setProblem(null);
          setIsOpen(true);
        }}
      />
      <ConfirmDialog
        cancelLabel={t('action.cancel')}
        confirmLabel={confirmLabel}
        isBusy={isBusy}
        isOpen={isOpen}
        onCancel={() => {
          setIsOpen(false);
        }}
        onConfirm={confirm}
        text={text}
        title={label}
      />
    </>
  );
}
