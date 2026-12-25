'use client';

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>לא הצלחנו לטעון את הנתונים</h1>
      <button type="button" onClick={reset}>
        ניסיון נוסף
      </button>
    </main>
  );
}
