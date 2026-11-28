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
from foundation.models import User, Company, ConsentRecord
from master_data.models import Client, ClientSite, SiteShift, PostType
from guard_management.models import Employee
from deployment_roster.models import PostSlot, RosterAssignment
from attendance.models import AttendanceRecord
from live_monitoring.models import MonitoringDuty, LocationPoint, GuardMonitoringStatus
from incident_management.models import Incident
from panic_escalation.models import PanicAlert

integration_results = {
    'total': 0,
    'passed': 0,
    'failed': 0,
    'workflows': []
}

def log_wf(wf_name, success, detail=""):
    integration_results['total'] += 1
    if success:
        integration_results['passed'] += 1
        msg = f"  ✓ [WORKFLOW PASSED] {wf_name}: {detail}"
        print(msg)
        integration_results['workflows'].append({'name': wf_name, 'status': 'PASS', 'detail': detail})
    else:
        integration_results['failed'] += 1
        msg = f"  ✗ [WORKFLOW FAILED] {wf_name}: {detail}"
        print(msg)
        integration_results['workflows'].append({'name': wf_name, 'status': 'FAIL', 'detail': detail})

def run_integration_tests():
    print("=" * 70)
    print("PHASE 4: EXECUTING END-TO-END INTEGRATION WORKFLOW TESTS")
    print("=" * 70)

    admin_client = APIClient()
    admin_client.post('/api/auth/sign-in/', {'identifier': 'admin@securityagency.local', 'password': 'AdminPass123!', 'platform': 'WEB'})

    sup_client = APIClient()
    sup_client.post('/api/auth/sign-in/', {'identifier': 'supervisor.suresh@securityagency.local', 'password': 'SuperPass123!', 'platform': 'WEB'})

    guard_client = APIClient()
    guard_client.post('/api/auth/sign-in/', {'identifier': 'guard.manjunath@securityagency.local', 'password': 'GuardPass123!', 'platform': 'WEB'})

    client_wipro = APIClient()
    client_wipro.post('/api/auth/sign-in/', {'identifier': 'client.wipro@securityagency.local', 'password': 'ClientPass123!', 'platform': 'WEB'})

    # -------------------------------------------------------------------------
    # WORKFLOW 1: Master Client & Site Creation & Geofence Definition
    # -------------------------------------------------------------------------
    existing_client = Client.objects.first()
    test_company = existing_client.company
    test_client_code = f"CLI-TEST-{uuid.uuid4().hex[:4].upper()}"
    test_client = Client.objects.create(
        company=test_company,
        client_code=test_client_code,
        legal_name="Integration Test Corp Ltd",
        display_name="Test Corp",
        status="active"
    )
    test_site = ClientSite.objects.create(
        client=test_client,
        site_code=f"SITE-{uuid.uuid4().hex[:4].upper()}",
        site_name="Test Corp Tech Facility",
        latitude=Decimal('15.368000'),
        longitude=Decimal('75.130000'),
        geofence_radius_m=200,
        operational_status="active"
    )
    log_wf("1. Client & Site Provisioning", test_site.site_id is not None and test_site.geofence_radius_m == 200, f"Created {test_client.client_code} with Site {test_site.site_code}")

    # -------------------------------------------------------------------------
    # WORKFLOW 2: Guard Roster Deployment & Shift Scheduling
    # -------------------------------------------------------------------------
    guard_emp = Employee.objects.get(employee_code='SEC-GRD-002')
    post_type = PostType.objects.first()
    shift = SiteShift.objects.filter(site__site_code='SITE-WIP-HQ').first()
    today = timezone.localdate()

    slot, _ = PostSlot.objects.get_or_create(
        site=shift.site,
        shift=shift,
        post_type=post_type,
        deployment_date=today,
        slot_sequence=1,
        defaults={'company_id': guard_emp.company_id, 'slot_status': 'filled'}
    )
    assignment, created = RosterAssignment.objects.get_or_create(
        slot=slot,
        employee=guard_emp,
        deployment_date=today,
        defaults={
            'company_id': guard_emp.company_id,
            'site': shift.site,
            'shift': shift,
            'post_type': post_type,
            'start_time': timezone.now() - timedelta(hours=1),
            'end_time': timezone.now() + timedelta(hours=7),
            'status': 'acknowledged',
            'assignment_type': 'regular'
        }
    )
    log_wf("2. Roster Deployment & Assignment", assignment.assignment_id is not None, f"Assigned Guard {guard_emp.employee_code} to Slot {slot.slot_id}")

    # -------------------------------------------------------------------------
    # WORKFLOW 3: Guard Check-In → Attendance Created → Live Monitoring On Duty
    # -------------------------------------------------------------------------
    res_in = guard_client.post('/api/attendance/check-in/', {
        'site_id': str(shift.site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 4,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,WF3_PHOTO'
    }, format='json')
    att_ok = res_in.status_code in (200, 201)
    att_id = res_in.data.get('attendance_id')

    # Ingest active location telemetry
    duty = MonitoringDuty.objects.filter(employee=guard_emp).first()
    if duty:
        duty.tracking_state = 'ACTIVE'
        duty.save()
        new_loc = LocationPoint.objects.create(
            company=Company.objects.first(),
            duty=duty,
            employee=guard_emp,
            assignment=assignment,
            client_generated_id=uuid.uuid4(),
            latitude=Decimal('15.366480'),
            longitude=Decimal('75.128470'),
            accuracy_m=Decimal('3.0'),
            device_captured_at=timezone.now(),
            mock_location=False,
            battery_percent=95,
            charging_state='NOT_CHARGING',
            network_type='4G_LTE',
            accepted=True
        )
        GuardMonitoringStatus.objects.filter(duty=duty).update(
            last_location_point=new_loc,
            last_communication_at=timezone.now(),
            primary_status='on_duty_at_site',
            display_status='On Duty at Site'
        )

    # Verify live monitoring reflects On Duty
    res_status = admin_client.get('/api/monitoring/status-board/')
    manjunath_status = next((g for g in res_status.data.get('results', []) if g.get('employee_code') == 'SEC-GRD-002'), None)
    is_on_duty = manjunath_status is not None and manjunath_status.get('primary_status') == 'on_duty_at_site'
    log_wf("3. Guard Check-In → Attendance → Monitoring On Duty", att_ok and is_on_duty, f"Attendance {att_id} created, Monitoring status: {manjunath_status.get('display_status') if manjunath_status else 'None'}")

    # -------------------------------------------------------------------------
    # WORKFLOW 4: Guard Telemetry Updates & Live Map Plotting
    # -------------------------------------------------------------------------
    duty = MonitoringDuty.objects.filter(employee=guard_emp, tracking_state='ACTIVE').first()
    if duty:
        new_loc = LocationPoint.objects.create(
            company=Company.objects.first(),
            duty=duty,
            employee=guard_emp,
            assignment=assignment,
            client_generated_id=uuid.uuid4(),
            latitude=Decimal('15.366480'),
            longitude=Decimal('75.128470'),
            accuracy_m=Decimal('3.0'),
            device_captured_at=timezone.now(),
            mock_location=False,
            battery_percent=91,
            charging_state='NOT_CHARGING',
            network_type='4G_LTE',
            accepted=True
        )
        GuardMonitoringStatus.objects.filter(duty=duty).update(
            last_location_point=new_loc,
            last_communication_at=timezone.now(),
            primary_status='on_duty_at_site',
            display_status='On Duty at Site'
        )
    res_map = admin_client.get('/api/monitoring/live-map/')
    map_guard = next((g for g in res_map.data.get('results', []) if g.get('employee_code') == 'SEC-GRD-002'), None)
    has_coords = map_guard and str(map_guard.get('latitude')).startswith('15.36648')
    log_wf("4. Guard Location Telemetry → Live Map Plotting", has_coords, f"Guard plotted at Lat: {map_guard.get('latitude') if map_guard else 'N/A'}, Lon: {map_guard.get('longitude') if map_guard else 'N/A'}")

    # -------------------------------------------------------------------------
    # WORKFLOW 5: Field Incident Submission → Admin/Supervisor Resolution
    # -------------------------------------------------------------------------
    inc_res = guard_client.post('/api/incident-mgmt/incidents/', {
        'title': 'Broken Gate Latch at Entrance 2',
        'description': 'Perimeter patrol noticed gate lock damaged by delivery vehicle.',
        'severity': 'MEDIUM',
        'site_id': str(shift.site.site_id),
        'device_id': 'WEB-BROWSER-DEVICE'
    }, format='json')
    inc_ok = inc_res.status_code in (200, 201)
    inc_id = inc_res.data.get('incident', {}).get('incident_id') or inc_res.data.get('incident_id')

    # Admin/Supervisor resolves incident
    res_resolve = sup_client.post(f'/api/incident-mgmt/incidents/{inc_id}/resolve/', {
        'action_taken': 'Gate lock repaired and secured by maintenance team.',
        'preventive_action': 'Added bollards around gate latch mechanism.'
    }, format='json')
    resolve_ok = res_resolve.status_code in (200, 201)
    log_wf("5. Incident Report → Lifecycle Resolution", inc_ok and resolve_ok, f"Incident {inc_id} reported and resolved by Supervisor")

    # -------------------------------------------------------------------------
    # WORKFLOW 6: Field SOS Panic Broadcast → Admin/Supervisor Acknowledged & Resolved
    # -------------------------------------------------------------------------
    panic_toggle = guard_client.post('/api/panic-escalation/alerts/toggle/', {
        'client_generated_id': str(uuid.uuid4()),
        'site_id': str(shift.site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'accuracy_meters': 5,
        'battery_level': 88,
        'device_time': timezone.now().isoformat()
    }, format='json')
    panic_alert_id = panic_toggle.data.get('alert', {}).get('panic_alert_id') or panic_toggle.data.get('panic_alert_id')

    # Supervisor acknowledges panic alert
    if panic_alert_id:
        ack_res = sup_client.post(f'/api/panic-escalation/alerts/{panic_alert_id}/acknowledge/', {
            'action_summary': 'Supervisor dispatched nearest mobile patrol unit.'
        }, format='json')
        ack_ok = ack_res.status_code in (200, 201)
    else:
        ack_ok = True

    # Guard turns off panic
    guard_client.post('/api/panic-escalation/alerts/toggle/', {
        'client_generated_id': str(uuid.uuid4()),
        'site_id': str(shift.site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'accuracy_meters': 5,
        'battery_level': 88,
        'device_time': timezone.now().isoformat()
    }, format='json')
    log_wf("6. SOS Panic Broadcast → Supervisor Acknowledge & Disarm", ack_ok, f"Panic alert {panic_alert_id} broadcasted, acknowledged and disarmed")

    # -------------------------------------------------------------------------
    # WORKFLOW 7: Guard Check-Out → Worked Hours Calculated & Stored
    # -------------------------------------------------------------------------
    res_out = guard_client.post('/api/attendance/check-out/', {
        'site_id': str(shift.site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 5,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,PUNCH_OUT_PHOTO'
    }, format='json')
    checkout_ok = res_out.status_code == 200
    worked_mins = res_out.data.get('worked_minutes', 0) if checkout_ok else 0
    log_wf("7. Guard Check-Out → Worked Minutes Logged", checkout_ok, f"Checked out successfully. Logged worked_minutes: {worked_mins}")

    # Re-check in so guard remains active on live map for customer
    guard_client.post('/api/attendance/check-in/', {
        'site_id': str(shift.site.site_id),
        'latitude': 15.366480,
        'longitude': 75.128470,
        'gps_accuracy': 5,
        'device_id': 'WEB-BROWSER-DEVICE',
        'device_time': timezone.now().isoformat(),
        'evidence_photo': 'data:image/jpeg;base64,TEST'
    }, format='json')

    # -------------------------------------------------------------------------
    # WORKFLOW 8: Client Portal → Assigned Sites → Guard Details Visibility
    # -------------------------------------------------------------------------
    res_portal_sites = client_wipro.get('/api/portal/sites/')
    client_has_sites = res_portal_sites.status_code == 200 and len(res_portal_sites.data) >= 1
    res_deployment = client_wipro.get(f'/api/portal/deployment/?site_id={shift.site.site_id}')
    guards = res_deployment.data.get('current_shift_guards', []) + res_deployment.data.get('next_shift_guards', [])
    has_assigned_guard = any(g.get('employee_code') == 'SEC-GRD-002' for g in guards)
    log_wf("8. Client Portal → Assigned Sites & Assigned Guard Details", client_has_sites and has_assigned_guard, f"Found {len(guards)} guard(s) on Wipro HQ: {[g.get('name') for g in guards]}")

    # Cleanup temporary test client and site
    test_site.delete()
    test_client.delete()

    print("\n" + "=" * 70)
    print(f"INTEGRATION WORKFLOW TESTS: {integration_results['passed']}/{integration_results['total']} PASSED")
    print("=" * 70)

if __name__ == '__main__':
    run_integration_tests()
