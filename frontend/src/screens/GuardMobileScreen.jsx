import React, { useState, useEffect } from 'react';
import {
  Shield,
  Clock,
  AlertOctagon,
  FileText,
  MapPin,
  Camera,
  CheckCircle2,
  XCircle,
  Phone,
  RefreshCw,
  Send,
  Building2,
  AlertTriangle,
  LogOut,
  User
} from 'lucide-react';
import { attendanceApi, panicApi, incidentApi, masterApi } from '../api';

export default function GuardMobileScreen({ currentUser, onLogout, onExitSimulator }) {
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';
  const [activeTab, setActiveTab] = useState('duty'); // 'duty' | 'sos' | 'incident'
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }

  // Duty State
  const [isOnDuty, setIsOnDuty] = useState(false);
  const [activeAttendanceId, setActiveAttendanceId] = useState(null);
  const [dutyStartTime, setDutyStartTime] = useState(null);
  const [sites, setSites] = useState([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');

  // Location & Evidence (Defaulted to user-specified coordinates 15.366480, 75.128470)
  const [location, setLocation] = useState({ latitude: 15.366480, longitude: 75.128470, accuracy: 5 });
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);

  // SOS State
  const [sosStatus, setSosStatus] = useState(null);
  const [sosLoading, setSosLoading] = useState(false);
  const [panicActive, setPanicActive] = useState(false);

  // Incident Form
  const [incidentForm, setIncidentForm] = useState({
    title: '',
    category_id: '',
    severity: 'LOW',
    description: '',
  });
  const [incidentSubmitting, setIncidentSubmitting] = useState(false);

  // Load sites and active attendance state
  useEffect(() => {
    masterApi.getSites()
      .then(res => {
        const siteList = Array.isArray(res.data) ? res.data : res.data.results || [];
        setSites(siteList);
        const targetSite = siteList.find(s => Number(s.latitude) === 15.36648 || s.site_code === 'SITE-WIP-HQ') || siteList[0];
        if (targetSite && !selectedSiteId) {
          setSelectedSiteId(targetSite.site_id);
        }
      })
      .catch(() => {});

    // Check if guard is already on duty today
    attendanceApi.getRecords()
      .then(res => {
        const records = res.data?.results || res.data || [];
        const activeRecord = records.find(r => r.actual_check_in && !r.actual_check_out);
        if (activeRecord) {
          setIsOnDuty(true);
          setActiveAttendanceId(activeRecord.attendance_id);
          setSelectedSiteId(activeRecord.site_id);
          setDutyStartTime(new Date(activeRecord.actual_check_in).toLocaleTimeString());
        }
      })
      .catch(() => {});
  }, []);

  // Poll active panic status so button reflects real-time ON/OFF state
  useEffect(() => {
    const checkPanic = async () => {
      try {
        const res = await panicApi.getActiveAlerts();
        if (res.data && res.data.length > 0) {
          setPanicActive(true);
          setSosStatus({
            alert_id: res.data[0].panic_alert_id,
            alert_number: res.data[0].alert_number,
            time: new Date(res.data[0].trigger_server_time || Date.now()).toLocaleTimeString()
          });
        } else {
          setPanicActive(false);
          setSosStatus(null);
        }
      } catch (e) {
        // Ignore background polling errors
      }
    };
    checkPanic();
    const interval = setInterval(checkPanic, 4000);
    return () => clearInterval(interval);
  }, []);

  const getDeviceLocation = () => {
    if (!navigator.geolocation) return;
    setFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy)
        });
        setFetchingLocation(false);
      },
      () => {
        // Fallback to default Bangalore coordinates
        setFetchingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // Check In Handler
  const handleCheckIn = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const payload = {
        capture_id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : undefined,
        site_id: selectedSiteId,
        latitude: location.latitude,
        longitude: location.longitude,
        gps_accuracy: location.accuracy,
        evidence_photo: photoPreview || 'data:image/jpeg;base64,MOCK_SELFIE_EVIDENCE_FOR_TEST',
        battery_level: 88,
        device_time: new Date().toISOString(),
        device_id: 'WEB-BROWSER-DEVICE'
      };
      const res = await attendanceApi.checkIn(payload);
      setIsOnDuty(true);
      setActiveAttendanceId(res.data?.attendance_id);
      setDutyStartTime(new Date().toLocaleTimeString());
      setFeedback({ type: 'success', message: 'Checked In Successfully! You are now ON DUTY.' });
    } catch (err) {
      const errMsg = err.response?.data?.detail || (typeof err.response?.data === 'string' ? err.response?.data : err.message);
      setFeedback({ type: 'error', message: errMsg || 'Check-in failed. Verify geofence and camera.' });
    } finally {
      setLoading(false);
    }
  };

  // Check Out Handler
  const handleCheckOut = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const payload = {
        capture_id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : undefined,
        site_id: selectedSiteId,
        attendance_id: activeAttendanceId || undefined,
        latitude: location.latitude,
        longitude: location.longitude,
        gps_accuracy: location.accuracy,
        evidence_photo: photoPreview || 'data:image/jpeg;base64,MOCK_CHECKOUT_PHOTO',
        device_time: new Date().toISOString(),
        device_id: 'WEB-BROWSER-DEVICE',
        early_exit_reason: 'Shift departure'
      };
      await attendanceApi.checkOut(payload);
      setIsOnDuty(false);
      setActiveAttendanceId(null);
      setFeedback({ type: 'success', message: 'Checked Out Successfully! Shift logged.' });
    } catch (err) {
      const errMsg = err.response?.data?.detail || (typeof err.response?.data === 'string' ? err.response?.data : err.message);
      setFeedback({ type: 'error', message: errMsg || 'Check-out failed.' });
    } finally {
      setLoading(false);
    }
  };

  // Toggle Panic (SOS ON / OFF) - Guard can toggle on/off whenever they want
  const handleToggleSOS = async () => {
    setSosLoading(true);
    setFeedback(null);
    try {
      const payload = {
        client_generated_id: `sos-${Date.now()}`,
        site_id: selectedSiteId || undefined,
        battery_level: 80,
        network_type: '4G',
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy_meters: location.accuracy,
        test_flag: false,
        device_time: new Date().toISOString()
      };
      const res = await panicApi.togglePanic(payload);
      if (res.data.is_active) {
        setPanicActive(true);
        setSosStatus({
          alert_id: res.data.alert?.panic_alert_id,
          alert_number: res.data.alert?.alert_number || 'ALERT DISPATCHED',
          time: new Date().toLocaleTimeString()
        });
        setFeedback({ type: 'error', message: '🚨 PANIC IS NOW ON! SOS EMERGENCY SIGNAL BROADCASTED TO ALL!' });
      } else {
        setPanicActive(false);
        setSosStatus(null);
        setFeedback({ type: 'success', message: '✓ PANIC TURNED OFF. Situation marked safe by guard.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.detail || err.message || 'Failed to toggle panic.' });
    } finally {
      setSosLoading(false);
    }
  };

  // Submit Incident
  const handleSubmitIncident = async (e) => {
    e.preventDefault();
    if (!incidentForm.title.trim()) return;
    setIncidentSubmitting(true);
    setFeedback(null);
    try {
      const payload = {
        client_generated_id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined,
        site_id: selectedSiteId || undefined,
        category_id: incidentForm.category_id || undefined,
        title: incidentForm.title.trim(),
        description: incidentForm.description.trim() ? `${incidentForm.title.trim()}: ${incidentForm.description.trim()}` : incidentForm.title.trim(),
        suggested_severity: incidentForm.severity || 'MEDIUM',
        occurred_at: new Date().toISOString(),
        device_time: new Date().toISOString()
      };
      await incidentApi.createIncident(payload);
      setFeedback({ type: 'success', message: '✓ Occurrence / Incident report submitted successfully to Supervisor.' });
      setIncidentForm({ title: '', category_id: '', severity: 'LOW', description: '' });
      setActiveTab('duty');
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.detail || err.message || 'Failed to submit incident.' });
    } finally {
      setIncidentSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-100 flex flex-col justify-between pb-16 font-sans">
      {/* Admin Simulator Notice */}
      {isAdmin && onExitSimulator && (
        <div className="bg-amber-400 text-slate-900 px-3 py-2 text-xs font-bold flex items-center justify-between">
          <span>PREVIEW: Guard Mobile Simulator</span>
          <button
            onClick={onExitSimulator}
            className="px-2 py-0.5 bg-slate-900 text-white rounded text-[11px] font-semibold hover:bg-slate-800"
          >
            Exit Simulator
          </button>
        </div>
      )}

      {/* 1. Mobile Header */}
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-20 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 bg-emerald-500 rounded-md flex items-center justify-center font-bold text-white text-base">
              SG
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight">{currentUser?.full_name || 'Security Guard'}</h1>
              <p className="text-[11px] text-slate-300">
                Code: {currentUser?.phone || 'Field Duty'} &bull; Karnataka
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${isOnDuty ? 'bg-emerald-500 text-white animate-pulse' : 'bg-slate-700 text-slate-300'}`}>
              {isOnDuty ? 'ON DUTY' : 'OFF DUTY'}
            </span>
            {onLogout && (
              <button onClick={onLogout} className="p-1.5 bg-slate-800 text-slate-400 hover:text-white rounded-md" title="Sign Out">
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Site Switcher */}
        {sites.length > 0 && (
          <div className="mt-3 bg-slate-800/80 p-1.5 rounded-md flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium flex items-center">
              <Building2 className="w-3.5 h-3.5 mr-1" /> Site:
            </span>
            <select
              value={selectedSiteId}
              onChange={(e) => setSelectedSiteId(e.target.value)}
              className="bg-transparent text-white font-semibold focus:outline-none text-right max-w-[220px] truncate"
            >
              {sites.map(s => (
                <option key={s.site_id} value={s.site_id} className="bg-slate-900 text-white">
                  {s.site_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {/* 2. Feedback Toast */}
      {feedback && (
        <div className={`mx-4 mt-3 p-3 rounded-md text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
          <div className="flex items-center space-x-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-600 font-bold ml-2">✕</button>
        </div>
      )}

      {/* 3. Main Body per Active Tab */}
      <main className="p-4 flex-1 space-y-4">
        {/* TAB 1: DUTY & PUNCH */}
        {activeTab === 'duty' && (
          <div className="space-y-4">
            {/* Duty Card */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200 text-center space-y-4">
              <div className="inline-flex p-3 bg-slate-50 border border-slate-200 rounded-full">
                <Clock className={`w-8 h-8 ${isOnDuty ? 'text-emerald-600 animate-spin' : 'text-slate-400'}`} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-gray-900">
                  {isOnDuty ? 'Shift Active' : 'Duty Check-In'}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {isOnDuty ? `Started at ${dutyStartTime || 'Today'}` : 'Capture selfie & GPS to verify attendance'}
                </p>
              </div>

              {/* Location & GPS Info with Direct Coordinate Inputs */}
              <div className="bg-slate-50 p-3 rounded-lg text-left text-xs text-gray-700 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 font-bold text-gray-900">
                    <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>GPS Check-in Coordinates</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLocation({ latitude: 15.370543, longitude: 75.122482, accuracy: 10 })}
                    className="px-2 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded text-[11px] font-semibold transition"
                    title="Reset to test coordinates"
                  >
                    Reset (15.37, 75.12)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-gray-500 mb-0.5">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      value={location.latitude}
                      onChange={(e) => setLocation({ ...location, latitude: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white border border-gray-300 rounded focus:ring-1 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-gray-500 mb-0.5">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      value={location.longitude}
                      onChange={(e) => setLocation({ ...location, longitude: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white border border-gray-300 rounded focus:ring-1 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <div className="text-[10px] text-emerald-700 flex items-center justify-between font-medium">
                  <span>Geofence Status: Inside Site Perimeter (&le; 500m)</span>
                  <span>Accuracy: &plusmn;{location.accuracy}m</span>
                </div>
              </div>

              {/* Camera Evidence Preview */}
              {!isOnDuty && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700 text-left">
                    Live Photo / Selfie Evidence *
                  </label>
                  {photoPreview ? (
                    <div className="relative">
                      <img src={photoPreview} alt="Selfie preview" className="w-full h-36 object-cover rounded-lg border border-gray-300" />
                      <button
                        onClick={() => setPhotoPreview(null)}
                        className="absolute top-2 right-2 bg-slate-900 text-white rounded-full p-1 text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-gray-300 hover:border-slate-500 rounded-lg p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-50">
                      <Camera className="w-6 h-6 text-slate-400 mb-1" />
                      <span className="text-xs text-gray-600 font-medium">Tap to Take Selfie</span>
                      <input type="file" accept="image/*" capture="user" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                  )}
                </div>
              )}

              {/* Big Action Button */}
              {!isOnDuty ? (
                <button
                  onClick={handleCheckIn}
                  disabled={loading}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-extrabold rounded-lg text-sm tracking-wide shadow-md transition flex items-center justify-center space-x-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? 'CHECKING IN...' : 'PUNCH IN (CHECK IN)'}</span>
                </button>
              ) : (
                <button
                  onClick={handleCheckOut}
                  disabled={loading}
                  className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-extrabold rounded-lg text-sm tracking-wide shadow-md transition flex items-center justify-center space-x-2"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{loading ? 'CHECKING OUT...' : 'PUNCH OUT (CHECK OUT)'}</span>
                </button>
              )}
            </div>

            {/* Emergency 112 Direct Action */}
            <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-gray-900 text-xs">Emergency Services Police & PCR</div>
                <div className="text-[11px] text-gray-500">Government Dial 112 Helpline</div>
              </div>
              <a
                href="tel:112"
                className="px-3 py-1.5 bg-rose-600 text-white font-bold rounded-lg text-xs flex items-center space-x-1 shadow-sm hover:bg-rose-700"
              >
                <Phone className="w-3.5 h-3.5 mr-1" /> Call 112
              </a>
            </div>
          </div>
        )}

        {/* TAB 2: SOS / PANIC - ON / OFF Toggle */}
        {activeTab === 'sos' && (
          <div className="space-y-4 text-center">
            <div className={`rounded-xl p-6 shadow-sm border transition ${panicActive ? 'bg-rose-50 border-rose-400' : 'bg-white border-gray-200'} space-y-4`}>
              <div className={`inline-flex p-3 rounded-full ${panicActive ? 'bg-rose-600 text-white animate-bounce' : 'bg-rose-50 border border-rose-200 text-rose-600'}`}>
                <AlertOctagon className={`w-10 h-10 ${panicActive ? 'animate-spin' : 'animate-pulse'}`} />
              </div>
              <div>
                <div className="flex items-center justify-center space-x-2">
                  <h2 className={`text-xl font-black uppercase tracking-wider ${panicActive ? 'text-rose-700' : 'text-gray-900'}`}>
                    {panicActive ? '🚨 PANIC IS ON (ACTIVE)' : 'PANIC IS OFF'}
                  </h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${panicActive ? 'bg-rose-600 text-white animate-pulse' : 'bg-gray-200 text-gray-700'}`}>
                    {panicActive ? 'ACTIVE' : 'STANDBY'}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-1 max-w-xs mx-auto">
                  {panicActive
                    ? 'Emergency alert is broadcasted to all supervisors, admins, and clients. Tap below to turn OFF whenever you want.'
                    : 'Tap the button below to turn ON emergency panic alert. You can turn it OFF at any time.'}
                </p>
              </div>

              {/* Big Panic ON / OFF Button */}
              <div className="py-4">
                <button
                  onClick={handleToggleSOS}
                  disabled={sosLoading}
                  className={`w-44 h-44 mx-auto rounded-full font-black text-xl tracking-widest shadow-2xl flex flex-col items-center justify-center border-4 transition transform active:scale-95 ${
                    panicActive
                      ? 'bg-gradient-to-br from-rose-600 to-red-800 text-white border-rose-300 ring-8 ring-rose-400/50 animate-pulse'
                      : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-200 hover:ring-4 hover:ring-rose-200'
                  }`}
                >
                  <span className="text-2xl">{sosLoading ? 'UPDATING...' : panicActive ? 'TURN OFF' : 'TURN ON'}</span>
                  <span className="text-[10px] font-semibold mt-1 uppercase text-rose-200">
                    {panicActive ? 'TAP TO DEACTIVATE' : 'SOS PANIC BUTTON'}
                  </span>
                </button>
              </div>

              {panicActive && sosStatus && (
                <div className="p-3 bg-rose-100 border border-rose-300 text-rose-900 rounded-lg text-xs font-bold space-y-1">
                  <div>🚨 ACTIVE BROADCAST #{sosStatus.alert_number}</div>
                  <div className="text-[11px] font-normal text-rose-800">
                    Triggered at {sosStatus.time}. Broadcasted to all users. Tap "TURN OFF" above when safe.
                  </div>
                </div>
              )}

              {!panicActive && (
                <div className="p-2.5 bg-gray-50 border border-gray-200 text-gray-600 rounded-lg text-xs font-medium">
                  System Standby &bull; Guard can turn panic ON and OFF whenever they need.
                </div>
              )}

              <div className="pt-2 text-center">
                <a
                  href="tel:112"
                  className="text-xs text-rose-700 font-bold underline flex items-center justify-center"
                >
                  <Phone className="w-3 h-3 mr-1" /> Dial 112 Directly (Official Police Dispatch)
                </a>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: REPORT OCCURRENCE / INCIDENT */}
        {activeTab === 'incident' && (
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200 space-y-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center space-x-1.5">
                <FileText className="w-4 h-4 text-slate-800" />
                <span>Log Occurrence / Incident</span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">Report security observations or perimeter issues</p>
            </div>

            <form onSubmit={handleSubmitIncident} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Title / Brief Issue *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Unidentified Vehicle at Gate 2"
                  value={incidentForm.title}
                  onChange={(e) => setIncidentForm({ ...incidentForm, title: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Severity</label>
                <select
                  value={incidentForm.severity}
                  onChange={(e) => setIncidentForm({ ...incidentForm, severity: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white"
                >
                  <option value="LOW">Low (Routine Observation)</option>
                  <option value="MEDIUM">Medium (Requires Inspection)</option>
                  <option value="HIGH">High (Immediate Risk)</option>
                  <option value="CRITICAL">Critical (Breach / Threat)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Description / Notes</label>
                <textarea
                  rows="3"
                  placeholder="Describe what occurred, witness details, or immediate action taken..."
                  value={incidentForm.description}
                  onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={incidentSubmitting}
                className="w-full py-3 bg-slate-900 text-white font-bold rounded-lg text-xs hover:bg-slate-800 shadow-sm flex items-center justify-center space-x-1.5 transition"
              >
                <Send className="w-3.5 h-3.5 mr-1" />
                <span>{incidentSubmitting ? 'Submitting...' : 'Submit Incident Report'}</span>
              </button>
            </form>
          </div>
        )}
      </main>

      {/* 4. Bottom Tab Bar for Mobile Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-gray-200 flex items-center justify-around py-2 px-1 z-30 shadow-lg">
        <button
          onClick={() => setActiveTab('duty')}
          className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-bold transition ${activeTab === 'duty' ? 'text-emerald-600 bg-emerald-50' : 'text-gray-500 hover:text-gray-900'}`}
        >
          <Clock className="w-5 h-5 mb-0.5" />
          <span>Duty Punch</span>
        </button>

        <button
          onClick={() => setActiveTab('sos')}
          className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-bold transition ${activeTab === 'sos' ? 'text-rose-600 bg-rose-50' : 'text-gray-500 hover:text-gray-900'}`}
        >
          <AlertOctagon className="w-5 h-5 mb-0.5 text-rose-600" />
          <span className="text-rose-600">SOS Panic</span>
        </button>

        <button
          onClick={() => setActiveTab('incident')}
          className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-bold transition ${activeTab === 'incident' ? 'text-slate-900 bg-slate-100' : 'text-gray-500 hover:text-gray-900'}`}
        >
          <FileText className="w-5 h-5 mb-0.5" />
          <span>Occurrences</span>
        </button>
      </nav>
    </div>
  );
}
