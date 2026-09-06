import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { login } from '../lib/auth';
import { SessionProvider } from '../session/session';

describe('parse → confirm → save', () => {
  it('types a meal, confirms the resolved items, and saves it to the day', async () => {
    const user = userEvent.setup();
    await login({ email: 'demo@platewise.test', password: 'demo1234' });

    render(
      <MemoryRouter initialEntries={['/add']}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </MemoryRouter>,
    );

    const textarea = await screen.findByPlaceholderText(/what did you eat/i);
    await user.type(textarea, 'chicken and rice');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Parser resolves two fixture items.
    expect(
      await screen.findByText(/grilled chicken breast/i, undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/white rice, cooked/i)).toBeInTheDocument();
    expect(screen.getByText(/around \d[\d,]* kcal/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^save$/i }));

    // Lands on the day view with the new entry.
    expect(
      await screen.findByText(/grilled chicken breast, white rice, cooked/i, undefined, {
        timeout: 4000,
      }),
    ).toBeInTheDocument();
  });
});
