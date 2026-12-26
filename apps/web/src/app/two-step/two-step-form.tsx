'use client';

import type { PlainMessageKey } from '@repo/shared';
import { Button, Field, Message } from '@repo/ui';
import Image from 'next/image';
import { useActionState, useState, useTransition } from 'react';
import { useTranslate } from '@/language';
import { confirmSecondStep, startEnrollment, type EnrollState } from './actions';

/** `factorId` is the second step this person already has, or `null` to add one. */
export function TwoStepForm({ factorId }: { factorId: string | null }) {
  const t = useTranslate();
  const [enrollment, setEnrollment] = useState<EnrollState | null>(null);
  const [startProblem, setStartProblem] = useState<PlainMessageKey | null>(null);
  const [isStarting, startTransition] = useTransition();
  const [{ problem }, confirm, isPending] = useActionState(confirmSecondStep, { problem: null });
  const activeFactor = factorId ?? enrollment?.factorId;

  if (activeFactor === undefined) {
    const start = () => {
      startTransition(async () => {
        const result = await startEnrollment();
        if ('problem' in result) setStartProblem(result.problem);
        else setEnrollment(result);
      });
    };
    return (
      <>
        <p>{t('twoStep.missing')}</p>
        {startProblem !== null && <Message kind="problem">{t(startProblem)}</Message>}
        <Button disabled={isStarting} kind="main" label={t('twoStep.add')} onPress={start} />
      </>
    );
  }

  return (
    <form action={confirm}>
      {enrollment !== null && (
        <>
          <p>{t('twoStep.scan')}</p>
          {/* The picture is inside its own address, so there is nothing to download or resize. */}
          <Image
            alt={t('twoStep.picture')}
            height={200}
            src={enrollment.qrCode}
            unoptimized
            width={200}
          />
          <p>
            {t('twoStep.typeKey')} <code dir="ltr">{enrollment.secret}</code>
          </p>
        </>
      )}
      <input name="factorId" type="hidden" value={activeFactor} />
      <Field kind="code" label={t('twoStep.code')} name="code" />
      {problem !== null && <Message kind="problem">{t(problem)}</Message>}
      <Button disabled={isPending} kind="main" label={t('twoStep.confirm')} type="submit" />
    </form>
  );
}
