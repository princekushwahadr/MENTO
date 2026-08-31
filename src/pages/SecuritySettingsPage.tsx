import React, { useState, useEffect } from 'react';
import {
  Shield,
  KeyRound,
  Lock,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Download,
  Eye,
  EyeOff,
  History,
  FileDown,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Modal } from '../components/common/Modal';

export const SecuritySettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [securityStatus, setSecurityStatus] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 2FA Setup Flow State
  const [isSettingUp2FA, setIsSettingUp2FA] = useState(false);
  const [setupData, setSetupData] = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [backupRecoveryCodes, setBackupRecoveryCodes] = useState<string[]>([]);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);

  // Disable 2FA Modal
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableError, setDisableError] = useState<string | null>(null);

  const fetchSecurityData = async () => {
    try {
      setIsLoading(true);
      const [secRes, logRes] = await Promise.all([
        api.get<any>('/auth/2fa/status'),
        api.get<any>('/auth/audit-logs'),
      ]);
      setSecurityStatus(secRes);
      setAuditLogs(logRes.logs || []);
    } catch (e) {
      console.error('Failed to load security data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
  }, []);

  const handleStart2FASetup = async () => {
    try {
      setSetupError(null);
      const res = await api.post<{ secret: string; qrCodeUrl: string }>('/auth/2fa/setup');
      setSetupData(res);
      setIsSettingUp2FA(true);
    } catch (e: any) {
      setSetupError(e.message || 'Failed to initiate 2FA setup.');
    }
  };

  const handleConfirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    setIsVerifying2FA(true);

    try {
      const res = await api.post<{ recoveryCodes: string[] }>('/auth/2fa/verify-and-enable', {
        totpCode: verificationCode,
      });
      setBackupRecoveryCodes(res.recoveryCodes);
      await refreshUser();
      await fetchSecurityData();
    } catch (e: any) {
      setSetupError(e.message || 'Invalid code. Please check your authenticator app.');
    } finally {
      setIsVerifying2FA(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisableError(null);
    try {
      await api.post('/auth/2fa/disable', { password: disablePassword });
      setShowDisableModal(false);
      setDisablePassword('');
      await refreshUser();
      await fetchSecurityData();
    } catch (e: any) {
      setDisableError(e.message || 'Incorrect password.');
    }
  };

  const handleExportData = async () => {
    try {
      const data = await api.get<any>('/user/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mento_export_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export error:', e);
      alert('Failed to export study data.');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-outfit tracking-tight">
            Security & Authentication Control
          </h1>
        </div>
        <p className="text-sm text-slate-500 mt-1">
          Manage hardware/app-based 2FA (TOTP), emergency recovery keys, and security audit logs.
        </p>
      </div>

      {/* Two-Factor Authentication Status Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                user?.twoFactorEnabled
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Two-Factor Authentication (TOTP)</h3>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    user?.twoFactorEnabled
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {user?.twoFactorEnabled ? 'Active & Enforced' : 'Disabled'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-lg">
                Protect your account using standard TOTP apps (Google Authenticator, Microsoft Authenticator, 1Password, or Authy).
              </p>
            </div>
          </div>

          <div>
            {user?.twoFactorEnabled ? (
              <button
                onClick={() => setShowDisableModal(true)}
                className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition"
              >
                Disable 2FA
              </button>
            ) : (
              <button
                id="setup-2fa-btn"
                onClick={handleStart2FASetup}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-indigo-500/20 transition"
              >
                <KeyRound className="w-4 h-4" />
                Configure 2FA
              </button>
            )}
          </div>
        </div>

        {/* In-Place 2FA Setup Flow */}
        {isSettingUp2FA && !user?.twoFactorEnabled && (
          <div className="p-6 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-6 animate-in fade-in">
            <div className="border-b border-indigo-100 pb-3">
              <h4 className="text-sm font-bold text-indigo-950">Setup Authenticator App</h4>
              <p className="text-xs text-indigo-800 mt-0.5">
                Scan the QR code below using your phone's authenticator app, or copy the setup key manually.
              </p>
            </div>

            {setupError && (
              <div className="p-3 rounded-xl bg-rose-100 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{setupError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* QR Code / Secret */}
              <div className="space-y-3">
                <div className="p-3 bg-white rounded-2xl border border-indigo-200 inline-block shadow-xs">
                  <img
                    src={setupData?.qrCodeUrl}
                    alt="2FA QR Code"
                    className="w-44 h-44 rounded-xl"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 block mb-1">
                    Manual Setup Key
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-mono font-bold bg-white px-3 py-1.5 rounded-lg border border-indigo-200 text-slate-800 select-all">
                      {setupData?.secret}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(setupData?.secret || '')}
                      className="p-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700"
                      title="Copy Key"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Code Verification Form */}
              <form onSubmit={handleConfirm2FA} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Enter 6-Digit Code to Confirm
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full text-center font-mono text-2xl tracking-[0.4em] py-3 rounded-xl border border-indigo-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsSettingUp2FA(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifying2FA || verificationCode.length !== 6}
                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 disabled:opacity-50"
                  >
                    {isVerifying2FA ? 'Verifying...' : 'Verify & Activate 2FA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Backup Recovery Codes Display */}
        {backupRecoveryCodes.length > 0 && (
          <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4 animate-in fade-in">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-amber-950">Save Your Emergency Backup Codes</h4>
                <p className="text-xs text-amber-800 mt-0.5">
                  If you lose access to your authenticator app, these one-time codes are the ONLY way to regain access to your account.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-4 rounded-xl border border-amber-200">
              {backupRecoveryCodes.map((code, i) => (
                <code key={i} className="text-xs font-mono font-bold text-slate-800 text-center py-1">
                  {code}
                </code>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(backupRecoveryCodes.join('\n'));
                  alert('Recovery codes copied to clipboard.');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Copy All Codes
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Security Audit Trail & Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Audit Log (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900 font-outfit">Security Activity & Audit Log</h3>
          </div>

          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No recent security events logged.</p>
            ) : (
              auditLogs.map((log, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-800 capitalize">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      IP: {log.ipAddress || '127.0.0.1'} • {log.userAgent?.slice(0, 30)}...
                    </p>
                  </div>
                  <span className="text-slate-400 font-mono text-[10px]">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Data Ownership & GDPR */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <FileDown className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900 font-outfit">Data Portability (GDPR)</h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Export your full study history, notes, flashcards, test attempts, and custom study plans in open JSON format.
            </p>
          </div>

          <button
            onClick={handleExportData}
            className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" /> Download Complete Archive
          </button>
        </div>
      </div>

      {/* Disable 2FA Password Modal */}
      <Modal
        isOpen={showDisableModal}
        onClose={() => setShowDisableModal(false)}
        title="Disable Two-Factor Authentication"
        description="Please confirm your account password to remove 2FA protection."
      >
        <form onSubmit={handleDisable2FA} className="space-y-4">
          {disableError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{disableError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Account Password
            </label>
            <input
              type="password"
              required
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              placeholder="••••••••"
              className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowDisableModal(false)}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-md shadow-rose-500/20"
            >
              Confirm & Disable
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
