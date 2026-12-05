
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Auth({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'answerer'
  });

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = e =>
    setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const u = mode === 'login'
        ? await login({
            email: form.email,
            password: form.password
          })
        : await register(form);

      const params = new URLSearchParams(location.search);
      const redirect = params.get('redirect');

      // Only answerers can join private quizzes.
      if (redirect && u.role === 'answerer') {
        nav(redirect, { replace: true });
        return;
      }

      nav(
        u.role === 'creator' ? '/creator' : '/answerer',
        { replace: true }
      );

    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth card">
      <p className="eyebrow">WAYQUIZFLOW ACCOUNT</p>

      <h1>
        {mode === 'login' ? 'Welcome back' : 'Create your account'}
      </h1>

      <p className="muted">
        {mode === 'login'
          ? 'Log in to continue.'
          : 'Choose how you want to use QuizFlow.'}
      </p>

      <form onSubmit={submit}>
        {mode === 'register' && (
          <>
            <label>
              Full name
              <input
                name="name"
                value={form.name}
                onChange={change}
                required
              />
            </label>

            <label>
              Account type
              <select
                name="role"
                value={form.role}
                onChange={change}
              >
                <option value="answerer">Answerer / Participant</option>
                <option value="creator">Creator</option>
              </select>
            </label>
          </>
        )}

        <label>
          Email
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={change}
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            minLength="8"
            value={form.password}
            onChange={change}
            required
          />
        </label>

        {error && <p className="error">{error}</p>}

        <button className="primary full" disabled={busy}>
          {busy
            ? 'Please wait…'
            : mode === 'login'
              ? 'Log in'
              : 'Create account'}
        </button>
      </form>

      <p className="muted">
        {mode === 'login' ? (
          <>
            New here? <Link to="/register">Create an account</Link>
          </>
        ) : (
          <>
            Already registered? <Link to="/login">Log in</Link>
          </>
        )}
      </p>
    </section>
  );
}
