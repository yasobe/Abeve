'use client';

import Image from 'next/image';
import { useActionState, useState, useTransition } from 'react';
import { confirmSecondStep, startEnrollment, type EnrollState } from './actions';

/** `factorId` is the second step this person already has, or `null` to add one. */
export function TwoStepForm({ factorId }: { factorId: string | null }) {
  const [enrollment, setEnrollment] = useState<EnrollState | null>(null);
  const [startProblem, setStartProblem] = useState<string | null>(null);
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
        <p>לחשבון שלך אין עדיין אימות דו-שלבי. צריך אותו רק כדי להיות מנהל.</p>
        {startProblem !== null && <p role="alert">{startProblem}</p>}
        <button disabled={isStarting} onClick={start} type="button">
          הוספת אימות דו-שלבי
        </button>
      </>
    );
  }

  return (
    <form action={confirm}>
      {enrollment !== null && (
        <>
          <p>סורקים את התמונה באפליקציית אימות, למשל Google Authenticator.</p>
          {/* The picture is inside its own address, so there is nothing to download or resize. */}
          <Image alt="קוד לסריקה" height={200} src={enrollment.qrCode} unoptimized width={200} />
          <p>
            אי אפשר לסרוק? מקלידים את המפתח: <code dir="ltr">{enrollment.secret}</code>
          </p>
        </>
      )}
      <input name="factorId" type="hidden" value={activeFactor} />
      <label htmlFor="code">הקוד מאפליקציית האימות</label>
      <input autoComplete="one-time-code" id="code" inputMode="numeric" name="code" />
      {problem !== null && <p role="alert">{problem}</p>}
      <button disabled={isPending} type="submit">
        אישור
      </button>
    </form>
  );
}
