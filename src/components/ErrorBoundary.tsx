// src/components/ErrorBoundary.tsx
//
// Перехватывает ошибки рендера React и отправляет их в журнал владельца.

import React from 'react';

import { reportClientError } from '../lib/errorLog';

interface State {
  hasError: boolean;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    reportClientError({
      message: error?.message || 'React render error',
      stack: `${error?.stack ?? ''}\n${info.componentStack ?? ''}`,
      context: 'react.boundary',
    });
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#14161b',
          color: '#e7e9ee',
        }}
      >
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <h1 style={{ fontSize: 22, marginBottom: 10 }}>
            Что-то пошло не так
          </h1>
          <p style={{ color: '#8b93a7', marginBottom: 18 }}>
            Мы записали ошибку и скоро её исправим. Попробуйте обновить
            страницу.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 18px',
              borderRadius: 10,
              border: 'none',
              background: '#e8a838',
              color: '#14161b',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Обновить
          </button>
        </div>
      </div>
    );
  }
}
