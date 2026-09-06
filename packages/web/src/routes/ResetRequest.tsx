import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { TextField } from '../components/TextField';
import { ApiClientError } from '../lib/api';
import { resetRequest } from '../lib/auth';
import { isEmail } from '../lib/validation';

export function ResetRequest() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      await resetRequest({ email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <ScreenLayout
        onBack={() => navigate('/signin')}
        footer={<Button onClick={() => navigate('/reset/confirm')}>I have a code</Button>}
      >
        <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">Check your email</h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-ink-quiet">
          If an account exists for {email.trim()}, a reset link is on its way. The link carries a
          code you&rsquo;ll enter on the next screen.
        </p>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout
      onBack={() => navigate('/signin')}
      footer={
        <Button type="submit" form="reset-form" disabled={sending}>
          {sending ? 'Sending…' : 'Send reset link'}
        </Button>
      }
    >
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
        Reset your password
      </h1>
      <p className="mt-3 text-[15px] leading-[1.5] text-ink-quiet">
        Enter your email and we&rsquo;ll send a link with a reset code.
      </p>
      <form id="reset-form" onSubmit={onSubmit} noValidate className="mt-6">
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error ?? undefined}
        />
      </form>
    </ScreenLayout>
  );
}
