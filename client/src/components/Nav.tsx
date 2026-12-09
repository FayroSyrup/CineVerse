'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function Nav() {
  const { user, logout } = useAuth();
  const router = useRouter();

  return (
    <nav className="nav">
      <Link href="/" className="brand">CineVerse</Link>
      <Link href="/">Movies</Link>
      {user && <Link href="/communities">Communities</Link>}
      {user?.role === 'ADMIN' && <Link href="/audit">Audit log</Link>}
      {user?.role === 'ADMIN' && <Link href="/provenance">Provenance</Link>}
      <span className="spacer" />
      {user ? (
        <>
          <span className="muted">{user.name} ({user.role})</span>
          <button
            className="secondary"
            onClick={() => {
              logout();
              router.push('/login');
            }}
          >
            Log out
          </button>
        </>
      ) : (
        <Link href="/login">Log in</Link>
      )}
    </nav>
  );
}