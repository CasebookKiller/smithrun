// src/App.tsx

import { useEffect, useState } from 'react';
import { ProgressSpinner } from 'primereact/progressspinner';

import { api, getToken, setToken, type User } from './api';
import LoginPage from './pages/LoginPage';
import TimelinePage from './pages/TimelinePage';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.me();
        if (alive) setUser(res.user);
      } catch {
        setToken(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="app-center">
        <ProgressSpinner />
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  return (
    <TimelinePage
      user={user}
      onLogout={async () => {
        await api.logout().catch(() => undefined);
        setToken(null);
        setUser(null);
      }}
    />
  );
}
