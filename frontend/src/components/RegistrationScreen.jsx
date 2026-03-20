import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AppCard, CenteredPage, FormField, PrimaryButton, TextInput } from './ui';

export function RegistrationScreen() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    studentId: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field, value) {
    setFormData((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!formData.name || !formData.email || !formData.studentId || !formData.password) {
      setError('Please fill in all fields.');
      setSuccess('');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          student_id: formData.studentId.trim(),
          password: formData.password,
        }),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error || 'Registration failed.');
        return;
      }

      setSuccess('Registration successful. Redirecting to login...');
      setFormData({
        name: '',
        email: '',
        studentId: '',
        password: '',
      });
      setTimeout(() => navigate('/'), 800);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CenteredPage>
      <AppCard>
        <h1 className="text-2xl font-bold text-center text-[#212529] dark:text-[#E0E0E0] mb-8">Create an Account</h1>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <FormField label="Full Name" htmlFor="register-name">
            <TextInput
              id="register-name"
              type="text"
              placeholder="Jane Doe"
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
            />
          </FormField>

          <FormField label="Bilkent Email" htmlFor="register-email">
            <TextInput
              id="register-email"
              type="email"
              placeholder="jane.doe@ug.bilkent.edu.tr"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </FormField>

          <FormField label="Student ID" htmlFor="register-student-id">
            <TextInput
              id="register-student-id"
              type="text"
              placeholder="22000000"
              value={formData.studentId}
              onChange={(e) => updateField('studentId', e.target.value)}
            />
          </FormField>

          <FormField label="Password" htmlFor="register-password">
            <div className="relative">
              <TextInput
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                className="pr-10"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => updateField('password', e.target.value)}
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
            {success ? <p className="text-emerald-600 text-sm mt-1">{success}</p> : null}
          </FormField>

          <div className="pt-2">
            <PrimaryButton type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Registering...' : 'Register'}
            </PrimaryButton>
          </div>
        </form>

        <div className="mt-6 text-center text-sm">
          <Link to="/" className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline font-medium">
            Already have an account? Log in.
          </Link>
        </div>
      </AppCard>
    </CenteredPage>
  );
}
