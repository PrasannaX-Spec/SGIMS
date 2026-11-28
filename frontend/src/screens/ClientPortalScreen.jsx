import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Shield,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  Eye,
  User,
  Users,
  MapPin,
  ChevronRight,
  Filter,
  WifiOff,
  Search,
  Check,
  ShieldCheck,
  Award
} from 'lucide-react';
import { clientPortalApi } from '../api';

export default function ClientPortalScreen({ user, initialTab = 'dashboard' }) {
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  // Navigation State
  const [activeTab, setActiveTab] = useState(initialTab || 'dashboard');
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Simulation / Preview State (for Admin)
  const [previewUser, setPreviewUser] = useState(null);
  const [simulatedData, setSimulatedData] = useState(null);

  // Data States
  const [dashboard, setDashboard] = useState(null);
  const [sites, setSites] = useState([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [deployment, setDeployment] = useState(null);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [approvedAttendance, setApprovedAttendance] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [invoicesData, setInvoicesData] = useState(null);
  const [agencyContact, setAgencyContact] = useState(null);
  const [preferences, setPreferences] = useState([]);

  // Modals & Forms State
  const [activeModal, setActiveModal] = useState(null); // 'safe_card' | 'att_query'
  const [modalData, setModalData] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  // Form Fields
  const [attQueryForm, setAttQueryForm] = useState({ record_id: '', reason: '' });

  // Month & Year for Attendance Downloads
  const [downloadMonth, setDownloadMonth] = useState(new Date().getMonth() + 1);
  const [downloadYear, setDownloadYear] = useState(new Date().getFullYear());

  // Sync initialTab when prop changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Offline detection
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch Core Portal Data
  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      if (previewUser) {
        // Admin Preview Mode
        const res = await clientPortalApi.getAdminPreview(previewUser.user_id);
        setSimulatedData(res.data);
        setDashboard(res.data.dashboard);
        const previewSites = res.data.dashboard?.sites || [];
        setSites(previewSites);
        if (previewSites.length > 0 && !selectedSiteId) {
          setSelectedSiteId(previewSites[0].site_id);
        }
      } else {
        // Normal Client / Previewing Client Data
        const [dashRes, sitesRes, docsRes, contactRes, prefRes, invRes] = await Promise.allSettled([
          clientPortalApi.getDashboard(),
          clientPortalApi.getSites(),
          clientPortalApi.getDocuments(),
          clientPortalApi.getAgencyContact(),
          clientPortalApi.getPreferences(),
          clientPortalApi.getInvoices(),
        ]);

        if (dashRes.status === 'fulfilled') setDashboard(dashRes.value.data);
        if (sitesRes.status === 'fulfilled') {
          setSites(sitesRes.value.data);
          if (sitesRes.value.data.length > 0 && !selectedSiteId) {
            setSelectedSiteId(sitesRes.value.data[0].site_id);
          }
        }
        if (docsRes.status === 'fulfilled') setDocuments(docsRes.value.data);
        if (contactRes.status === 'fulfilled') setAgencyContact(contactRes.value.data);
        if (prefRes.status === 'fulfilled') setPreferences(prefRes.value.data);
        if (invRes.status === 'fulfilled') setInvoicesData(invRes.value.data);
      }

      setLastUpdated(new Date());
    } catch (err) {
      console.error("Portal data loading failed:", err);
    } finally {
      setLoading(false);
    }
  }, [previewUser, selectedSiteId]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  // Load site-specific deployment & attendance when selectedSiteId changes
  useEffect(() => {
    if (!selectedSiteId) return;

    const loadSiteDetails = async () => {
      try {
        const [depRes, todayAttRes, appAttRes] = await Promise.allSettled([
          clientPortalApi.getDeployment(selectedSiteId),
          clientPortalApi.getTodayAttendance(selectedSiteId),
          clientPortalApi.getApprovedAttendance(selectedSiteId),
        ]);

        if (depRes.status === 'fulfilled') setDeployment(depRes.value.data);
        if (todayAttRes.status === 'fulfilled') setTodayAttendance(todayAttRes.value.data);
        if (appAttRes.status === 'fulfilled') setApprovedAttendance(appAttRes.value.data);
      } catch (err) {
        console.error("Site details loading failed:", err);
      }
    };

    loadSiteDetails();
  }, [selectedSiteId]);

  // Show transient alert message
  const showFeedback = (msg, isError = false) => {
    setFeedbackMsg({ text: msg, isError });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  // ----------------------------------------------------------------------------
  // Action Handlers
  // ----------------------------------------------------------------------------

  const handleAttendanceQuerySubmit = async (e) => {
    e.preventDefault();
    if (!attQueryForm.record_id || !attQueryForm.reason) return;
    setFormSubmitting(true);
    try {
      await clientPortalApi.raiseAttendanceQuery({
        attendance_record_id: attQueryForm.record_id,
        site_id: selectedSiteId,
        reason: attQueryForm.reason
      });
      showFeedback("Attendance query ticket created. Supervisor / Admin will investigate.");
      setActiveModal(null);
      setAttQueryForm({ record_id: '', reason: '' });
      loadPortalData();
    } catch (err) {
      showFeedback(err.message || "Failed to submit attendance query.", true);
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDownloadMonthlyAttendance = async () => {
    if (!selectedSiteId) return;
    try {
      const res = await clientPortalApi.downloadMonthlyAttendance(selectedSiteId, downloadMonth, downloadYear);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `monthly_attendance_${downloadYear}_${downloadMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showFeedback("Monthly attendance sheet downloaded successfully.");
    } catch (err) {
      showFeedback(err.message || "Monthly attendance sheet can only be downloaded for locked billing periods.", true);
    }
  };

  // Status Badge Color Helper
  const getStatusBadge = (statusWord) => {
    switch (statusWord) {
      case 'On Duty':
      case 'Attendance Approved':
      case 'Resolved':
      case 'ACTIVE':
      case 'Full Deployment':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Not Yet Confirmed':
      case 'Attendance Pending Approval':
      case 'Not Yet Approved':
      case 'Status Not Updated':
      case 'Alert Raised':
      case 'Agency Acknowledged':
      case 'Responding':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Replacement Assigned':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Shift Completed':
      case 'Closed':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const currentSite = sites.find(s => String(s.site_id) === String(selectedSiteId)) || sites[0] || null;

  return (
    <div className="space-y-6">
      {/* 1. Admin Preview Mode Banner */}
      {previewUser && (
        <div className="bg-amber-500 text-slate-900 px-4 py-3 rounded-md flex items-center justify-between font-medium shadow-sm">
          <div className="flex items-center space-x-2">
            <Eye className="w-5 h-5" />
            <span>
              <strong>PREVIEW MODE:</strong> Simulating client portal as <strong>{previewUser.full_name}</strong> ({previewUser.email}).
              Scoped strictly to permitted sites.
            </span>
          </div>
          <button
            onClick={() => { setPreviewUser(null); setSimulatedData(null); setActiveTab('dashboard'); }}
            className="px-3 py-1 bg-slate-900 text-white rounded-md text-xs font-semibold hover:bg-slate-800 transition"
          >
            Exit Simulation
          </button>
        </div>
      )}

      {/* 2. Offline Status Warning */}
      {isOffline && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-md flex items-center space-x-2 text-sm">
          <WifiOff className="w-4 h-4 flex-shrink-0 text-amber-600" />
          <span>You are currently offline. Showing cached information.</span>
        </div>
      )}

      {/* 3. Feedback Toast */}
      {feedbackMsg && (
        <div className={`p-3 rounded-md text-sm font-medium flex items-center space-x-2 transition ${feedbackMsg.isError ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
          {feedbackMsg.isError ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* 4. Portal Header */}
      <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-slate-900 text-white rounded-md">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                {previewUser ? `Client Portal — ${previewUser.full_name}` : (user?.client_company_name || 'Client Security Portal')}
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Karnataka Security Services Ltd &bull; Dedicated Client Services Console &bull; Updated {lastUpdated.toLocaleTimeString()}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {/* Site Selector Dropdown */}
          {sites.length > 0 && (
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold uppercase text-gray-500">Site:</span>
              <select
                value={selectedSiteId}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="bg-gray-50 border border-gray-300 rounded-md text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-slate-900 font-medium"
              >
                {sites.map(s => (
                  <option key={s.site_id} value={s.site_id}>{s.site_name}</option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={loadPortalData}
            disabled={loading}
            className="p-2 border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 transition"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 5. Navigation Tabs */}
      <div className="flex flex-wrap border-b border-gray-200 gap-1 bg-white p-1 rounded-t-md">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: Building2 },
          { id: 'sites', label: 'Assigned Sites & Guards', icon: MapPin },
          { id: 'attendance', label: 'Attendance', icon: Clock },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold rounded-md transition ${
                isActive
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------------------ */}
      {/* TAB 1: DASHBOARD                                                         */}
      {/* ------------------------------------------------------------------------ */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 p-4 rounded-md shadow-sm">
              <span className="text-xs font-bold text-gray-400 uppercase">Permitted Sites</span>
              <div className="text-2xl font-bold text-gray-900 mt-1">{dashboard?.summary?.total_permitted_sites || sites.length}</div>
              <div className="text-xs text-gray-500 mt-1">Authorized client locations</div>
            </div>
            <div className="bg-white border border-gray-200 p-4 rounded-md shadow-sm">
              <span className="text-xs font-bold text-gray-400 uppercase">Guards on Duty</span>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {dashboard?.summary?.total_confirmed_on_duty || 0}
                <span className="text-xs text-gray-400 font-normal ml-1">/ {dashboard?.summary?.total_required_guards || 0} required</span>
              </div>
              <div className="text-xs text-emerald-600 mt-1">Confirmed presence today</div>
            </div>
            <div className="bg-white border border-gray-200 p-4 rounded-md shadow-sm">
              <span className="text-xs font-bold text-gray-400 uppercase">Duty Date</span>
              <div className="text-lg font-bold text-gray-900 mt-1">
                {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
              <div className="text-xs text-gray-500 mt-1">Current operational cycle</div>
            </div>
            <div className="bg-white border border-gray-200 p-4 rounded-md shadow-sm">
              <span className="text-xs font-bold text-gray-400 uppercase">Operational Status</span>
              <div className="text-2xl font-bold text-slate-800 mt-1">
                {sites.length > 0 ? 'Active' : 'Standby'}
              </div>
              <div className="text-xs text-gray-500 mt-1">Security coverage nominal</div>
            </div>
          </div>

          {/* All Sites Summary Table */}
          <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Authorized Client Sites</h2>
                <p className="text-xs text-gray-500 mt-0.5">Select any site to view currently assigned guards, duty shifts, and attendance</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 uppercase font-semibold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Site Details</th>
                    <th className="px-4 py-3">Operational Status</th>
                    <th className="px-4 py-3 text-center">Required</th>
                    <th className="px-4 py-3 text-center">Assigned</th>
                    <th className="px-4 py-3 text-center">Confirmed Duty</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dashboard?.sites?.map(site => (
                    <tr key={site.site_id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <div className="font-bold text-gray-900">{site.site_name}</div>
                        <div className="text-gray-400 text-[11px]">{site.site_code} &bull; {site.city || 'Bengaluru'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${getStatusBadge(site.status)}`}>
                          {site.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-gray-700">{site.required_guards}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{site.assigned_guards}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-bold ${site.confirmed_on_duty >= site.required_guards ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {site.confirmed_on_duty}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => { setSelectedSiteId(site.site_id); setActiveTab('sites'); }}
                          className="px-3 py-1 bg-slate-900 text-white rounded-md text-xs font-medium hover:bg-slate-800 transition flex items-center space-x-1.5 ml-auto"
                        >
                          <span>View Assigned Guards</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!dashboard?.sites || dashboard.sites.length === 0) && (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-gray-500">
                        No sites permitted for your account. Please contact agency administration.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Agency Announcements & Notice Board */}
          <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900 uppercase">Agency Announcements & Notices</h3>
              <span className="text-xs text-gray-400">Notice Board</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboard?.announcements?.map(ann => (
                <div key={ann.announcement_id} className="p-3.5 bg-blue-50/50 rounded-md border border-blue-100">
                  <div className="font-bold text-xs text-blue-950">{ann.title}</div>
                  <p className="text-xs text-blue-900/80 mt-1">{ann.message}</p>
                  <div className="text-[11px] text-blue-700/60 mt-1.5">Valid until {new Date(ann.ends_at).toLocaleDateString()}</div>
                </div>
              ))}
              {(!dashboard?.announcements || dashboard.announcements.length === 0) && (
                <div className="col-span-full py-6 text-center text-gray-400 text-xs">No active agency notices at this time.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------------ */}
      {/* TAB 2: ASSIGNED SITES & GUARDS                                           */}
      {/* ------------------------------------------------------------------------ */}
      {activeTab === 'sites' && (
        <div className="space-y-6">
          {/* Site Selection & Summary Header */}
          <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <span className="text-xs font-bold text-gray-400 uppercase">
                  Assigned Site &bull; Duty Date: {deployment?.current_date || new Date().toISOString().split('T')[0]}
                </span>
                <h2 className="text-xl font-bold text-gray-900 mt-1 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-slate-700" />
                  {deployment?.site_name || currentSite?.site_name || 'Authorized Site'}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${getStatusBadge(deployment?.shortfall_status || 'Full Deployment')}`}>
                    {deployment?.shortfall_status || 'Full Deployment'}
                  </span>
                  <span className="text-xs text-gray-500">
                    Required: <strong>{deployment?.required_guards ?? 0}</strong> &bull; Confirmed On Duty: <strong>{deployment?.confirmed_on_duty ?? 0}</strong>
                  </span>
                </div>
              </div>

              {/* Site switcher if multiple sites */}
              {sites.length > 1 && (
                <div className="flex items-center space-x-2 self-start md:self-auto">
                  <span className="text-xs font-semibold text-gray-500">Switch Site:</span>
                  <select
                    value={selectedSiteId}
                    onChange={(e) => setSelectedSiteId(e.target.value)}
                    className="bg-gray-50 border border-gray-300 rounded-md text-xs px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-slate-900 font-medium"
                  >
                    {sites.map(s => (
                      <option key={s.site_id} value={s.site_id}>{s.site_name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Site Quick Stats Pills */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-gray-50 p-2.5 rounded-md border border-gray-200">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">Site Location</span>
                <div className="font-bold text-gray-900 mt-0.5">{currentSite?.city || 'Bengaluru'}</div>
              </div>
              <div className="bg-gray-50 p-2.5 rounded-md border border-gray-200">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">Current Shift</span>
                <div className="font-bold text-gray-900 mt-0.5">{deployment?.current_shift_name || 'Active Shift'}</div>
              </div>
              <div className="bg-gray-50 p-2.5 rounded-md border border-gray-200">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">Total Assigned</span>
                <div className="font-bold text-gray-900 mt-0.5">{deployment?.assigned_guards ?? 0} Guards</div>
              </div>
              <div className="bg-gray-50 p-2.5 rounded-md border border-gray-200">
                <span className="text-gray-400 uppercase font-semibold text-[10px]">Duty Status</span>
                <div className="font-bold text-emerald-700 mt-0.5">
                  {deployment?.confirmed_on_duty || 0} Present on Site
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Guards Section */}
          <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-gray-900 uppercase flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-700" />
                  <span>Guards Assigned to {deployment?.site_name || 'Site'}</span>
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Personnel scheduled and deployed to this authorized security post. Updated automatically on duty roster changes.
                </p>
              </div>
              <span className="text-xs font-semibold text-gray-400 self-start sm:self-auto">
                {deployment?.current_shift_guards?.length || 0} Guard(s) Listed
              </span>
            </div>

            {/* Guards Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {deployment?.current_shift_guards?.map(guard => (
                <div
                  key={guard.guard_id}
                  className="border border-gray-200 rounded-md p-4 bg-gray-50/50 flex flex-col justify-between hover:border-gray-300 hover:shadow-sm transition"
                >
                  <div>
                    {/* Top: Photo/Avatar + Name + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-3">
                        {guard.photo_url ? (
                          <img
                            src={guard.photo_url}
                            alt={guard.name}
                            className="w-11 h-11 rounded-md object-cover border border-slate-300"
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-md bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-sm border border-slate-300">
                            {guard.name ? guard.name.charAt(0) : 'G'}
                          </div>
                        )}
                        <div>
                          <h4 className="font-bold text-sm text-gray-900">{guard.name}</h4>
                          <span className="text-xs text-gray-500 font-mono font-medium">
                            ID: {guard.employee_code}
                          </span>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${getStatusBadge(guard.status_word || guard.attendance_status)}`}>
                        {guard.status_word || guard.attendance_status || 'Scheduled'}
                      </span>
                    </div>

                    {/* Duty & Shift Info */}
                    <div className="mt-3.5 space-y-1.5 text-xs text-gray-600 bg-white p-3 rounded-md border border-gray-100">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Assigned Site:</span>
                        <span className="font-semibold text-gray-800">{guard.site_name || deployment?.site_name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Assigned Shift:</span>
                        <span className="font-semibold text-gray-800">{guard.assigned_shift || guard.post || 'Regular Shift'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Shift Timing:</span>
                        <span className="font-mono text-gray-700">{guard.shift_timing}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Duty Date:</span>
                        <span className="font-medium text-gray-800">{guard.duty_date || deployment?.current_date}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Attendance:</span>
                        <span className="font-bold text-emerald-700">{guard.status_word || guard.attendance_status}</span>
                      </div>

                      {guard.is_replacement && (
                        <div className="mt-2 text-[11px] bg-blue-50 text-blue-700 border border-blue-200 p-1.5 rounded font-medium">
                          Replacement Assigned ({guard.replacement_time ? new Date(guard.replacement_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'})
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer: Timestamp & Safe Profile Modal */}
                  <div className="mt-3 pt-3 border-t border-gray-200 flex items-center justify-between text-[11px] text-gray-400">
                    <span>
                      {guard.last_updated_time ? `Updated ${new Date(guard.last_updated_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Current Shift'}
                    </span>
                    <button
                      onClick={() => { setModalData(guard); setActiveModal('safe_card'); }}
                      className="text-slate-900 font-semibold hover:underline flex items-center space-x-1"
                    >
                      <span>Verified Card</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Clean Empty State */}
              {(!deployment?.current_shift_guards || deployment.current_shift_guards.length === 0) && (
                <div className="col-span-full py-12 text-center bg-gray-50 rounded-md border border-dashed border-gray-200">
                  <Users className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-60" />
                  <div className="font-bold text-gray-700 text-sm">No Guards Currently Assigned</div>
                  <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                    No security guards are currently assigned or on duty for this site today. Guards will appear here once duty roster assignments or check-ins are recorded.
                  </p>
                </div>
              )}
            </div>

            {/* Privacy & Access Notice */}
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center space-x-2 text-xs text-slate-600">
              <Shield className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>
                <strong>Privacy & Security Policy:</strong> In compliance with security standards, guard direct telephone numbers, private residential addresses, and live GPS coordinates are protected. For operational inquiries, contact the agency control room.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------------ */}
      {/* TAB 3: ATTENDANCE                                                        */}
      {/* ------------------------------------------------------------------------ */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Monthly Sheet Download Card (Locked Periods Only) */}
          <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900 uppercase">Monthly Locked Attendance Sheets</h3>
              <p className="text-xs text-gray-500 mt-0.5">Download officially verified attendance CSV/PDF records for locked billing periods.</p>
            </div>
            <div className="flex items-center space-x-3">
              <select
                value={downloadMonth}
                onChange={(e) => setDownloadMonth(Number(e.target.value))}
                className="bg-gray-50 border border-gray-300 rounded-md text-xs px-2.5 py-1.5"
              >
                {[...Array(12)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('en', { month: 'long' })}</option>
                ))}
              </select>
              <select
                value={downloadYear}
                onChange={(e) => setDownloadYear(Number(e.target.value))}
                className="bg-gray-50 border border-gray-300 rounded-md text-xs px-2.5 py-1.5"
              >
                <option value={2026}>2026</option>
                <option value={2025}>2025</option>
              </select>
              <button
                onClick={handleDownloadMonthlyAttendance}
                className="px-3.5 py-1.5 bg-slate-900 text-white rounded-md text-xs font-semibold hover:bg-slate-800 transition flex items-center space-x-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Locked CSV</span>
              </button>
            </div>
          </div>

          {/* Today So Far (Provisional) View */}
          <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-gray-900 uppercase">Today So Far — Provisional View</h3>
                  <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase">
                    Not Yet Approved
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">Live check-in times recorded today. Not an official or final attendance record.</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 uppercase font-semibold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Guard Name</th>
                    <th className="px-4 py-3">Shift</th>
                    <th className="px-4 py-3">Check-In</th>
                    <th className="px-4 py-3">Check-Out</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Source Labels</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {todayAttendance.map(att => (
                    <tr key={att.attendance_id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-bold text-gray-900">
                        {att.guard_name}
                        <div className="text-[11px] font-mono font-normal text-gray-400">{att.guard_code}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{att.shift_name}</td>
                      <td className="px-4 py-3 text-gray-700">{att.check_in_time ? new Date(att.check_in_time).toLocaleTimeString() : 'Not Yet Confirmed'}</td>
                      <td className="px-4 py-3 text-gray-700">{att.check_out_time ? new Date(att.check_out_time).toLocaleTimeString() : '—'}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                          {att.status_label}
                        </span>
                      </td>
                      <td className="px-4 py-3 space-x-1">
                        {att.is_manual && <span className="px-1.5 py-0.5 bg-gray-200 text-gray-700 rounded text-[10px] font-medium">Manual</span>}
                        {att.is_offline && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[10px] font-medium">Offline</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => { setAttQueryForm({ record_id: att.attendance_id, reason: '' }); setActiveModal('att_query'); }}
                          className="text-xs text-slate-900 font-medium hover:underline"
                        >
                          Raise Query
                        </button>
                      </td>
                    </tr>
                  ))}
                  {todayAttendance.length === 0 && (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center text-gray-400 text-xs">
                        No check-ins recorded for this site yet today.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Approved Attendance Records */}
          <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900 uppercase">Approved Historical Attendance</h3>
              <p className="text-xs text-gray-500 mt-0.5">Approved and locked attendance records verified by supervisor and agency operations.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 uppercase font-semibold border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Guard Name</th>
                    <th className="px-4 py-3">Shift</th>
                    <th className="px-4 py-3">In / Out Time</th>
                    <th className="px-4 py-3 text-center">Worked Minutes</th>
                    <th className="px-4 py-3">Period State</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {approvedAttendance.map(app => (
                    <tr key={app.attendance_id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-semibold text-gray-900">{app.duty_date}</td>
                      <td className="px-4 py-3 font-bold text-gray-900">
                        {app.guard_name}
                        <div className="text-[11px] font-mono font-normal text-gray-400">{app.guard_code}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{app.shift_name}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {app.in_time ? new Date(app.in_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '—'} - {app.out_time ? new Date(app.out_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-gray-900">{app.worked_minutes}m</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${app.is_locked ? 'bg-slate-900 text-white border-slate-900' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                          {app.period_state}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => { setAttQueryForm({ record_id: app.attendance_id, reason: '' }); setActiveModal('att_query'); }}
                          className="text-xs text-slate-900 font-medium hover:underline"
                        >
                          Query
                        </button>
                      </td>
                    </tr>
                  ))}
                  {approvedAttendance.length === 0 && (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center text-gray-400 text-xs">
                        No approved attendance records found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------------ */}
      {/* MODAL: SAFE GUARD CARD (NO PHONE / COORDS)                                */}
      {/* ------------------------------------------------------------------------ */}
      {activeModal === 'safe_card' && modalData && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-gray-200 rounded-md max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-sm text-gray-900 uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Verified Guard Safe Card</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600">&times;</button>
            </div>
            <div className="text-center space-y-2">
              {modalData.photo_url ? (
                <img
                  src={modalData.photo_url}
                  alt={modalData.name}
                  className="w-16 h-16 rounded-md object-cover border border-slate-300 mx-auto"
                />
              ) : (
                <div className="w-16 h-16 rounded-md bg-slate-100 border border-slate-300 mx-auto flex items-center justify-center font-bold text-xl text-slate-700">
                  {modalData.name ? modalData.name.charAt(0) : 'G'}
                </div>
              )}
              <h4 className="font-bold text-base text-gray-900">{modalData.name}</h4>
              <span className="text-xs text-gray-500 font-mono">Employee Code: {modalData.employee_code}</span>
            </div>
            <div className="bg-gray-50 p-3 rounded-md text-xs space-y-1.5 text-gray-700">
              <div className="flex justify-between">
                <span className="text-gray-500">Designation:</span>
                <span className="font-semibold">{modalData.designation || 'Security Guard'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Security Post:</span>
                <span className="font-semibold">{modalData.post || 'General Security'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Badge Number:</span>
                <span className="font-mono">{modalData.badge_number || 'BDG-KA-VERIFIED'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Reported Status:</span>
                <span className="font-bold text-emerald-700">{modalData.status_word || modalData.attendance_status || 'On Duty'}</span>
              </div>
            </div>
            <p className="text-[11px] text-gray-400 text-center">
              Direct guard contact numbers and live coordinates are restricted by agency security protocol. Please use the agency control desk for operational communications.
            </p>
            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2 bg-slate-900 text-white rounded-md text-xs font-semibold hover:bg-slate-800 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------------ */}
      {/* MODAL: ATTENDANCE QUERY                                                   */}
      {/* ------------------------------------------------------------------------ */}
      {activeModal === 'att_query' && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAttendanceQuerySubmit} className="bg-white border border-gray-200 rounded-md max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-sm text-gray-900 uppercase">Raise Attendance Query</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600">&times;</button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Reason for Query / Discrepancy</label>
                <textarea
                  required
                  rows="3"
                  value={attQueryForm.reason}
                  onChange={(e) => setAttQueryForm({ ...attQueryForm, reason: e.target.value })}
                  placeholder="Describe the discrepancy observed regarding this attendance record..."
                  className="w-full bg-gray-50 border border-gray-300 rounded-md p-2"
                />
              </div>
            </div>
            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 border border-gray-300 rounded-md text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSubmitting}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-md text-xs font-semibold hover:bg-slate-800 transition"
              >
                {formSubmitting ? 'Submitting...' : 'Submit Query'}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
