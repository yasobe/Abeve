import Link from 'next/link';
import { config } from '@/env';
import { isDashboardOpen } from '@/dashboard-access';

export default function HomePage() {
  return (
    <main>
      <h1>שם המוצר ייקבע בהמשך</h1>
      <p>התשתית עובדת. כאן יהיה האתר הציבורי.</p>
      {isDashboardOpen(config) && <Link href="/dashboard">לדשבורד</Link>}
      {config.supabase !== null && <Link href="/sign-in">כניסה</Link>}
    </main>
  );
}
