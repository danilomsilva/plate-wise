import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { login } from '../lib/auth';
import { SessionProvider } from '../session/session';

function renderAppAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SessionProvider>
        <App />
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('route guards', () => {
  it('sends an anonymous visitor from a protected route to the welcome screen', async () => {
    renderAppAt('/settings');
    expect(await screen.findByText(/a daily read on how you.re eating/i)).toBeInTheDocument();
  });

  it('lets a signed-in, onboarded user reach Home', async () => {
    await login({ email: 'demo@platewise.test', password: 'demo1234' });
    renderAppAt('/');
    expect(await screen.findByRole('button', { name: /add an entry/i })).toBeInTheDocument();
  });
});
