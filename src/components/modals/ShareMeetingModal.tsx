import React, { useState } from 'react';
import { Copy, Check, Lock, Globe, X, Mail } from 'lucide-react';
import { Meeting } from '../../types/meeting';

interface ShareMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: Meeting | null;
}

export const ShareMeetingModal: React.FC<ShareMeetingModalProps> = ({
  isOpen,
  onClose,
  meeting
}) => {
  const [copied, setCopied] = useState(false);
  const [emailInvite, setEmailInvite] = useState('');

  if (!isOpen || !meeting) return null;

  const shareUrl = `${window.location.origin}/#meeting/${meeting.id}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
            Share Meeting
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Privacy badge */}
          <div className="flex items-center gap-2 p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs">
            {meeting.confidential ? (
              <>
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-neutral-600 dark:text-neutral-300">
                  Meeting marked as <strong className="text-neutral-900 dark:text-white">Confidential</strong>. Access restricted to members.
                </span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-neutral-600 dark:text-neutral-300">
                  Accessible to authorized workspace team members.
                </span>
              </>
            )}
          </div>

          {/* Copy link */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Direct Link
            </label>
            <div className="flex gap-2">
              <input
                readOnly
                type="text"
                value={shareUrl}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 text-neutral-600 dark:text-neutral-300 font-mono focus:outline-hidden"
              />
              <button
                onClick={copyToClipboard}
                className="px-3.5 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Invite collaborator */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Invite by Email
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="colleague@company.com"
                value={emailInvite}
                onChange={e => setEmailInvite(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
              />
              <button
                onClick={() => {
                  if (emailInvite) {
                    alert(`Invitation envoyée à ${emailInvite}`);
                    setEmailInvite('');
                  }
                }}
                className="px-3.5 h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700/60 text-neutral-700 dark:text-neutral-200 text-xs font-medium flex items-center gap-1.5 shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Invite</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-3 bg-neutral-50 dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
