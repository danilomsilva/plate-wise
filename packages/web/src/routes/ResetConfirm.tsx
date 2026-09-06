import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { TextField } from '../components/TextField';
import { ApiClientError } from '../lib/api';
import { resetConfirm } from '../lib/auth';
import { MIN_PASSWORD } from '../lib/validation';

type Errors = { token?: string; password?: string; confirm?: string };

export function ResetConfirm() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!token.trim()) next.token = 'Paste the code from your email.';
    if (password.length < MIN_PASSWORD) next.password = `At least ${MIN_PASSWORD} characters.`;
    if (confirm !== password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      await resetConfirm({ token: token.trim(), password });
      navigate('/signin');
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenLayout
      onBack={() => navigate('/reset')}
      footer={
        <Button type="submit" form="reset-confirm-form" disabled={saving}>
          {saving ? 'Saving…' : 'Set new password'}
        </Button>
      }
    >
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
        Choose a new password
      </h1>
      <form
        id="reset-confirm-form"
        onSubmit={onSubmit}
        noValidate
        className="mt-6 flex flex-col gap-3"
      >
        <TextField
          label="Reset code"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          error={errors.token}
        />
        <TextField
          label="New password"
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
        {formError && <p className="text-[13px] text-danger">{formError}</p>}
      </form>
    </ScreenLayout>
  );
}
