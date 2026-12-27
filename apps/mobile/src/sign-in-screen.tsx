import {
  emailSchema,
  LOCAL_SIGN_IN_CODE,
  readSignInDraft,
  SIGN_IN_CODE_LENGTH,
  waitsForCode,
  type AuthService,
  type FeatureFlags,
  type PublicFlags,
} from '@repo/shared';
import { AppText, Button, Field, Loading, Message } from '@repo/ui/native';
import { useEffect, useState } from 'react';
import { LegalLinks } from './legal-screen';
import type { TextStorage } from './lib/chunked-storage';
import { LanguageButtons, Page } from './page';
import { usePreferences } from './preferences';
import { useAction } from './use-action';
import { useDraft } from './use-draft';

interface SignInScreenProps {
  auth: AuthService;
  flags: FeatureFlags;
  isSampleData: boolean;
  storage: TextStorage;
}

const DRAFT_KEY = 'draft-sign-in';

export function SignInScreen({ auth, flags, isSampleData, storage }: SignInScreenProps) {
  const { t, locale } = usePreferences();
  const { draft, change, forget } = useDraft(storage, DRAFT_KEY, readSignInDraft);
  const [code, setCode] = useState('');
  const [on, setOn] = useState<PublicFlags | null>(null);
  // Decided once, so the screen does not change while the person types.
  const [openedAt] = useState(() => Date.now());
  const { isBusy, problem, setProblem, run } = useAction();

  useEffect(() => {
    let isOpen = true;
    void flags.load().then((loaded) => {
      if (isOpen) setOn(loaded);
    });
    return () => {
      isOpen = false;
    };
  }, [flags]);

  if (draft === null) return <Loading label={t('status.loading')} />;
  const { email } = draft;

  const sendCode = () => {
    const address = emailSchema.safeParse(email);
    if (!address.success) {
      setProblem('problem.email');
      return;
    }
    void run(async () => {
      await auth.requestCode(address.data, locale);
      setCode('');
      const now = Date.now();
      change({ email, typedAt: now, sent: { to: address.data, at: now } });
    });
  };
  const message = problem !== null && <Message kind="problem">{t(problem)}</Message>;

  if (draft.sent === null || !waitsForCode(draft, openedAt)) {
    return (
      <Page title={t('signIn.title')}>
        <AppText>{t('signIn.intro')}</AppText>
        <Field
          isReadOnly={isBusy}
          kind="email"
          label={t('signIn.email')}
          onChangeText={(text) => {
            change({ email: text, typedAt: Date.now(), sent: null });
          }}
          onSubmit={sendCode}
          value={email}
        />
        {message}
        <Button disabled={isBusy} kind="main" label={t('signIn.sendCode')} onPress={sendCode} />
        {on?.sign_in_google && (
          <Button
            disabled={isBusy}
            label={t('signIn.google')}
            onPress={() => void run(() => auth.signInWith('google'))}
          />
        )}
        {on?.sign_in_apple && (
          <Button
            disabled={isBusy}
            label={t('signIn.apple')}
            onPress={() => void run(() => auth.signInWith('apple'))}
          />
        )}
        <LegalLinks />
        <LanguageButtons />
      </Page>
    );
  }

  const { to } = draft.sent;
  const enter = () =>
    void run(async () => {
      await auth.verifyCode(to, code);
      await forget();
    });
  return (
    <Page title={t('signIn.codeTitle')}>
      <AppText>{t('signIn.codeSent', { length: SIGN_IN_CODE_LENGTH, email: to })}</AppText>
      {isSampleData && <Message>{t('signIn.localCode', { code: LOCAL_SIGN_IN_CODE })}</Message>}
      <Field
        isReadOnly={isBusy}
        kind="code"
        label={t('signIn.code')}
        onChangeText={setCode}
        onSubmit={enter}
        value={code}
      />
      {message}
      <Button disabled={isBusy} kind="main" label={t('signIn.enter')} onPress={enter} />
      <Button disabled={isBusy} kind="quiet" label={t('signIn.newCode')} onPress={sendCode} />
      <Button
        disabled={isBusy}
        kind="quiet"
        label={t('signIn.otherAddress')}
        onPress={() => {
          setProblem(null);
          change({ email, typedAt: Date.now(), sent: null });
        }}
      />
    </Page>
  );
}
