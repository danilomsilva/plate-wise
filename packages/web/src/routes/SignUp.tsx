import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { TextField } from '../components/TextField';
import { ApiClientError } from '../lib/api';
import { signup } from '../lib/auth';
import { isEmail, MIN_PASSWORD } from '../lib/validation';
import { useSession } from '../session/session';

type Errors = { email?: string; password?: string; confirm?: string };

export function SignUp() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!isEmail(email)) next.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD) next.password = `At least ${MIN_PASSWORD} characters.`;
    if (confirm !== password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await signup({ email: email.trim(), password });
      await refresh();
      navigate('/onboarding');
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
        <Button type="submit" form="signup-form" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Continue'}
        </Button>
      }
    >
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
        Create your account
      </h1>
      <form id="signup-form" onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-3">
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
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <p className="mt-2 text-xs text-ink-muted">At least {MIN_PASSWORD} characters.</p>
        {formError && <p className="text-[13px] text-danger">{formError}</p>}
      </form>
    </ScreenLayout>
  );
}
