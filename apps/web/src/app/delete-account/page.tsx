import { LegalPage, legalMetadata } from '@/legal-page';

export const generateMetadata = legalMetadata('deleteAccount');

export default function DeleteAccountPage() {
  return <LegalPage name="deleteAccount" />;
}
