import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { handleCallback } from '../spotify/auth';
import s from './Screens.module.css';

export default function CallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    handleCallback().then(
      () => {
        if (live) navigate('/', { replace: true });
      },
      (e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [navigate]);

  return (
    <div className={s.center}>
      <div className={s.wordmark}>TONAL</div>
      {error ? (
        <>
          <p className={`${s.copy} ${s.err}`}>{error}</p>
          <a className={s.link} href="/">
            Try signing in again
          </a>
        </>
      ) : (
        <p className={s.copy}>Signing you in…</p>
      )}
    </div>
  );
}
