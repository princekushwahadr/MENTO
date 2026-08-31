import React, { useState } from 'react';
import {
  Sparkles,
  Shield,
  KeyRound,
  Lock,
  Mail,
  User,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (isRegister) {
        if (!name.trim()) {
          throw new Error('Please enter your full name');
        }
        await register({ name, email, password });
      } else {
        const result = await login({
          email,
          password,
          totpCode: requires2FA && !useRecoveryCode ? totpCode : undefined,
          recoveryCode: requires2FA && useRecoveryCode ? recoveryCode : undefined,
        });

        if (result.requires2FA) {
          setRequires2FA(true);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-8 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle background glow effect */}
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-sm relative z-10">
        <div className="flex justify-center items-center gap-2.5 select-none">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight font-outfit">Mento</h1>
            <p className="text-[10px] text-indigo-300 font-medium">Your AI-powered path from syllabus to success.</p>
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-sm relative z-10 px-4">
        <div className="bg-white py-6 px-5 sm:px-6 shadow-xl rounded-xl border border-slate-200">
          {/* Header Title */}
          <div className="mb-4 text-center">
            <h2 className="text-base font-bold text-slate-900">
              {requires2FA
                ? 'Two-Factor Verification'
                : isRegister
                ? 'Create your student account'
                : 'Welcome back'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {requires2FA
                ? useRecoveryCode
                  ? 'Enter an 8-character backup recovery code'
                  : 'Enter the 6-digit code from your authenticator app'
                : isRegister
                ? 'Get your customized AI study plan in under 2 minutes'
                : 'Sign in to access your study plans and review sessions'}
            </p>
          </div>

          {error && (
            <div className="mb-3.5 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-3" onSubmit={handleSubmit}>
            {!requires2FA ? (
              <>
                {isRegister && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <input
                        id="register-name-input"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Morgan"
                        className="block w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 bg-slate-50/50"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <input
                      id="auth-email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="block w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 bg-slate-50/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <input
                      id="auth-password-input"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      minLength={8}
                      className="block w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 bg-slate-50/50"
                    />
                  </div>
                  {isRegister && (
                    <p className="text-[10px] text-slate-400 mt-0.5">Must be at least 8 characters</p>
                  )}
                </div>
              </>
            ) : (
              /* 2FA Form Section */
              <div className="space-y-3 animate-in fade-in">
                {!useRecoveryCode ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 text-center">
                      6-Digit Authenticator Code
                    </label>
                    <input
                      id="totp-code-input"
                      type="text"
                      maxLength={6}
                      autoFocus
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="block w-full text-center tracking-[0.4em] font-mono text-xl py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 bg-slate-50"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 text-center">
                      Emergency Recovery Code
                    </label>
                    <input
                      id="recovery-code-input"
                      type="text"
                      autoFocus
                      required
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                      placeholder="9F4A-3B2C"
                      className="block w-full text-center tracking-wider font-mono text-base py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 bg-slate-50"
                    />
                  </div>
                )}

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecoveryCode(!useRecoveryCode);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 underline"
                  >
                    {useRecoveryCode ? 'Use 6-digit TOTP app code instead' : 'Lost your phone? Use a recovery code'}
                  </button>
                </div>
              </div>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              disabled={isLoading}
              className="w-full mt-1.5 flex justify-center items-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 shadow-xs transition disabled:opacity-50"
            >
              {isLoading ? (
                <span>Verifying...</span>
              ) : requires2FA ? (
                <>
                  <Shield className="w-3.5 h-3.5" />
                  <span>Verify & Sign In</span>
                </>
              ) : isRegister ? (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Sign In to Mento</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {!requires2FA && (
            <div className="mt-4 text-center border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">
                {isRegister ? 'Already have an account?' : "Don't have an account yet?"}{' '}
                <button
                  id="toggle-auth-mode-btn"
                  type="button"
                  onClick={() => {
                    setIsRegister(!isRegister);
                    setError(null);
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-700 transition"
                >
                  {isRegister ? 'Sign in' : 'Create account'}
                </button>
              </p>
            </div>
          )}

          {requires2FA && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  setRequires2FA(false);
                  setError(null);
                }}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ← Back to standard login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
