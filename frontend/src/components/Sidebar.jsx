import React from 'react';
import {
  Users,
  Smartphone,
  Bell,
  FileText,
  Settings,
  ShieldCheck,
  User,
  Building2,
  MapPin,
  UserCheck,
  Clock,
  Activity,
  ShieldAlert,
  AlertOctagon,
  LayoutDashboard,
  BarChart3
} from 'lucide-react';

export default function Sidebar({ user, activeTab, onNavigate }) {
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const isSupervisor = user?.role === 'SUPERVISOR';
  const isClient = user?.role === 'CLIENT';

  // 1. Client View Items
  const portalItems = isClient
    ? [
        { id: 'client-portal', label: 'Client Dashboard', icon: LayoutDashboard },
        { id: 'assigned-sites', label: 'Assigned Sites', icon: Building2 },
      ]
    : [];

  // 2. Day-to-Day Field Operations (Admin & Supervisor)
  const operationsItems = (!isClient)
    ? [
        { id: 'reports', label: 'Overview & Reports', icon: BarChart3 },
        { id: 'monitoring', label: 'Live Monitoring', icon: Activity },
        { id: 'attendance', label: 'Attendance & Logs', icon: Clock },
        { id: 'guards', label: isAdmin ? 'Guards & Personnel' : 'Assigned Guards', icon: UserCheck },
        { id: 'panic', label: 'Panic & SOS Alerts', icon: AlertOctagon },
        { id: 'incidents', label: 'Incidents & Requests', icon: ShieldAlert },
      ]
    : [];

  // 3. Organization & Site Configuration
  const organizationItems = (!isClient)
    ? (isAdmin
        ? [
            { id: 'clients', label: 'Client Organizations', icon: Building2 },
            { id: 'sites', label: 'Security Sites & Geofences', icon: MapPin },
          ]
        : [
            { id: 'sites', label: 'Assigned Sites', icon: MapPin },
          ])
    : [];

  // 4. System Administration & Account
  const administrationItems = isAdmin
    ? [
        { id: 'users', label: 'User Accounts', icon: Users },
        { id: 'devices', label: 'Device Requests', icon: Smartphone },
        { id: 'settings', label: 'System Settings', icon: Settings },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'audit', label: 'Audit Trail', icon: FileText },
        { id: 'profile', label: 'My Profile', icon: User },
      ]
    : [
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'profile', label: 'My Profile', icon: User },
        { id: 'legal', label: 'Terms & Privacy', icon: ShieldCheck },
      ];

  const renderNavGroup = (title, items) => {
    if (!items || items.length === 0) return null;
    return (
      <div className="space-y-1 mb-4">
        <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
          {title}
        </div>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition text-left ${
                isActive
                  ? 'bg-slate-900 text-white shadow-sm font-semibold'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <aside className="w-64 bg-white border-r border-gray-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between">
      <nav className="space-y-1 overflow-y-auto">
        {renderNavGroup('Client Portal', portalItems)}
        {renderNavGroup('Security Operations', operationsItems)}
        {renderNavGroup('Clients & Facilities', organizationItems)}
        {renderNavGroup('Administration', administrationItems)}
      </nav>

      <div className="border-t border-gray-100 pt-3 px-3 text-[11px] text-gray-400">
        <p className="font-semibold text-gray-700">Security Agency ERP</p>
        <p className="text-gray-400">Real-Time Operational System</p>
      </div>
    </aside>
  );
}
