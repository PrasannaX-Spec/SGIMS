import React, { useState, useEffect } from 'react';
import { AlertOctagon, CheckCircle2, XCircle, Clock, MapPin, User, ShieldAlert, Send } from 'lucide-react';
import { panicApi } from '../api';

export default function GlobalPanicBanner({ user }) {
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [targetAlert, setTargetAlert] = useState(null);
  const [explanation, setExplanation] = useState('Situation checked on site and resolved by supervisor.');
  const [outcome, setOutcome] = useState('RESOLVED');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const canResolve = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN' || user?.role === 'SUPERVISOR';

  if (user?.role === 'CLIENT') {
    return null;
  }

  const fetchActiveAlerts = async () => {
    try {
      const res = await panicApi.getCompanyActiveAlerts();
      setActiveAlerts(res.data || []);
    } catch (e) {
      // Ignore background poll errors
    }
  };

  useEffect(() => {
    fetchActiveAlerts();
    const timer = setInterval(fetchActiveAlerts, 4000);
    return () => clearInterval(timer);
  }, []);

  if (!activeAlerts || activeAlerts.length === 0) {
    return null;
  }

  const alert = activeAlerts[0]; // Most recent active panic

  const handleOpenResolve = (alt) => {
    setTargetAlert(alt);
    setExplanation('Situation verified on site and resolved by supervisor.');
    setShowResolveModal(true);
    setErrorMsg(null);
  };

  const handleQuickResolve = async (e) => {
    e.preventDefault();
    if (!targetAlert) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await panicApi.quickResolveAlert(targetAlert.panic_alert_id, {
        explanation: explanation || 'Situation verified and cleared by supervisor.',
        outcome
      });
      setShowResolveModal(false);
      setTargetAlert(null);
      await fetchActiveAlerts();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to resolve alert.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Top Banner Visible to All Roles */}
      <div className="bg-red-600 text-white px-4 py-3 shadow-lg border-b-2 border-red-800 animate-pulse transition">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="p-1.5 bg-white text-red-600 rounded-full animate-bounce">
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-black text-sm uppercase tracking-wider">
                  🚨 ACTIVE EMERGENCY PANIC ALERT ({alert.alert_number})
                </span>
                <span className="bg-red-900/80 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                  {alert.alert_status}
                </span>
              </div>
              <p className="text-xs text-red-100 flex items-center space-x-3 mt-0.5">
                <span>Guard: <strong>{alert.guard_name || alert.guard?.full_name || 'Guard on Duty'}</strong></span>
                <span>&bull;</span>
                <span>Site: <strong>{alert.site_name || alert.site?.site_name || 'Assigned Site'}</strong></span>
                <span>&bull;</span>
                <span>Triggered: {new Date(alert.trigger_server_time || Date.now()).toLocaleTimeString()}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {canResolve && (
              <button
                onClick={() => handleOpenResolve(alert)}
                className="px-3.5 py-1.5 bg-white text-red-700 hover:bg-red-50 text-xs font-bold rounded-md shadow-md flex items-center space-x-1.5 transition active:scale-95"
              >
                <span>⚡ One-Tap Resolve</span>
              </button>
            )}
            {!canResolve && (
              <span className="text-xs bg-red-800/80 px-3 py-1 rounded text-red-100 font-medium">
                Emergency team coordinating response
              </span>
            )}
          </div>
        </div>
      </div>

      {/* One-Tap Resolve Modal with Explanation */}
      {showResolveModal && targetAlert && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-gray-200 overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5 text-red-400" />
                <h3 className="font-bold text-sm uppercase tracking-wider">
                  One-Tap Resolve Panic Alert
                </h3>
              </div>
              <button
                onClick={() => setShowResolveModal(false)}
                className="text-gray-400 hover:text-white text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleQuickResolve} className="p-5 space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-900">
                <p><strong>Alert:</strong> {targetAlert.alert_number}</p>
                <p><strong>Guard:</strong> {targetAlert.guard_name || targetAlert.guard?.full_name}</p>
                <p><strong>Site:</strong> {targetAlert.site_name || targetAlert.site?.site_name}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Resolution Explanation *
                </label>
                <textarea
                  required
                  rows={3}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Provide resolution reason (e.g. Guard verified safe, situation controlled)..."
                  className="w-full text-xs border border-gray-300 rounded-md p-2.5 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Outcome Status
                </label>
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-full text-xs border border-gray-300 rounded-md p-2 bg-gray-50"
                >
                  <option value="RESOLVED">Resolved - Situation Controlled</option>
                  <option value="FALSE_ALARM">False Alarm / Accidental Trigger</option>
                  <option value="ASSISTED">Assisted by Emergency Services / Field Unit</option>
                </select>
              </div>

              {errorMsg && (
                <div className="p-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                  {errorMsg}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowResolveModal(false)}
                  className="px-3.5 py-2 border border-gray-300 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition flex items-center space-x-1.5 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Resolving...' : 'Confirm & Close Alert'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
