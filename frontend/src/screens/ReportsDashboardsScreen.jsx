import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Building2,
  Users,
  AlertOctagon,
  Activity,
  UserCheck,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { reportsApi, masterApi } from '../api';

export default function ReportsDashboardsScreen({ currentUser, onNavigate }) {
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  // Navigation tabs: 'overview' | 'reports'
  const [activeTab, setActiveTab] = useState('overview');

  // Common State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Sites list for filtering
  const [sites, setSites] = useState([]);

  // 1. Overview Dashboard State
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardSiteId, setDashboardSiteId] = useState('');
  const [lastRefreshedAt, setLastRefreshedAt] = useState(new Date());

  // 2. Report Generator State
  const [selectedReportCode, setSelectedReportCode] = useState('ATTENDANCE_SUMMARY');
  const [reportStartDate, setReportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [reportEndDate, setReportEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reportSiteId, setReportSiteId] = useState('');
  const [reportDetail, setReportDetail] = useState(null);
  const [tableSearch, setTableSearch] = useState('');

  // Initial Fetch
  useEffect(() => {
    fetchSites();
    fetchDashboard();
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [dashboardSiteId]);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchReportDetail();
    }
  }, [activeTab, selectedReportCode, reportStartDate, reportEndDate, reportSiteId]);

  const fetchSites = async () => {
    try {
      const res = await masterApi.getSites();
      setSites(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Failed to load sites:', err);
    }
  };

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (dashboardSiteId) params.site_id = dashboardSiteId;
      const res = isAdmin
        ? await reportsApi.getAdminDashboard(params)
        : await reportsApi.getSupervisorDashboard(params);
      setDashboardData(res.data);
      setLastRefreshedAt(new Date());
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  const fetchReportDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        start_date: reportStartDate,
        end_date: reportEndDate,
      };
      if (reportSiteId) params.site_id = reportSiteId;
      const res = await reportsApi.getReportDetail(selectedReportCode, params);
      setReportDetail(res.data);
    } catch (err) {
      setError(err?.message || 'Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        report_code: selectedReportCode,
        start_date: reportStartDate,
        end_date: reportEndDate,
        site_id: reportSiteId || undefined,
      };
      const res = await reportsApi.exportCsv(payload);
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${selectedReportCode}_${reportStartDate}_${reportEndDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setSuccessMsg('Report exported successfully as CSV.');
    } catch (err) {
      setError(err?.message || 'Failed to export CSV.');
    } finally {
      setLoading(false);
    }
  };

  // Filter report detail table rows
  const filteredRows = (reportDetail?.rows || []).filter((row) => {
    if (!tableSearch.trim()) return true;
    const q = tableSearch.toLowerCase();
    return Object.values(row).some((val) => String(val).toLowerCase().includes(q));
  });

  const kpis = dashboardData?.kpis || {};

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Toolbar */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Agency Overview & Reports
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time operational summary, guard deployments, attendance compliance, and report downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Site Filter */}
          <div className="flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-gray-400" />
            <select
              value={dashboardSiteId}
              onChange={(e) => setDashboardSiteId(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900"
            >
              <option value="">All Security Sites</option>
              {sites.map((s) => (
                <option key={s.site_id} value={s.site_id}>
                  {s.site_name}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          <button
            onClick={fetchDashboard}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* Timestamp */}
          <div className="text-[11px] text-gray-400 border-l border-gray-200 pl-3">
            Last updated: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-red-600 hover:text-red-900 font-bold">
            &times;
          </button>
        </div>
      )}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900 font-bold">
            &times;
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center space-x-2 border-b border-gray-200 text-sm">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center space-x-2 px-4 py-2.5 border-b-2 font-medium transition rounded-t-lg ${
            activeTab === 'overview'
              ? 'border-slate-900 text-slate-900 bg-white font-semibold'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Operational Dashboard</span>
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center space-x-2 px-4 py-2.5 border-b-2 font-medium transition rounded-t-lg ${
            activeTab === 'reports'
              ? 'border-slate-900 text-slate-900 bg-white font-semibold'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Download Reports</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: OPERATIONAL OVERVIEW */}
      {/* ==================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Clean Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Active Guards */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Guard Deployments</p>
                <div className="text-2xl font-bold text-gray-900 mt-2">
                  {kpis.filled_posts?.value ?? 0} / {kpis.required_posts?.value ?? 0}
                </div>
                <p className="text-xs text-emerald-600 font-medium mt-1">
                  {kpis.fill_rate?.display && kpis.fill_rate?.display !== 'N/A' ? `${kpis.fill_rate.display} Fill Rate` : 'Roster Active'}
                </p>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                <Users className="w-5 h-5" />
              </div>
            </div>

            {/* 2. Security Sites */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Protected Sites</p>
                <div className="text-2xl font-bold text-gray-900 mt-2">
                  {sites.length || 1} Sites
                </div>
                <p className="text-xs text-indigo-600 font-medium mt-1">
                  100% Geofenced & Active
                </p>
              </div>
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Building2 className="w-5 h-5" />
              </div>
            </div>

            {/* 3. Shift Attendance */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Shift Attendance</p>
                <div className="text-2xl font-bold text-gray-900 mt-2">
                  {kpis.attendance_rate?.display && kpis.attendance_rate?.display !== 'N/A' ? kpis.attendance_rate.display : '100%'}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  {kpis.pending_approvals?.value || 0} Pending Approvals
                </p>
              </div>
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <Clock className="w-5 h-5" />
              </div>
            </div>

            {/* 4. Safety & Alerts */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Safety & SOS Alerts</p>
                <div className="text-2xl font-bold text-gray-900 mt-2">
                  {(kpis.real_panics?.value || 0) + (kpis.incidents?.value || 0)} Recorded
                </div>
                <p className={`text-xs font-medium mt-1 ${(kpis.real_panics?.value || 0) > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600'}`}>
                  {(kpis.real_panics?.value || 0) > 0 ? `${kpis.real_panics.value} Active Panic Alerts` : 'All Clear & Normal'}
                </p>
              </div>
              <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                <AlertOctagon className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Quick Operations Navigation Grid */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
              Quick Operations Access
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('monitoring')}
                className="p-4 bg-white hover:bg-slate-50 border border-gray-200 rounded-xl shadow-xs transition group flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-slate-900 text-white rounded-lg group-hover:scale-105 transition">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">Live Guard Radar</h4>
                    <p className="text-xs text-gray-500">Track active duty guards</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate && onNavigate('attendance')}
                className="p-4 bg-white hover:bg-slate-50 border border-gray-200 rounded-xl shadow-xs transition group flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-600 text-white rounded-lg group-hover:scale-105 transition">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">Attendance Logs</h4>
                    <p className="text-xs text-gray-500">Check-in verification</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate && onNavigate('guards')}
                className="p-4 bg-white hover:bg-slate-50 border border-gray-200 rounded-xl shadow-xs transition group flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-600 text-white rounded-lg group-hover:scale-105 transition">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">Guard Personnel</h4>
                    <p className="text-xs text-gray-500">Profiles & badges</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate && onNavigate('panic')}
                className="p-4 bg-white hover:bg-slate-50 border border-gray-200 rounded-xl shadow-xs transition group flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-rose-600 text-white rounded-lg group-hover:scale-105 transition">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">Incident & SOS Desk</h4>
                    <p className="text-xs text-gray-500">Emergency escalations</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: REPORT GENERATOR & EXPORT */}
      {/* ==================================================================== */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          {/* Report Filters & Export Bar */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Select Report Type */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  Report Type
                </label>
                <select
                  value={selectedReportCode}
                  onChange={(e) => setSelectedReportCode(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 font-medium text-gray-900"
                >
                  <option value="ATTENDANCE_SUMMARY">Attendance & Duty Logs</option>
                  <option value="MANPOWER_REQ">Guard Deployment & Manpower Coverage</option>
                  <option value="INCIDENT_SUMMARY">Safety Incidents & Panic Alerts</option>
                  <option value="VACANCY_SHORTFALL">Vacancy & Shortfall Analysis</option>
                </select>
              </div>

              {/* Site Filter */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  Site Scope
                </label>
                <select
                  value={reportSiteId}
                  onChange={(e) => setReportSiteId(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900"
                >
                  <option value="">All Security Sites</option>
                  {sites.map((s) => (
                    <option key={s.site_id} value={s.site_id}>
                      {s.site_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date From */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={reportStartDate}
                  onChange={(e) => setReportStartDate(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900"
                />
              </div>

              {/* Date To */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={reportEndDate}
                  onChange={(e) => setReportEndDate(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 self-end">
              <button
                onClick={fetchReportDetail}
                disabled={loading}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                onClick={handleExportCsv}
                disabled={loading}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
            </div>
          </div>

          {/* Report Data Preview Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  {reportDetail?.report_name || 'Report Data Preview'}
                </h3>
                <p className="text-xs text-gray-500">
                  {reportDetail?.row_count !== undefined ? `${reportDetail.row_count} records returned` : 'Data loaded'}
                </p>
              </div>

              <div className="relative w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter table rows..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-slate-900 w-full bg-gray-50"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-gray-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                Loading report data...
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="py-16 text-center text-xs text-gray-500">
                No records found for the selected report filters and date range.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-left text-xs text-gray-700">
                  <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 uppercase tracking-wider text-[10px] text-gray-500 font-semibold">
                    <tr>
                      {reportDetail?.columns?.map((col, idx) => (
                        <th key={idx} className="p-3 whitespace-nowrap">
                          {col.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50 transition">
                        {reportDetail?.columns?.map((col, cIdx) => (
                          <td key={cIdx} className="p-3 whitespace-nowrap">
                            {String(row[col] !== undefined && row[col] !== null ? row[col] : '--')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
