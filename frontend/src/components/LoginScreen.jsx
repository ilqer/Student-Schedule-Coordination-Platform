import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AppCard, CenteredPage, FormField, PrimaryButton, TextInput } from './ui';

export function LoginScreen() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error || 'Login failed.');
        return;
      }

      localStorage.setItem('student_id', body.student_id);
      localStorage.setItem('student_email', body.email);
      localStorage.setItem('student_name', body.name);
      navigate('/dashboard');
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CenteredPage>
      <AppCard>
        <h1 className="text-2xl font-bold text-center text-[#212529] dark:text-[#E0E0E0] mb-8">Welcome Back</h1>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <FormField label="Email" htmlFor="login-email">
            <TextInput
              id="login-email"
              type="email"
              placeholder="jane.doe@ug.bilkent.edu.tr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Password" htmlFor="login-password">
            <div className="relative">
              <TextInput
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="pr-10"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#212529] dark:text-[#E0E0E0] opacity-50 hover:opacity-100 transition-opacity"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error ? <p className="text-red-500 text-sm mt-1">{error}</p> : null}
          </FormField>

          <div className="pt-2">
            <PrimaryButton type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Logging in...' : 'Log in'}
            </PrimaryButton>
          </div>
        </form>

        <div className="mt-6 text-center text-sm">
          <Link to="/register" className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline font-medium">
            Create new account.
          </Link>
        </div>
      </AppCard>
    </CenteredPage>
  );
}
