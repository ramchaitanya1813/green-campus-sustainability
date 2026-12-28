import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark, formatDateTime } from '../components/ui/Primitives';

export const PendingAdminPage: React.FC = () => {
  const { adminRequest, logout, refreshVerificationAndProfile } = useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshVerificationAndProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const rejected = adminRequest?.status === 'rejected';

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex flex-col">
      <header className="h-16 border-b border-[#E3EAE4] bg-white px-6 flex items-center justify-between">
        <Link to="/">
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526059] hover:text-[#991B1B] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#E3EAE4] rounded-2xl p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                rejected ? 'bg-[#FEF2F2] text-[#B91C1C]' : 'bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              {rejected ? <ShieldAlert className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#17231C]">
                {rejected
                  ? 'Administrator Request Rejected'
                  : 'Administrator Approval Pending'}
              </h1>
              <p className="text-sm text-[#526059] leading-relaxed">
                {rejected
                  ? 'An authorized administrator reviewed your registration request and did not grant administrator privileges.'
                  : 'Your administrator registration request has been securely submitted. Access to the admin console stays disabled until an authorized administrator approves your account.'}
              </p>
            </div>
          </div>

          {adminRequest && (
            <div className="bg-[#F8FAF7] border border-[#E3EAE4] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#526059]">Applicant</span>
                <span className="font-semibold text-[#17231C]">{adminRequest.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526059]">Email</span>
                <span className="text-[#17231C] truncate">{adminRequest.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526059]">Designation</span>
                <span className="font-medium text-[#17231C]">{adminRequest.designation}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526059]">Department</span>
                <span className="text-[#17231C]">{adminRequest.department}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526059]">Submitted</span>
                <span className="text-xs font-mono text-[#526059] tabular-nums">
                  {formatDateTime(adminRequest.createdAt)}
                </span>
              </div>
              {adminRequest.reviewNote && (
                <div className="pt-2 border-t border-[#E3EAE4]">
                  <div className="text-xs font-semibold text-[#526059] mb-0.5">Reviewer Note</div>
                  <p className="text-xs text-[#17231C]">{adminRequest.reviewNote}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
            >
              {refreshing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Check Approval Status
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 text-sm font-semibold text-[#17231C] border border-[#CBD7CE] rounded-lg hover:border-[#14532D] transition-colors cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
