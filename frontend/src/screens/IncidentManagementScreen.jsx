import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  ArrowUpRight,
  Filter,
  Search,
  Plus,
  MessageSquare,
  Lock,
  Eye,
  Download,
  Calendar,
  UserCheck,
  AlertCircle,
  HelpCircle,
  Send,
  Layers,
  Share2,
  RefreshCw
} from 'lucide-react';
import { incidentApi, masterDataApi } from '../api';

export default function IncidentManagementScreen({ currentUser }) {
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';
  const isSupervisor = currentUser?.role === 'SUPERVISOR';
  const isGuard = currentUser?.role === 'GUARD';

  const [activeTab, setActiveTab] = useState('incidents'); // incidents, requests, aging, taxonomies
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Data states
  const [incidents, setIncidents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [requestTypes, setRequestTypes] = useState([]);
  const [outcomes, setOutcomes] = useState([]);
  const [sites, setSites] = useState([]);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSite, setFilterSite] = useState('');
  const [filterOverdue, setFilterOverdue] = useState(false);

  // Active Detail Modal
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [incidentDetailLoading, setIncidentDetailLoading] = useState(false);

  // Sub-action Modals
  const [showAddendumModal, setShowAddendumModal] = useState(false);
  const [addendumContent, setAddendumContent] = useState('');

  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolveOutcomeId, setResolveOutcomeId] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [resolveActionTaken, setResolveActionTaken] = useState('');

  const [showEscalateModal, setShowEscalateModal] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');

  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [showClassifyModal, setShowClassifyModal] = useState(false);
  const [classifyCategory, setClassifyCategory] = useState('');
  const [classifySeverity, setClassifySeverity] = useState('');

  const [showShareModal, setShowShareModal] = useState(false);
  const [shareTitle, setShareTitle] = useState('');
  const [shareSummary, setShareSummary] = useState('');
  const [shareActions, setShareActions] = useState('');

  const [showNewIncidentModal, setShowNewIncidentModal] = useState(false);
  const [newIncidentData, setNewIncidentData] = useState({
    category_id: '',
    description: '',
    suggested_severity: 'MEDIUM',
    site_id: '',
    occurred_at: new Date().toISOString().slice(0, 16),
  });

  const [showRequestReplyModal, setShowRequestReplyModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [requestReplyNote, setRequestReplyNote] = useState('');

  // Load initial data
  useEffect(() => {
    loadTaxonomies();
    loadSites();
    fetchInbox();
  }, [activeTab, filterSeverity, filterStatus, filterSite, filterOverdue]);

  const loadTaxonomies = async () => {
    try {
      const [catsRes, typesRes, outRes] = await Promise.all([
        incidentApi.getCategories(),
        incidentApi.getRequestTypes(),
        incidentApi.getOutcomes(),
      ]);
      setCategories(catsRes.data || []);
      setRequestTypes(typesRes.data || []);
      setOutcomes(outRes.data || []);
    } catch (err) {
      console.error('Failed to load taxonomies:', err);
    }
  };

  const loadSites = async () => {
    try {
      const res = await masterDataApi.getSites();
      setSites(res.data || []);
    } catch (err) {
      console.error('Failed to load sites:', err);
    }
  };

  const fetchInbox = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        record_type: activeTab === 'incidents' ? 'INCIDENT' : 'REQUEST',
        severity: filterSeverity || undefined,
        status: filterStatus || undefined,
        site_id: filterSite || undefined,
        search: searchQuery || undefined,
        overdue: filterOverdue ? 'true' : undefined,
      };

      const res = await incidentApi.getUnifiedInbox(params);
      setIncidents(res.data.incidents || []);
      setRequests(res.data.requests || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch inbox data.');
    } finally {
      setLoading(false);
    }
  };

  const openIncidentDetail = async (incidentId) => {
    setIncidentDetailLoading(true);
    try {
      const res = await incidentApi.getIncidentDetail(incidentId);
      setSelectedIncident(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load incident detail.');
    } finally {
      setIncidentDetailLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // Incident Lifecycle Actions
  // --------------------------------------------------------------------------
  const handleAcknowledge = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.acknowledgeIncident(selectedIncident.incident_id);
      setSuccessMsg('Incident acknowledged successfully.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to acknowledge incident.');
    }
  };

  const handleResolve = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.resolveIncident(selectedIncident.incident_id, {
        outcome_id: resolveOutcomeId,
        resolution_note: resolveNote,
        action_taken: resolveActionTaken,
      });
      setShowResolveModal(false);
      setSuccessMsg('Incident marked as Resolved.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to resolve incident.');
    }
  };

  const handleClose = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.closeIncident(selectedIncident.incident_id);
      setSuccessMsg('Incident closed successfully.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to close incident.');
    }
  };

  const handleEscalate = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.escalateIncident(selectedIncident.incident_id, { reason: escalateReason });
      setShowEscalateModal(false);
      setSuccessMsg('Incident escalated.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to escalate incident.');
    }
  };

  const handleReopen = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.reopenIncident(selectedIncident.incident_id, { reason: reopenReason });
      setShowReopenModal(false);
      setSuccessMsg('Incident reopened.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to reopen incident.');
    }
  };

  const handleReject = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.rejectIncident(selectedIncident.incident_id, { reason: rejectReason });
      setShowRejectModal(false);
      setSuccessMsg('Incident rejected as invalid.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to reject incident.');
    }
  };

  const handleClassify = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.classifyIncident(selectedIncident.incident_id, {
        category_id: classifyCategory || undefined,
        severity: classifySeverity || undefined,
      });
      setShowClassifyModal(false);
      setSuccessMsg('Classification updated.');
      openIncidentDetail(selectedIncident.incident_id);
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update classification.');
    }
  };

  const handleAddAddendum = async () => {
    if (!selectedIncident || !addendumContent.trim()) return;
    try {
      await incidentApi.addAddendum(selectedIncident.incident_id, {
        content: addendumContent,
        client_generated_id: crypto.randomUUID(),
      });
      setShowAddendumModal(false);
      setAddendumContent('');
      setSuccessMsg('Addendum added to case file.');
      openIncidentDetail(selectedIncident.incident_id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to append addendum.');
    }
  };

  const handleShareWithClient = async () => {
    if (!selectedIncident) return;
    try {
      await incidentApi.shareWithClient(selectedIncident.incident_id, {
        title: shareTitle,
        summary: shareSummary,
        actions_taken: shareActions,
        status: 'RESOLVED',
      });
      setShowShareModal(false);
      setSuccessMsg('Approved summary published to Client Portal.');
      openIncidentDetail(selectedIncident.incident_id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to publish client summary.');
    }
  };

  const handleCreateNewIncident = async (e) => {
    e.preventDefault();
    try {
      await incidentApi.createIncident({
        ...newIncidentData,
        client_generated_id: crypto.randomUUID(),
        device_time: new Date().toISOString(),
      });
      setShowNewIncidentModal(false);
      setSuccessMsg('Incident reported successfully.');
      fetchInbox();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit incident.');
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await incidentApi.exportCSV();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `incidents_export_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError('Failed to export CSV metadata.');
    }
  };

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">CRITICAL</span>;
      case 'HIGH':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">HIGH</span>;
      case 'MEDIUM':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">MEDIUM</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">LOW</span>;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'REPORTED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">Reported</span>;
      case 'ACKNOWLEDGED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">Acknowledged</span>;
      case 'IN_PROGRESS':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-800">In Progress</span>;
      case 'ESCALATED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">Escalated</span>;
      case 'RESOLVED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">Resolved</span>;
      case 'CLOSED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">Closed</span>;
      case 'REOPENED':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">Reopened</span>;
      case 'REJECTED_AS_INVALID':
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">Invalid</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <ShieldAlert className="w-7 h-7 text-red-600" />
            Module 8: Incident & Request Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Forensic incident reporting, immutable timeline audit, and guard operational requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-300 rounded-lg transition"
          >
            <Download className="w-4 h-4 text-gray-500" />
            Export CSV
          </button>
          <button
            onClick={() => setShowNewIncidentModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Report Incident
          </button>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700 font-bold ml-4">✕</button>
        </div>
      )}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-700 font-bold ml-4">✕</button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex border-b border-gray-200 bg-white px-4 rounded-t-xl">
        <button
          onClick={() => setActiveTab('incidents')}
          className={`py-3.5 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'incidents'
              ? 'border-red-600 text-red-600 font-semibold'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Incidents ({incidents.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`py-3.5 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition ${
            activeTab === 'requests'
              ? 'border-red-600 text-red-600 font-semibold'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <Layers className="w-4 h-4" />
          Guard Requests ({requests.length})
        </button>
        {isAdmin && (
          <button
            onClick={() => setActiveTab('taxonomies')}
            className={`py-3.5 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition ${
              activeTab === 'taxonomies'
                ? 'border-red-600 text-red-600 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Filter className="w-4 h-4" />
            Categories & Configuration
          </button>
        )}
      </div>

      {/* Filter Toolbar (For Incidents, Requests, Tickets) */}
      {activeTab !== 'aging' && activeTab !== 'taxonomies' && (
        <div className="bg-white p-4 rounded-b-xl border border-t-0 border-gray-200 shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search case #, description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>

          {activeTab === 'incidents' && (
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
            >
              <option value="">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          )}

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="REPORTED">Reported</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="ESCALATED">Escalated</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            value={filterSite}
            onChange={(e) => setFilterSite(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
          >
            <option value="">All Sites</option>
            {sites.map((s) => (
              <option key={s.site_id} value={s.site_id}>
                {s.site_name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-sm text-gray-600 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={filterOverdue}
              onChange={(e) => setFilterOverdue(e.target.checked)}
              className="rounded text-red-600 focus:ring-red-500 h-4 w-4"
            />
            <span>Overdue SLA Only</span>
          </label>

          <button
            onClick={fetchInbox}
            className="p-2 text-gray-500 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-300 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {loading ? (
        <div className="bg-white p-12 text-center rounded-xl border border-gray-200">
          <RefreshCw className="w-8 h-8 text-red-600 animate-spin mx-auto mb-2" />
          <p className="text-gray-500 text-sm">Loading operational records...</p>
        </div>
      ) : (
        <>
          {/* TAB 1: Incidents Table */}
          {activeTab === 'incidents' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700 uppercase">
                    <tr>
                      <th className="py-3 px-4">Case #</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Site</th>
                      <th className="py-3 px-4">Reporter</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4">Occurred At</th>
                      <th className="py-3 px-4">Status / Verification</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {incidents.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="text-center py-8 text-gray-400">
                          No incidents found matching current filters.
                        </td>
                      </tr>
                    ) : (
                      incidents.map((inc) => (
                        <tr key={inc.incident_id} className="hover:bg-gray-50 transition">
                          <td className="py-3 px-4 font-mono font-medium text-gray-900 flex items-center gap-1.5">
                            {inc.case_number}
                            {inc.is_sensitive && (
                              <span title="Sensitive Category - Admin Restricted">
                                <Lock className="w-3.5 h-3.5 text-red-500" />
                              </span>
                            )}
                            {inc.is_overdue && (
                              <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" title="SLA Overdue" />
                            )}
                          </td>
                          <td className="py-3 px-4 font-medium text-gray-800">{inc.category_name}</td>
                          <td className="py-3 px-4">{inc.site_name}</td>
                          <td className="py-3 px-4">{inc.guard_name}</td>
                          <td className="py-3 px-4">{getSeverityBadge(inc.current_severity)}</td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs text-gray-500">
                            {new Date(inc.occurred_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-1">
                              {getStatusBadge(inc.status)}
                              {inc.verification_state === 'REPORTED_NOT_VERIFIED' ? (
                                <span className="text-[11px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  Not yet verified
                                </span>
                              ) : (
                                <span className="text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Supervisor Reviewed
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => openIncidentDetail(inc.incident_id)}
                              className="px-3 py-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded border border-red-200 transition"
                            >
                              Investigate
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: Guard Requests Table */}
          {activeTab === 'requests' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700 uppercase">
                    <tr>
                      <th className="py-3 px-4">Request #</th>
                      <th className="py-3 px-4">Request Type</th>
                      <th className="py-3 px-4">Guard</th>
                      <th className="py-3 px-4">Site</th>
                      <th className="py-3 px-4">Cost Item</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Due Target</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {requests.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="text-center py-8 text-gray-400">
                          No guard operational requests found.
                        </td>
                      </tr>
                    ) : (
                      requests.map((req) => (
                        <tr key={req.request_id} className="hover:bg-gray-50 transition">
                          <td className="py-3 px-4 font-mono font-medium text-gray-900">{req.request_number}</td>
                          <td className="py-3 px-4 font-medium text-gray-800">{req.request_type_name}</td>
                          <td className="py-3 px-4">{req.guard_name}</td>
                          <td className="py-3 px-4">{req.site_name}</td>
                          <td className="py-3 px-4">
                            {req.cost_related ? (
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-800">
                                Cost Item (Admin Only)
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">Standard</span>
                            )}
                          </td>
                          <td className="py-3 px-4">{getStatusBadge(req.status)}</td>
                          <td className="py-3 px-4 text-xs text-gray-500">
                            {req.response_due_at ? new Date(req.response_due_at).toLocaleTimeString() : 'N/A'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setSelectedRequest(req);
                                setShowRequestReplyModal(true);
                              }}
                              className="px-3 py-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200 transition"
                            >
                              Manage Request
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: Categories & Taxonomies Configuration (Admin Only) */}
          {activeTab === 'taxonomies' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Filter className="w-5 h-5 text-gray-500" />
                  Configured Incident Categories
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-600">
                    <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Code</th>
                        <th className="py-2.5 px-3">Default Severity</th>
                        <th className="py-2.5 px-3">Sensitive</th>
                        <th className="py-2.5 px-3">Client Sharing Policy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {categories.map((c) => (
                        <tr key={c.category_id} className="hover:bg-gray-50">
                          <td className="py-2.5 px-3 font-medium text-gray-900">{c.name}</td>
                          <td className="py-2.5 px-3 font-mono text-xs">{c.code}</td>
                          <td className="py-2.5 px-3">{getSeverityBadge(c.default_severity)}</td>
                          <td className="py-2.5 px-3">
                            {c.sensitive ? (
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-800">
                                SENSITIVE (Admin Gated)
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">Standard</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium text-gray-700">{c.sharing_policy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* INCIDENT DETAIL & INVESTIGATION MODAL                                   */}
      {/* ---------------------------------------------------------------------- */}
      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-center items-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-200">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 p-5 flex items-center justify-between z-10">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 text-red-600" />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-gray-900 font-mono">{selectedIncident.case_number}</h2>
                    {getSeverityBadge(selectedIncident.current_severity)}
                    {getStatusBadge(selectedIncident.status)}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Category: <span className="font-semibold">{selectedIncident.category_name}</span> | Site: <span className="font-semibold">{selectedIncident.site_name}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedIncident(null)}
                className="text-gray-400 hover:text-gray-600 p-2 rounded-lg text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Report Description Card */}
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
                  <span className="font-semibold text-slate-700">
                    Reported by: <span className="text-slate-900 font-bold">{selectedIncident.guard_name || 'Guard'}</span> ({selectedIncident.guard_code || 'ID'})
                  </span>
                  <span>Occurred: <strong>{new Date(selectedIncident.occurred_at).toLocaleString()}</strong></span>
                </div>

                <div className="text-sm text-gray-900 font-medium whitespace-pre-wrap leading-relaxed">
                  {selectedIncident.description}
                </div>

                <div className="pt-2 text-xs text-slate-500 flex flex-wrap gap-4">
                  <span>Site: <strong>{selectedIncident.site_name}</strong></span>
                  <span>Category: <strong>{selectedIncident.category_name || 'Security Occurrence'}</strong></span>
                  <span>Reported at: <strong>{new Date(selectedIncident.submitted_at || selectedIncident.created_at).toLocaleString()}</strong></span>
                </div>
              </div>

              {/* Photo Evidence (if any) */}
              {selectedIncident.attachments && selectedIncident.attachments.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Attached Evidence ({selectedIncident.attachments.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selectedIncident.attachments.map((att) => (
                      <div key={att.attachment_id} className="p-2 bg-gray-50 border border-gray-200 rounded-lg text-xs space-y-1">
                        <span className="font-semibold text-gray-800 truncate block">{att.original_file_name || 'Evidence Photo'}</span>
                        {att.file_url && (
                          <img src={att.file_url} alt="Evidence" className="w-full h-32 object-cover rounded border border-gray-200" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resolution Card (when resolved or closed) */}
              {(selectedIncident.status === 'RESOLVED' || selectedIncident.status === 'CLOSED') && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      Resolution Documented
                    </span>
                    {selectedIncident.resolved_at && (
                      <span className="text-emerald-700">{new Date(selectedIncident.resolved_at).toLocaleString()}</span>
                    )}
                  </div>
                  <p className="text-emerald-950 font-medium">
                    {selectedIncident.resolution_note || selectedIncident.resolution_action_taken || 'Verified and resolved on site.'}
                  </p>
                </div>
              )}

              {/* Simplified Action Buttons */}
              <div className="pt-4 border-t border-gray-200 flex flex-wrap gap-2 justify-end">
                {selectedIncident.status !== 'RESOLVED' && selectedIncident.status !== 'CLOSED' && selectedIncident.status !== 'REJECTED_AS_INVALID' && (
                  <>
                    <button
                      onClick={() => setShowRejectModal(true)}
                      className="px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition"
                    >
                      Reject as Invalid
                    </button>
                    <button
                      onClick={() => setShowResolveModal(true)}
                      className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                    >
                      Resolve Incident
                    </button>
                  </>
                )}

                {selectedIncident.status === 'RESOLVED' && (
                  <button
                    onClick={handleClose}
                    className="px-4 py-2 text-xs font-bold text-white bg-gray-800 hover:bg-gray-900 rounded-lg shadow-sm transition"
                  >
                    Close Incident
                  </button>
                )}

                {selectedIncident.status === 'CLOSED' && isAdmin && (
                  <button
                    onClick={() => setShowReopenModal(true)}
                    className="px-3 py-2 text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition"
                  >
                    Reopen Case
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* RESOLVE INCIDENT MODAL                                                 */}
      {/* ---------------------------------------------------------------------- */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4 shadow-xl border border-gray-200">
            <h3 className="text-base font-bold text-gray-900">Resolve Incident</h3>
            <p className="text-xs text-gray-500">
              Document the action taken or findings to conclude this incident report.
            </p>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Action Taken / Resolution Note *</label>
              <textarea
                rows="3"
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                placeholder="Describe actions taken (e.g. inspected gate, secured area)..."
                className="w-full p-2.5 text-sm border border-gray-300 rounded-lg focus:ring-1 focus:ring-emerald-600 focus:outline-none"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowResolveModal(false)}
                className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleResolve}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition shadow-sm"
              >
                Confirm Resolution
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* REJECT MODAL                                                           */}
      {/* ---------------------------------------------------------------------- */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4 shadow-xl border border-gray-200">
            <h3 className="text-base font-bold text-gray-900">Reject Incident as Invalid</h3>
            <p className="text-xs text-gray-500">
              Mark this report as invalid (e.g. false alarm, accidental submission, or drill).
            </p>
            <textarea
              rows="3"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter explanation for invalidating this report..."
              className="w-full text-sm p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-600"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowRejectModal(false)} className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
                Cancel
              </button>
              <button onClick={handleReject} className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition shadow-sm">
                Reject Case
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* REOPEN MODAL (ADMIN ONLY)                                              */}
      {/* ---------------------------------------------------------------------- */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4 shadow-xl border border-gray-200">
            <h3 className="text-base font-bold text-gray-900">Reopen Closed Incident</h3>
            <p className="text-xs text-gray-500">
              Only Admin can reopen a closed incident. State the reason for reopening.
            </p>
            <textarea
              rows="3"
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="State the reason for reopening (e.g. new evidence)..."
              className="w-full text-sm p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-600"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowReopenModal(false)} className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
                Cancel
              </button>
              <button onClick={handleReopen} className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition shadow-sm">
                Confirm Reopen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* REPORT NEW INCIDENT MODAL                                              */}
      {/* ---------------------------------------------------------------------- */}
      {showNewIncidentModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center p-4">
          <form onSubmit={handleCreateNewIncident} className="bg-white rounded-xl p-6 max-w-lg w-full space-y-4">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              Report Security Occurrence
            </h3>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Site *</label>
              <select
                value={newIncidentData.site_id}
                onChange={(e) => setNewIncidentData({ ...newIncidentData, site_id: e.target.value })}
                className="w-full p-2 text-sm border border-gray-300 rounded-lg"
                required
              >
                <option value="">Select Site...</option>
                {sites.map((s) => (
                  <option key={s.site_id} value={s.site_id}>
                    {s.site_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Incident Category *</label>
              <select
                value={newIncidentData.category_id}
                onChange={(e) => setNewIncidentData({ ...newIncidentData, category_id: e.target.value })}
                className="w-full p-2 text-sm border border-gray-300 rounded-lg"
                required
              >
                <option value="">Select Category...</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Occurred Time *</label>
              <input
                type="datetime-local"
                value={newIncidentData.occurred_at}
                onChange={(e) => setNewIncidentData({ ...newIncidentData, occurred_at: e.target.value })}
                className="w-full p-2 text-sm border border-gray-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Suggested Severity *</label>
              <select
                value={newIncidentData.suggested_severity}
                onChange={(e) => setNewIncidentData({ ...newIncidentData, suggested_severity: e.target.value })}
                className="w-full p-2 text-sm border border-gray-300 rounded-lg"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">Short Description (Account) *</label>
              <textarea
                rows="3"
                value={newIncidentData.description}
                onChange={(e) => setNewIncidentData({ ...newIncidentData, description: e.target.value })}
                placeholder="What occurred? Provide objective facts..."
                className="w-full p-2.5 text-sm border border-gray-300 rounded-lg"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewIncidentModal(false)}
                className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Submit Incident Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* GUARD REQUEST ACTION MODAL                                             */}
      {/* ---------------------------------------------------------------------- */}
      {showRequestReplyModal && selectedRequest && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              Manage Request: {selectedRequest.request_number}
            </h3>
            <div className="text-xs bg-gray-50 p-3 rounded-lg text-gray-700 space-y-1">
              <p>Type: <strong>{selectedRequest.request_type_name}</strong></p>
              <p>Guard: <strong>{selectedRequest.guard_name}</strong></p>
              <p>Description: <em>"{selectedRequest.description}"</em></p>
            </div>
            <textarea
              rows="3"
              value={requestReplyNote}
              onChange={(e) => setRequestReplyNote(e.target.value)}
              placeholder="Action note or reply message..."
              className="w-full text-sm p-3 border border-gray-300 rounded-lg"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => setShowRequestReplyModal(false)}
                className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await incidentApi.actionGuardRequest(selectedRequest.request_id, {
                    action: 'REJECT',
                    note: requestReplyNote || 'Rejected by supervisor.',
                  });
                  setShowRequestReplyModal(false);
                  fetchInbox();
                }}
                className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
              >
                Reject Request
              </button>
              <button
                onClick={async () => {
                  await incidentApi.actionGuardRequest(selectedRequest.request_id, {
                    action: 'APPROVE',
                    note: requestReplyNote,
                  });
                  setShowRequestReplyModal(false);
                  fetchInbox();
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
              >
                Approve Request
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
