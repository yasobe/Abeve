import type { AuthService, NotificationService, PushAccess } from '@repo/shared';
import { useState } from 'react';
import { ActionButton, Notice, Page, Paragraph, Problem, useAction } from './form';

interface AccountScreenProps {
  auth: AuthService;
  email: string;
  notifications: NotificationService | null;
  saveTextFile: (name: string, text: string) => Promise<void>;
  onBack: () => void;
}

const PUSH_SENTENCES: Record<PushAccess['status'], string> = {
  on: 'ההתראות פועלות בטלפון הזה.',
  blocked: 'ההתראות חסומות. אפשר להפעיל אותן בהגדרות של הטלפון.',
  unavailable: 'ההתראות עוד לא מחוברות בגרסה הזאת.',
};

export function AccountScreen({
  auth,
  email,
  notifications,
  saveTextFile,
  onBack,
}: AccountScreenProps) {
  const [push, setPush] = useState<PushAccess['status'] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { isBusy, problem, run } = useAction();

  if (isDeleting) {
    return (
      <Page title="מחיקת החשבון">
        <Paragraph>{`כל המידע של ${email} יימחק לתמיד. אי אפשר לשחזר אותו.`}</Paragraph>
        {problem !== null && <Problem>{problem}</Problem>}
        <ActionButton
          disabled={isBusy}
          kind="danger"
          label="כן, למחוק לתמיד"
          onPress={() => void run(() => auth.deleteAccount())}
        />
        <ActionButton
          disabled={isBusy}
          label="ביטול"
          onPress={() => {
            setIsDeleting(false);
          }}
        />
      </Page>
    );
  }

  const exportData = async () => {
    await saveTextFile('my-data.json', JSON.stringify(await auth.exportData(), null, 2));
  };
  return (
    <Page title="החשבון שלי">
      <Paragraph>{email}</Paragraph>
      {problem !== null && <Problem>{problem}</Problem>}
      <ActionButton label="חזרה" onPress={onBack} />
      {push !== null && <Notice>{PUSH_SENTENCES[push]}</Notice>}
      {notifications !== null && push !== 'on' && (
        <ActionButton
          disabled={isBusy}
          label="הפעלת התראות"
          onPress={() =>
            void run(async () => {
              setPush(await notifications.register({ ask: true }));
            })
          }
        />
      )}
      <ActionButton
        disabled={isBusy}
        label="הורדת המידע שלי"
        onPress={() => void run(exportData)}
      />
      <ActionButton
        disabled={isBusy}
        label="יציאה"
        onPress={() => void run(() => auth.signOut())}
      />
      <ActionButton
        disabled={isBusy}
        label="יציאה מכל המכשירים"
        onPress={() => void run(() => auth.signOutEverywhere())}
      />
      <ActionButton
        disabled={isBusy}
        label="מחיקת החשבון"
        onPress={() => {
          setIsDeleting(true);
        }}
      />
    </Page>
  );
}
