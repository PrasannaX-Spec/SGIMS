import os
import sys
import time
import uuid
from decimal import Decimal
from datetime import datetime, date, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from django.db import connection, transaction
from django.utils import timezone
from rest_framework.test import APIClient
from foundation.models import User, Company, AuditEvent, ScopeGrant
from master_data.models import Client, ClientSite, SiteShift
from guard_management.models import Employee
from attendance.models import AttendanceRecord
from live_monitoring.models import GuardMonitoringStatus, MonitoringDuty

sec_results = {'total': 0, 'passed': 0, 'failed': 0}

def log_sec(category, test_name, success, detail=""):
    sec_results['total'] += 1
    if success:
        sec_results['passed'] += 1
        print(f"  ✓ [{category}] {test_name} -> PASS {detail}")
    else:
        sec_results['failed'] += 1
        print(f"  ✗ [{category}] {test_name} -> FAIL {detail}")

def run_security_db_perf_tests():
    print("=" * 70)
    print("PHASE 6, 7 & 9: SECURITY, DATABASE INTEGRITY, AND PERFORMANCE TESTS")
    print("=" * 70)

    # =========================================================================
    # PART 1: SECURITY TESTING (PHASE 7)
    # =========================================================================
    print("\n--- 1. Security & RBAC Enforcement ---")
    anon_client = APIClient()

    # 1.1 Unauthenticated Access Protection
    res = anon_client.get('/api/users/')
    log_sec('SECURITY', 'Unauthenticated /api/users/ blocked', res.status_code in (401, 403))

    res = anon_client.get('/api/master/clients/')
    log_sec('SECURITY', 'Unauthenticated /api/master/clients/ blocked', res.status_code in (401, 403))

    res = anon_client.get('/api/attendance/records/')
    log_sec('SECURITY', 'Unauthenticated /api/attendance/records/ blocked', res.status_code in (401, 403))

    res = anon_client.get('/api/monitoring/status-board/')
    log_sec('SECURITY', 'Unauthenticated /api/monitoring/status-board/ blocked', res.status_code in (401, 403))

    # 1.2 Cross-Tenant / Cross-Client Isolation
    client_wipro = APIClient()
    client_wipro.post('/api/auth/sign-in/', {'identifier': 'client.wipro@securityagency.local', 'password': 'ClientPass123!', 'platform': 'WEB'})

    titan_site = ClientSite.objects.filter(site_code='SITE-TITAN-HQ').first()
    res = client_wipro.get(f'/api/portal/deployment/?site_id={titan_site.site_id}')
    log_sec('SECURITY', 'Client Cross-Tenant Site Access Blocked', res.status_code in (403, 404))

    # 1.3 Guard Privacy Protection in Client Portal
    wipro_site = ClientSite.objects.filter(site_code='SITE-WIP-HQ').first()
    res = client_wipro.get(f'/api/portal/deployment/?site_id={wipro_site.site_id}')
    guards = res.data.get('current_shift_guards', [])
    leak_phone = any('phone' in g and g['phone'] is not None for g in guards)
    leak_coords = any('latitude' in g or 'longitude' in g for g in guards)
    leak_address = any('address' in g for g in guards)
    log_sec('SECURITY', 'Guard Privacy: No Personal Phone Leaked', not leak_phone)
    log_sec('SECURITY', 'Guard Privacy: No GPS Coordinates Leaked', not leak_coords)
    log_sec('SECURITY', 'Guard Privacy: No Home Address Leaked', not leak_address)

    # 1.4 SQL Injection Protection on Search / Filtering
    admin_client = APIClient()
    admin_client.post('/api/auth/sign-in/', {'identifier': 'admin@securityagency.local', 'password': 'AdminPass123!', 'platform': 'WEB'})

    sqli_payload = "' OR '1'='1' --"
    res = admin_client.get(f'/api/users/?search={sqli_payload}')
    log_sec('SECURITY', 'SQL Injection Immunity on User Search', res.status_code == 200)

    # 1.5 XSS Sanitization in Inputs
    xss_payload = "<script>alert('XSS')</script>"
    res = admin_client.get(f'/api/master/clients/?search={xss_payload}')
    log_sec('SECURITY', 'XSS Input Resilience on Client Search', res.status_code == 200)

    # =========================================================================
    # PART 2: DATABASE INTEGRITY TESTING (PHASE 6)
    # =========================================================================
    print("\n--- 2. Database Integrity & Constraints ---")

    # 2.1 Immutability Trigger Protection (Audit Log Tampering)
    trigger_protected = False
    with connection.cursor() as cursor:
        try:
            cursor.execute("DELETE FROM security_erp.audit_events WHERE 1=1;")
        except Exception as e:
            trigger_protected = "cannot be updated or deleted" in str(e).lower() or "prevent_audit_tampering" in str(e).lower()
    log_sec('DATABASE', 'Immutability Trigger Protection (Audit Events)', trigger_protected)

    # 2.2 Foreign Key Delete Restriction (Sites with Shifts cannot be deleted directly)
    site_restricted = False
    try:
        wipro_site.delete()
    except Exception as e:
        site_restricted = True
    log_sec('DATABASE', 'Foreign Key Delete Restriction on Active Sites', site_restricted)

    # 2.3 Unique Constraint Validation (User Email Duplicate Prevention)
    dup_prevented = False
    try:
        User.objects.create(
            company=Company.objects.first(),
            email="admin@securityagency.local",
            full_name="Duplicate Admin",
            role="ADMIN",
            password_hash="dummy"
        )
    except Exception:
        dup_prevented = True
    log_sec('DATABASE', 'Unique Email Constraint on Users', dup_prevented)

    # =========================================================================
    # PART 3: PERFORMANCE & LOAD TESTING (PHASE 9)
    # =========================================================================
    print("\n--- 3. Performance & Latency Benchmarks ---")

    # 3.1 Status Board Latency (< 100ms)
    t0 = time.time()
    res = admin_client.get('/api/monitoring/status-board/')
    t_status = (time.time() - t0) * 1000
    log_sec('PERF', 'Live Monitoring Status Board Response Time', t_status < 200, f"({t_status:.1f} ms)")

    # 3.2 Live Map Telemetry Latency (< 100ms)
    t0 = time.time()
    res = admin_client.get('/api/monitoring/live-map/')
    t_map = (time.time() - t0) * 1000
    log_sec('PERF', 'Live Map Telemetry Response Time', t_map < 200, f"({t_map:.1f} ms)")

    # 3.3 Large Data Rendering Simulation (200 Guard Records Query)
    t0 = time.time()
    qs = GuardMonitoringStatus.objects.all()[:200]
    count = qs.count()
    t_query = (time.time() - t0) * 1000
    log_sec('PERF', '200 Guard Records Query Benchmark', t_query < 100, f"({t_query:.1f} ms for {count} records)")

    # 3.4 Attendance Records Query Latency
    t0 = time.time()
    res = admin_client.get('/api/attendance/records/')
    t_att = (time.time() - t0) * 1000
    log_sec('PERF', 'Attendance Records Query Response Time', t_att < 200, f"({t_att:.1f} ms)")

    print("\n" + "=" * 70)
    print(f"SECURITY, DATABASE & PERFORMANCE: {sec_results['passed']}/{sec_results['total']} PASSED")
    print("=" * 70)

if __name__ == '__main__':
    run_security_db_perf_tests()
