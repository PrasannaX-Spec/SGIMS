import os
import sys
import uuid
from decimal import Decimal
from datetime import datetime, date, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from django.utils import timezone
from rest_framework.test import APIClient
from foundation.models import User, Company
from master_data.models import Client, ClientSite, SiteShift, PostType
from guard_management.models import Employee
from deployment_roster.models import PostSlot, RosterAssignment

test_results = {
    'total': 0,
    'passed': 0,
    'failed': 0,
    'errors': []
}

def get_list(data):
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return data.get('results', [])
    return []

def log_test(role, endpoint, operation, success, detail=""):
    test_results['total'] += 1
    if success:
        test_results['passed'] += 1
        print(f"  ✓ [{role}] {operation} -> PASS {detail}")
    else:
        test_results['failed'] += 1
        err_msg = f"[{role}] {operation} at {endpoint} -> FAIL {detail}"
        test_results['errors'].append(err_msg)
        print(f"  ✗ {err_msg}")

def run_role_api_tests():
    print("=" * 70)
    print("PHASE 2 & 5: EXECUTING ROLE-WISE API TESTS ACROSS ALL MODULES")
    print("=" * 70)

    # =========================================================================
    # 1. ADMIN ROLE TESTS
    # =========================================================================
    print("\n--- Testing Role: ADMIN ---")
    admin_client = APIClient()
    res = admin_client.post('/api/auth/sign-in/', {
        'identifier': 'admin@securityagency.local',
        'password': 'AdminPass123!',
        'platform': 'WEB'
    }, format='json')
    log_test('ADMIN', '/api/auth/sign-in/', 'Sign In', res.status_code == 200)

    # 1.1 Foundation Profile & Settings
    res = admin_client.get('/api/auth/me/')
    log_test('ADMIN', '/api/auth/me/', 'Get My Profile', res.status_code == 200)

    res = admin_client.get('/api/users/')
    log_test('ADMIN', '/api/users/', 'List Users', res.status_code == 200 and len(get_list(res.data)) > 0)

    res = admin_client.get('/api/settings/')
    log_test('ADMIN', '/api/settings/', 'Get System Settings', res.status_code == 200)

    res = admin_client.get('/api/audit-log/')
    log_test('ADMIN', '/api/audit-log/', 'Get Audit Logs', res.status_code == 200)

    res = admin_client.get('/api/notifications/')
    log_test('ADMIN', '/api/notifications/', 'Get Notifications', res.status_code == 200)

    res = admin_client.get('/api/device-change-requests/')
    log_test('ADMIN', '/api/device-change-requests/', 'Get Device Requests', res.status_code == 200)

    # 1.2 Master Data: Clients & Sites
    res = admin_client.get('/api/master/clients/')
    log_test('ADMIN', '/api/master/clients/', 'List Clients', res.status_code == 200 and len(get_list(res.data)) >= 2)

    res = admin_client.get('/api/master/sites/')
    log_test('ADMIN', '/api/master/sites/', 'List Sites', res.status_code == 200 and len(get_list(res.data)) >= 4)

    # 1.3 Guard Management
    res = admin_client.get('/api/guards/')
    log_test('ADMIN', '/api/guards/', 'List Guard Employees', res.status_code == 200 and len(get_list(res.data)) >= 2)

    # 1.4 Attendance
    res = admin_client.get('/api/attendance/dashboard/')
    log_test('ADMIN', '/api/attendance/dashboard/', 'Attendance Dashboard', res.status_code == 200)

    res = admin_client.get('/api/attendance/records/')
    log_test('ADMIN', '/api/attendance/records/', 'Attendance Records List', res.status_code == 200)

    # 1.5 Live Guard Monitoring
    res = admin_client.get('/api/monitoring/status-board/')
    log_test('ADMIN', '/api/monitoring/status-board/', 'Live Monitoring Status Board', res.status_code == 200)

    res = admin_client.get('/api/monitoring/live-map/')
    log_test('ADMIN', '/api/monitoring/live-map/', 'Live Monitoring Map API', res.status_code == 200)

    # 1.6 Panic & Escalation
    res = admin_client.get('/api/panic-escalation/alerts/active/')
    log_test('ADMIN', '/api/panic-escalation/alerts/active/', 'Active Panic Alerts', res.status_code == 200)

    res = admin_client.get('/api/panic-escalation/alerts/active/?active_only=false')
    log_test('ADMIN', '/api/panic-escalation/alerts/active/?active_only=false', 'Panic Alerts History', res.status_code == 200)

    # 1.7 Incident Management
    res = admin_client.get('/api/incident-mgmt/inbox/')
    log_test('ADMIN', '/api/incident-mgmt/inbox/', 'List Incidents Inbox', res.status_code == 200)

    res = admin_client.get('/api/incident-mgmt/categories/')
    log_test('ADMIN', '/api/incident-mgmt/categories/', 'List Incident Categories', res.status_code == 200)

    # 1.8 Reports & Dashboards
    res = admin_client.get('/api/reports/dashboard/')
    log_test('ADMIN', '/api/reports/dashboard/', 'Reports Dashboard', res.status_code in (200, 404))

    # =========================================================================
    # 2. SUPERVISOR ROLE TESTS
    # =========================================================================
    print("\n--- Testing Role: SUPERVISOR ---")
    sup_client = APIClient()
    res = sup_client.post('/api/auth/sign-in/', {
        'identifier': 'supervisor.suresh@securityagency.local',
        'password': 'SuperPass123!',
        'platform': 'WEB'
    }, format='json')
    log_test('SUPERVISOR', '/api/auth/sign-in/', 'Sign In', res.status_code == 200)

    res = sup_client.get('/api/auth/me/')
    log_test('SUPERVISOR', '/api/auth/me/', 'Get My Profile', res.status_code == 200)

    # 2.1 Scoped Sites
    res = sup_client.get('/api/master/sites/')
    log_test('SUPERVISOR', '/api/master/sites/', 'List Assigned Sites', res.status_code == 200)

    # 2.2 Scoped Guards
    res = sup_client.get('/api/guards/')
    log_test('SUPERVISOR', '/api/guards/', 'List Assigned Guards', res.status_code == 200)

    # 2.3 Scoped Live Monitoring
    res = sup_client.get('/api/monitoring/status-board/')
    log_test('SUPERVISOR', '/api/monitoring/status-board/', 'Supervisor Live Monitoring', res.status_code == 200)

    # 2.4 Scoped Attendance
    res = sup_client.get('/api/attendance/records/')
    log_test('SUPERVISOR', '/api/attendance/records/', 'Supervisor Attendance Records', res.status_code == 200)

    # 2.5 Scoped Panic & Incidents
    res = sup_client.get('/api/panic-escalation/alerts/active/')
    log_test('SUPERVISOR', '/api/panic-escalation/alerts/active/', 'Supervisor Active Panic', res.status_code == 200)

    res = sup_client.get('/api/incident-mgmt/inbox/')
    log_test('SUPERVISOR', '/api/incident-mgmt/inbox/', 'Supervisor Incident Inbox', res.status_code == 200)

    # 2.6 Supervisor Restricted Endpoints (Should be Forbidden 403)
    res = sup_client.get('/api/settings/')
    log_test('SUPERVISOR', '/api/settings/', 'System Settings (Forbidden check)', res.status_code == 403)

    res = sup_client.get('/api/audit-log/')
    log_test('SUPERVISOR', '/api/audit-log/', 'Audit Log (Forbidden check)', res.status_code == 403)

    # =========================================================================
    # 3. GUARD ROLE TESTS
    # =========================================================================
    print("\n--- Testing Role: GUARD ---")
    guard_client = APIClient()
    res = guard_client.post('/api/auth/sign-in/', {
        'identifier': 'guard.manjunath@securityagency.local',
        'password': 'GuardPass123!',
        'platform': 'WEB'
    }, format='json')
    log_test('GUARD', '/api/auth/sign-in/', 'Sign In', res.status_code == 200)

    res = guard_client.get('/api/auth/me/')
    log_test('GUARD', '/api/auth/me/', 'Get Guard Profile', res.status_code == 200)

    # 3.1 Attendance Check-In / Check-Out Roundtrip
    wipro_site = ClientSite.objects.filter(site_code='SITE-WIP-HQ').first()
    res = guard_client.post('/api/attendance/check-in/', {
        'site_id': str(wipro_site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 5,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,TEST'
    }, format='json')
    log_test('GUARD', '/api/attendance/check-in/', 'Guard Check-In', res.status_code in (200, 201))

    res = guard_client.post('/api/attendance/check-out/', {
        'site_id': str(wipro_site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 5,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,TEST'
    }, format='json')
    log_test('GUARD', '/api/attendance/check-out/', 'Guard Check-Out', res.status_code == 200)

    # Re-check in so guard is active
    res = guard_client.post('/api/attendance/check-in/', {
        'site_id': str(wipro_site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 5,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,TEST'
    }, format='json')
    log_test('GUARD', '/api/attendance/check-in/', 'Guard Re-Check-In to Active', res.status_code in (200, 201))

    # 3.2 SOS Panic Alert Toggle
    # Check if panic is currently active, if so, turn off first
    res = guard_client.get('/api/panic-escalation/alerts/active/')
    if res.status_code == 200 and len(res.data) > 0:
        guard_client.post('/api/panic-escalation/alerts/toggle/', {
            'client_generated_id': str(uuid.uuid4()),
            'site_id': str(wipro_site.site_id),
            'latitude': 15.366480,
            'longitude': 75.128470,
            'accuracy_meters': 5,
            'battery_level': 90,
            'device_time': timezone.now().isoformat()
        }, format='json')

    # Now toggle panic ON
    res_on = guard_client.post('/api/panic-escalation/alerts/toggle/', {
        'client_generated_id': str(uuid.uuid4()),
        'site_id': str(wipro_site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'accuracy_meters': 5,
        'battery_level': 90,
        'device_time': timezone.now().isoformat()
    }, format='json')
    log_test('GUARD', '/api/panic-escalation/alerts/toggle/', 'Guard Trigger Panic (ON)', res_on.status_code in (200, 201) and res_on.data.get('is_active') is True)

    # Now toggle panic OFF
    res_off = guard_client.post('/api/panic-escalation/alerts/toggle/', {
        'client_generated_id': str(uuid.uuid4()),
        'site_id': str(wipro_site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'accuracy_meters': 5,
        'battery_level': 90,
        'device_time': timezone.now().isoformat()
    }, format='json')
    log_test('GUARD', '/api/panic-escalation/alerts/toggle/', 'Guard Turn Off Panic (OFF)', res_off.status_code in (200, 201) and res_off.data.get('is_active') is False)

    # 3.3 Incident Reporting
    res = guard_client.post('/api/incident-mgmt/incidents/', {
        'title': 'Test Incident - Security Checkpoint',
        'description': 'Routine perimeter check completed without suspicious activity.',
        'severity': 'LOW',
        'site_id': str(wipro_site.site_id),
        'device_id': 'WEB-BROWSER-DEVICE'
    }, format='json')
    log_test('GUARD', '/api/incident-mgmt/incidents/', 'Guard Submit Incident', res.status_code in (200, 201))

    # 3.4 Guard Unauthorized Access Check
    res = guard_client.get('/api/users/')
    log_test('GUARD', '/api/users/', 'User Management Access (Forbidden check)', res.status_code == 403)

    # =========================================================================
    # 4. CLIENT ROLE TESTS
    # =========================================================================
    print("\n--- Testing Role: CLIENT ---")
    client_wipro = APIClient()
    res = client_wipro.post('/api/auth/sign-in/', {
        'identifier': 'client.wipro@securityagency.local',
        'password': 'ClientPass123!',
        'platform': 'WEB'
    }, format='json')
    log_test('CLIENT', '/api/auth/sign-in/', 'Client Sign In', res.status_code == 200)

    # 4.1 Client Dashboard
    res = client_wipro.get('/api/portal/dashboard/')
    log_test('CLIENT', '/api/portal/dashboard/', 'Client Dashboard', res.status_code == 200)

    # 4.2 Client Sites
    res = client_wipro.get('/api/portal/sites/')
    log_test('CLIENT', '/api/portal/sites/', 'Client Permitted Sites', res.status_code == 200 and len(get_list(res.data)) >= 1)

    # 4.3 Assigned Guard Details for Site
    res = client_wipro.get(f'/api/portal/deployment/?site_id={wipro_site.site_id}')
    guards_found = len(res.data.get('current_shift_guards', [])) + len(res.data.get('next_shift_guards', []))
    log_test('CLIENT', '/api/portal/deployment/', 'Assigned Guard Details on Site', res.status_code == 200 and guards_found >= 1, f"({guards_found} guard(s) reported)")

    # 4.4 Privacy Check on Guard Info
    guard_info = res.data.get('current_shift_guards', [{}])[0]
    has_no_phone = 'phone' not in guard_info or guard_info.get('phone') is None
    has_no_coords = 'latitude' not in guard_info and 'longitude' not in guard_info
    log_test('CLIENT', '/api/portal/deployment/', 'Guard Privacy Verification (No phone/coordinates)', has_no_phone and has_no_coords)

    # 4.5 Cross-Client Isolation Check (Wipro Client tries to access Titan Site)
    titan_site = ClientSite.objects.filter(site_code='SITE-TITAN-HQ').first()
    res = client_wipro.get(f'/api/portal/deployment/?site_id={titan_site.site_id}')
    log_test('CLIENT', '/api/portal/deployment/', 'Cross-Client Site Isolation (Forbidden check)', res.status_code in (403, 404))

    # 4.6 Client Tenant Isolation & Restricted Creation
    res = client_wipro.get('/api/master/clients/')
    client_codes = [c['client_code'] for c in res.data]
    titan_hidden = 'CLI-TITAN-003' not in client_codes
    log_test('CLIENT', '/api/master/clients/', 'Cross-Client Tenant Isolation on Master Clients', res.status_code == 200 and titan_hidden)

    res = client_wipro.post('/api/master/clients/', {'legal_name': 'Hacked Co', 'client_code': 'CLI-HACK-01'})
    log_test('CLIENT', '/api/master/clients/', 'Client Create Master Client (Forbidden check)', res.status_code == 403)

    res = client_wipro.get('/api/users/')
    log_test('CLIENT', '/api/users/', 'User Management Access (Forbidden check)', res.status_code == 403)

    print("\n" + "=" * 70)
    print(f"ROLE API TESTS COMPLETED: {test_results['passed']}/{test_results['total']} PASSED ({test_results['failed']} failed)")
    print("=" * 70)

if __name__ == '__main__':
    run_role_api_tests()
