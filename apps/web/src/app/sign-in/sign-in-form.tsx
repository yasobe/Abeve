'use client';

import { useActionState } from 'react';
import { signIn, type SignInState } from './actions';

const START: SignInState = { sentTo: null, problem: null };

export function SignInForm() {
  const [{ sentTo, problem }, action, isPending] = useActionState(signIn, START);

  return (
    <form action={action}>
      {sentTo === null ? (
        <>
          <label htmlFor="email">כתובת מייל</label>
          <input autoComplete="email" id="email" name="email" required type="email" />
        </>
      ) : (
        <>
          <p>שלחנו קוד אל {sentTo}</p>
          <input name="email" type="hidden" value={sentTo} />
          <label htmlFor="code">הקוד מהמייל</label>
          <input autoComplete="one-time-code" id="code" inputMode="numeric" name="code" />
        </>
      )}
      {problem !== null && <p role="alert">{problem}</p>}
      <button
        disabled={isPending}
        name="step"
        type="submit"
        value={sentTo === null ? 'email' : 'code'}
      >
        {sentTo === null ? 'שליחת קוד' : 'כניסה'}
      </button>
      {sentTo !== null && (
        <button disabled={isPending} formNoValidate name="step" type="submit" value="restart">
          כתובת אחרת
        </button>
      )}
    </form>
  );
}
