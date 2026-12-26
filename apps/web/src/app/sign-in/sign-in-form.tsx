'use client';

import { SIGN_IN_CODE_LENGTH } from '@repo/shared';
import { Button, Field, Message } from '@repo/ui';
import { useActionState } from 'react';
import { useTranslate } from '@/language';
import { signIn, type SignInState } from './actions';

const START: SignInState = { sentTo: null, problem: null };

export function SignInForm() {
  const t = useTranslate();
  const [{ sentTo, problem }, action, isPending] = useActionState(signIn, START);

  return (
    <form action={action}>
      {sentTo === null ? (
        <Field key="email" kind="email" label={t('signIn.email')} name="email" required />
      ) : (
        <>
          <p>{t('signIn.codeSent', { length: SIGN_IN_CODE_LENGTH, email: sentTo })}</p>
          <input name="email" type="hidden" value={sentTo} />
          <Field key="code" kind="code" label={t('signIn.codeTitle')} name="code" />
        </>
      )}
      {problem !== null && <Message kind="problem">{t(problem)}</Message>}
      <Button
        disabled={isPending}
        kind="main"
        label={t(sentTo === null ? 'signIn.sendCode' : 'signIn.enter')}
        name="step"
        type="submit"
        value={sentTo === null ? 'email' : 'code'}
      />
      {sentTo !== null && (
        <Button
          disabled={isPending}
          formNoValidate
          label={t('signIn.otherAddress')}
          name="step"
          type="submit"
          value="restart"
        />
      )}
    </form>
  );
}
