import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Users,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Shield,
  Activity,
  Clock,
  Battery,
  Wifi,
  User,
  X,
  Search,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Smartphone
} from 'lucide-react';
import { monitoringApi, masterApi } from '../api';

export default function LiveMonitoringScreen({ currentUser }) {
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  // Data states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(new Date());

  const [guards, setGuards] = useState([]);
  const [sites, setSites] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSiteFilter, setSelectedSiteFilter] = useState('');

  // Selected guard for detail panel
  const [selectedGuard, setSelectedGuard] = useState(null);
  const [guardDetail, setGuardDetail] = useState(null);
  const [guardDetailLoading, setGuardDetailLoading] = useState(false);

  // Map viewport state
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  // Initial load
  useEffect(() => {
    fetchSites();
    loadGuardsData();
  }, [selectedSiteFilter]);

  // Auto-refresh interval (every 30 seconds)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadGuardsData(false);
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedSiteFilter]);

  const fetchSites = async () => {
    try {
      const res = await masterApi.getSites();
      setSites(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Failed to load sites:', err);
    }
  };

  const loadGuardsData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setRefreshing(true);
    try {
      const params = {};
      if (selectedSiteFilter) params.site_id = selectedSiteFilter;
      const res = await monitoringApi.getStatusBoard(params);
      setGuards(res.data?.results || []);
      setLastRefreshedAt(new Date());
    } catch (err) {
      console.error('Error fetching live guard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSelectGuard = async (guard) => {
    setSelectedGuard(guard);
    setGuardDetailLoading(true);
    try {
      const res = await monitoringApi.getGuardDetail(guard.employee_id);
      setGuardDetail(res.data);
    } catch (err) {
      console.error('Failed to load guard detail:', err);
      // Fallback to basic guard data already available
      setGuardDetail({ status: guard });
    } finally {
      setGuardDetailLoading(false);
    }
  };

  const closeGuardPanel = () => {
    setSelectedGuard(null);
    setGuardDetail(null);
  };

  // Safe coordinate & number formatter (handles string, number, null)
  const formatCoord = (coord) => {
    if (coord === null || coord === undefined || coord === '') return null;
    const num = Number(coord);
    return Number.isNaN(num) ? String(coord) : num.toFixed(6);
  };

  const activeGuardData = guardDetail?.status || selectedGuard;

  // Zoom handlers
  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.6));
  const handleResetView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  // Filter guards by search query and active on-duty status
  const filteredGuards = guards.filter((g) => {
    if (g.primary_status === 'off_duty') return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      g.employee_name?.toLowerCase().includes(q) ||
      g.employee_code?.toLowerCase().includes(q) ||
      g.site_name?.toLowerCase().includes(q)
    );
  });

  const formatAge = (dateStr) => {
    if (!dateStr) return 'No signal';
    const ageSeconds = Math.max(0, Math.floor((new Date() - new Date(dateStr)) / 1000));
    if (ageSeconds < 60) return `${ageSeconds}s ago`;
    if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m ago`;
    return `${Math.floor(ageSeconds / 3600)}h ago`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'on_duty_at_site':
      case 'ON_DUTY':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            On Duty (At Site)
          </span>
        );
      case 'on_duty_outside_site':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            Outside Geofence
          </span>
        );
      case 'stale':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800">
            <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
            Signal Stale
          </span>
        );
      case 'no_contact':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
            <span className="w-2 h-2 rounded-full bg-rose-600"></span>
            No Contact
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            {status || 'Active'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Header Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" />
            Live Guard Monitoring
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Real-time interactive geographical radar map showing guards on active duty.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search Guard */}
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search guard or site..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 w-48 bg-gray-50"
            />
          </div>

          {/* Site Filter */}
          <div className="flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-gray-400" />
            <select
              value={selectedSiteFilter}
              onChange={(e) => setSelectedSiteFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
            onClick={() => loadGuardsData(true)}
            disabled={refreshing}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* Auto Refresh Indicator */}
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span>Live Sync (30s)</span>
          </div>
        </div>
      </div>

      {/* 2. Interactive Live Map Viewport */}
      <div className="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-xl h-[620px] flex items-center justify-center select-none">
        {/* Subtle Map Grid & Radar Circles */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <radialGradient id="liveMapSweep" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.08" />
              <stop offset="60%" stopColor="#0f172a" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0.01" />
            </radialGradient>
            <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mapGrid)" />
          <rect width="100%" height="100%" fill="url(#liveMapSweep)" />
          <circle cx="50%" cy="50%" r="100" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" fill="none" />
          <circle cx="50%" cy="50%" r="200" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" fill="none" />
          <circle cx="50%" cy="50%" r="300" stroke="#1e293b" strokeWidth="1" fill="none" />
          <line x1="50%" y1="0" x2="50%" y2="100%" stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />
          <line x1="0" y1="50%" x2="100%" y2="50%" stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />
        </svg>

        {/* Map Zoom Controls (Top-Right) */}
        <div className="absolute top-4 right-4 z-20 flex flex-col gap-1.5 bg-slate-900/90 backdrop-blur-md border border-slate-700 p-1.5 rounded-xl shadow-lg">
          <button
            onClick={handleZoomIn}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <div className="h-px bg-slate-700 my-0.5"></div>
          <button
            onClick={handleResetView}
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Status Legend (Top-Left) */}
        <div className="absolute top-4 left-4 z-20 bg-slate-900/90 backdrop-blur-md border border-slate-700 px-3.5 py-2.5 rounded-xl text-[11px] text-slate-300 flex items-center gap-4 shadow-lg">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500"></span> On Duty
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500"></span> Outside Geofence
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500"></span> Alert / Issue
          </span>
          <span className="text-slate-500 pl-2 border-l border-slate-700">
            {filteredGuards.length} Guards Monitored
          </span>
        </div>

        {/* Plotted Guard Pins Layer with Zoom Transformation */}
        <div
          style={{
            transform: `scale(${zoomLevel}) translate(${panOffset.x}px, ${panOffset.y}px)`,
            transition: 'transform 0.25s ease-out'
          }}
          className="relative w-full h-full flex items-center justify-center"
        >
          {/* Site Center / Headquarters Marker */}
          <div className="absolute z-0 flex flex-col items-center pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-indigo-950/80 border-2 border-indigo-500/80 flex items-center justify-center text-indigo-300 shadow-lg shadow-indigo-500/20">
              <Shield className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold text-indigo-300 mt-1 uppercase tracking-wider bg-slate-900/80 px-2 py-0.5 rounded-md border border-indigo-900">
              Site Base
            </span>
          </div>

          {/* Guard Pins on Map */}
          {filteredGuards.map((g, idx) => {
            // Radial placement geometry around center node
            const angle = (idx * (360 / Math.max(filteredGuards.length, 1)) * Math.PI) / 180;
            const dist = g.primary_status === 'on_duty_at_site' ? 80 + (idx % 3) * 35 : 180 + (idx % 2) * 50;
            const x = Math.cos(angle) * dist;
            const y = Math.sin(angle) * dist;

            const isSelected = selectedGuard?.employee_id === g.employee_id;

            return (
              <div
                key={g.status_id || g.employee_id || idx}
                onClick={() => handleSelectGuard(g)}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                className="absolute group cursor-pointer transition-all duration-300 hover:scale-125 z-10"
              >
                {/* Visual Guard Pin Marker */}
                <div className="relative flex items-center justify-center">
                  {/* Active Alert Pulsing Halo */}
                  {g.has_active_alert && (
                    <div className="absolute -inset-3 rounded-full border-2 border-rose-500 animate-ping opacity-75"></div>
                  )}

                  {/* Marker Circle */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xl text-white font-bold text-xs border-2 transition ${
                      isSelected
                        ? 'ring-4 ring-indigo-400 scale-110'
                        : ''
                    } ${
                      g.primary_status === 'on_duty_at_site'
                        ? 'bg-emerald-600 border-white shadow-emerald-600/40'
                        : g.primary_status === 'on_duty_outside_site'
                        ? 'bg-amber-600 border-white shadow-amber-600/40'
                        : g.has_active_alert
                        ? 'bg-rose-600 border-white shadow-rose-600/50'
                        : 'bg-slate-700 border-slate-300'
                    }`}
                  >
                    {g.employee_name ? g.employee_name.slice(0, 2).toUpperCase() : 'GD'}
                  </div>

                  {/* Small Status Dot Indicator */}
                  <span
                    className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-slate-950 ${
                      g.primary_status === 'on_duty_at_site'
                        ? 'bg-emerald-400'
                        : g.primary_status === 'on_duty_outside_site'
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                    }`}
                  ></span>
                </div>

                {/* Hover Tooltip */}
                <div className="hidden group-hover:block absolute bottom-10 left-1/2 -translate-x-1/2 w-48 bg-slate-900/95 text-white rounded-xl p-2.5 shadow-2xl border border-slate-700 text-xs pointer-events-none z-50 backdrop-blur-md">
                  <div className="font-bold text-white text-sm">{g.employee_name}</div>
                  <div className="text-slate-400 font-mono text-[10px]">{g.employee_code}</div>
                  <div className="text-slate-300 mt-1 flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-slate-400" />
                    <span className="truncate">{g.site_name}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] border-t border-slate-800 pt-1.5">
                    <span className="text-emerald-400 font-semibold">{g.display_status || 'On Duty'}</span>
                    <span className="text-slate-400">{formatAge(g.last_captured_at)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty State when no guards match */}
        {filteredGuards.length === 0 && !loading && (
          <div className="absolute z-10 text-center p-6 bg-slate-900/80 rounded-xl border border-slate-800 text-slate-400 text-xs">
            No active guard deployments plotted for the selected filters.
          </div>
        )}
      </div>

      {/* 3. Guard Details Information Panel (Slide-Over Card) */}
      {selectedGuard && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl border-l border-gray-200 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
          <div>
            {/* Panel Header */}
            <div className="p-5 border-b border-gray-200 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-base text-white">Guard Information</h2>
              </div>
              <button
                onClick={closeGuardPanel}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Guard Profile Summary */}
            <div className="p-6 space-y-6">
              {guardDetailLoading ? (
                <div className="py-12 text-center text-xs text-gray-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                  Loading guard details...
                </div>
              ) : (
                <>
                  {/* Photo & Identity Card */}
                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {/* Profile Photo or Avatar */}
                    {activeGuardData?.profile_photo_url ? (
                      <img
                        src={activeGuardData.profile_photo_url}
                        alt={activeGuardData.employee_name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-indigo-500 shadow-md"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-indigo-600 text-white font-bold text-xl flex items-center justify-center border-2 border-indigo-400 shadow-md">
                        {activeGuardData?.employee_name?.slice(0, 2).toUpperCase() || 'GD'}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-gray-900 truncate">
                        {activeGuardData?.employee_name || 'Guard Member'}
                      </h3>
                      <div className="text-xs text-gray-500 font-mono mt-0.5">
                        ID: {activeGuardData?.employee_code || activeGuardData?.employee_id?.slice(0, 8)}
                      </div>
                      <div className="mt-2">
                        {getStatusBadge(activeGuardData?.primary_status)}
                      </div>
                    </div>
                  </div>

                  {/* Information Details Grid */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Deployment & Location Details
                    </h4>

                    <div className="grid grid-cols-1 gap-3 text-xs">
                      {/* Assigned Site */}
                      <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                        <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                          <Building2 className="w-4 h-4 text-indigo-600" />
                          <span>Assigned Site</span>
                        </div>
                        <div className="font-bold text-gray-900 text-sm">
                          {activeGuardData?.site_name || 'Assigned Client Facility'}
                        </div>
                      </div>

                      {/* Current Shift */}
                      <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                        <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                          <Clock className="w-4 h-4 text-indigo-600" />
                          <span>Current Shift</span>
                        </div>
                        <div className="font-bold text-gray-900 text-sm">
                          {activeGuardData?.shift_name || 'Scheduled Duty Shift'}
                        </div>
                      </div>

                      {/* Current Attendance Status */}
                      <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                        <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Current Attendance Status</span>
                        </div>
                        <div className="font-semibold text-gray-900">
                          {activeGuardData?.display_status || activeGuardData?.primary_status || 'Checked In & Active'}
                        </div>
                      </div>

                      {/* Last Updated Location Time */}
                      <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                        <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                          <Activity className="w-4 h-4 text-indigo-600" />
                          <span>Last Updated Location Time</span>
                        </div>
                        <div className="font-semibold text-gray-900">
                          {activeGuardData?.last_captured_at
                            ? new Date(activeGuardData.last_captured_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit'
                              }) + ` (${formatAge(activeGuardData.last_captured_at)})`
                            : 'Live Signal Connected'}
                        </div>
                      </div>

                      {/* Device Battery & Connectivity (if available) */}
                      {(activeGuardData?.battery_percent != null || activeGuardData?.network_type) && (
                        <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                          <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                            <Smartphone className="w-4 h-4 text-indigo-600" />
                            <span>Device Telemetry</span>
                          </div>
                          <div className="flex items-center gap-4 text-gray-800 font-medium">
                            {activeGuardData?.battery_percent != null && (
                              <div className="flex items-center gap-1.5">
                                <Battery className="w-4 h-4 text-emerald-600" />
                                <span>{activeGuardData.battery_percent}% Battery</span>
                              </div>
                            )}
                            {activeGuardData?.network_type && (
                              <div className="flex items-center gap-1.5">
                                <Wifi className="w-4 h-4 text-indigo-600" />
                                <span>{activeGuardData.network_type}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Coordinates (Safely Formatted) */}
                      {(activeGuardData?.latitude || activeGuardData?.longitude) && (
                        <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200">
                          <div className="text-gray-500 flex items-center gap-1.5 mb-1">
                            <MapPin className="w-4 h-4 text-rose-500" />
                            <span>GPS Location Coordinates</span>
                          </div>
                          <div className="font-mono text-gray-700">
                            {formatCoord(activeGuardData.latitude)}, {formatCoord(activeGuardData.longitude)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Panel Footer */}
          <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end">
            <button
              onClick={closeGuardPanel}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
