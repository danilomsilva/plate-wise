import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { TextField } from '../components/TextField';
import { ApiClientError } from '../lib/api';
import { login } from '../lib/auth';
import { isEmail } from '../lib/validation';
import { useSession } from '../session/session';

type Errors = { email?: string; password?: string };

export function SignIn() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!isEmail(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await login({ email: email.trim(), password });
      await refresh();
      navigate('/');
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenLayout
      onBack={() => navigate('/welcome')}
      footer={
        <Button type="submit" form="signin-form" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      }
    >
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">Sign in</h1>
      <form id="signin-form" onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-3">
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <button
          type="button"
          onClick={() => navigate('/reset')}
          className="mt-3.5 self-start text-sm text-accent"
        >
          Forgot password?
        </button>
        {formError && <p className="text-[13px] text-danger">{formError}</p>}
      </form>
    </ScreenLayout>
  );
}
