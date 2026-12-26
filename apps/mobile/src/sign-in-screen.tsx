import {
  emailSchema,
  LOCAL_SIGN_IN_CODE,
  SIGN_IN_CODE_LENGTH,
  type AuthService,
  type FeatureFlags,
  type PublicFlags,
} from '@repo/shared';
import { useEffect, useState } from 'react';
import { ActionButton, Field, Notice, Page, Paragraph, Problem, useAction } from './form';

interface SignInScreenProps {
  auth: AuthService;
  flags: FeatureFlags;
  isSampleData: boolean;
}

export function SignInScreen({ auth, flags, isSampleData }: SignInScreenProps) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [on, setOn] = useState<PublicFlags | null>(null);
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

  const sendCode = () => {
    const address = emailSchema.safeParse(email);
    if (!address.success) {
      setProblem('כתובת המייל לא תקינה.');
      return;
    }
    void run(async () => {
      await auth.requestCode(address.data, 'he');
      setCode('');
      setSentTo(address.data);
    });
  };

  if (sentTo === null) {
    return (
      <Page title="כניסה">
        <Paragraph>נשלח לך קוד במייל. אין צורך בסיסמה, וגם אין צורך להירשם מראש.</Paragraph>
        <Field
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          label="כתובת מייל"
          onChangeText={setEmail}
          onSubmitEditing={sendCode}
          value={email}
        />
        {problem !== null && <Problem>{problem}</Problem>}
        <ActionButton disabled={isBusy} kind="main" label="שליחת קוד" onPress={sendCode} />
        {on?.sign_in_google && (
          <ActionButton
            disabled={isBusy}
            label="כניסה עם Google"
            onPress={() => void run(() => auth.signInWith('google'))}
          />
        )}
        {on?.sign_in_apple && (
          <ActionButton
            disabled={isBusy}
            label="כניסה עם Apple"
            onPress={() => void run(() => auth.signInWith('apple'))}
          />
        )}
      </Page>
    );
  }

  const enter = () => void run(() => auth.verifyCode(sentTo, code));
  return (
    <Page title="הקוד מהמייל">
      <Paragraph>{`שלחנו קוד בן ${SIGN_IN_CODE_LENGTH} ספרות אל ${sentTo}`}</Paragraph>
      {isSampleData && (
        <Notice>{`אין עדיין שרת, ולכן לא נשלח מייל. הקוד הוא ${LOCAL_SIGN_IN_CODE}`}</Notice>
      )}
      <Field
        autoComplete="one-time-code"
        inputMode="numeric"
        label="הקוד"
        onChangeText={setCode}
        onSubmitEditing={enter}
        textContentType="oneTimeCode"
        value={code}
      />
      {problem !== null && <Problem>{problem}</Problem>}
      <ActionButton disabled={isBusy} kind="main" label="כניסה" onPress={enter} />
      <ActionButton disabled={isBusy} label="שליחת קוד חדש" onPress={sendCode} />
      <ActionButton
        disabled={isBusy}
        label="כתובת אחרת"
        onPress={() => {
          setProblem(null);
          setSentTo(null);
        }}
      />
    </Page>
  );
}
