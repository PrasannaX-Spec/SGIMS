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
from foundation.models import Company, User, ConsentRecord
from master_data.models import ClientSite
from guard_management.models import Employee
from deployment_roster.models import RosterAssignment
from attendance.models import AttendanceRecord
from live_monitoring.models import MonitoringDuty, LocationPoint, GuardMonitoringStatus

def assign_guard():
    target_lat = Decimal('15.366480')
    target_lon = Decimal('75.128470')

    print("=" * 60)
    print(f"ASSIGNING GUARD TO COORDINATES: {target_lat}, {target_lon}")
    print("=" * 60)

    # 1. Select Guard: Manjunath Gowda (SEC-GRD-002)
    guard = Employee.objects.get(employee_code='SEC-GRD-002')
    guard_user = User.objects.get(email='guard.manjunath@securityagency.local')
    company = Company.objects.first()

    # 2. Get today's assignment and set active shift window covering current time
    now = timezone.now()
    today = timezone.localdate()
    assignment = RosterAssignment.objects.filter(employee=guard, deployment_date=today).first()
    
    site = assignment.site
    # Update site coordinates to match so guard is On Duty at Site
    site.latitude = target_lat
    site.longitude = target_lon
    site.geofence_radius_m = 300
    site.save()
    print(f"Updated Site '{site.site_name}' coordinates to {site.latitude}, {site.longitude}")

    # Set shift hours active for now (+7 hours remaining)
    assignment.start_time = now - timedelta(hours=1)
    assignment.end_time = now + timedelta(hours=7)
    assignment.status = 'acknowledged'
    assignment.save()

    # 3. Ensure Guard Location Consent is GRANTED
    consent = ConsentRecord.objects.filter(user=guard_user, item='LOCATION', decision='GRANTED').first()
    if not consent:
        consent = ConsentRecord.objects.create(
            company=company,
            user=guard_user,
            item='LOCATION',
            decision='GRANTED',
            policy_version='1.0',
            ip_address='127.0.0.1'
        )
    print("Recorded Location Consent: GRANTED")

    # 4. Create or Update Attendance Record (Checked In)
    attendance, _ = AttendanceRecord.objects.update_or_create(
        assignment=assignment,
        duty_date=today,
        defaults={
            'company': company,
            'employee': guard,
            'site': site,
            'shift': assignment.shift,
            'scheduled_start': now - timedelta(hours=1),
            'scheduled_end': now + timedelta(hours=7),
            'actual_check_in': now - timedelta(minutes=45),
            'actual_check_out': None,
            'status': 'PRESENT',
            'is_manual': False,
            'is_offline': False
        }
    )
    print(f"Attendance Checked In: {attendance.actual_check_in.strftime('%H:%M:%S')} (Status: {attendance.status})")

    # 5. Create or Update Monitoring Duty
    duty, _ = MonitoringDuty.objects.update_or_create(
        assignment=assignment,
        defaults={
            'company': company,
            'employee': guard,
            'site': site,
            'shift': assignment.shift,
            'attendance_record_id': attendance.attendance_id,
            'duty_start_at': attendance.actual_check_in,
            'duty_end_at': None,
            'tracking_start_at': attendance.actual_check_in,
            'tracking_end_at': None,
            'tracking_state': 'ACTIVE',
            'consent_record': consent,
            'consent_policy_version': '1.0'
        }
    )
    print(f"Monitoring Duty Active: duty_id={duty.duty_id}")

    # 6. Create Fresh LocationPoint at exactly 15.366480, 75.128470
    loc_point = LocationPoint.objects.create(
        company=company,
        duty=duty,
        employee=guard,
        assignment=assignment,
        client_generated_id=uuid.uuid4(),
        latitude=target_lat,
        longitude=target_lon,
        accuracy_m=Decimal('3.50'),
        device_captured_at=now,
        mock_location=False,
        battery_percent=95,
        charging_state='NOT_CHARGING',
        network_type='4G_LTE',
        app_version='2.4.1',
        location_permission='ALWAYS',
        battery_optimization_state='DISABLED',
        sequence_number=2,
        accepted=True
    )
    print(f"Location Point Created: ({loc_point.latitude}, {loc_point.longitude}) @ {loc_point.device_captured_at.strftime('%H:%M:%S')}")

    # 7. Update Guard Monitoring Status
    status_obj, _ = GuardMonitoringStatus.objects.update_or_create(
        duty=duty,
        defaults={
            'company': company,
            'employee': guard,
            'assignment': assignment,
            'site': site,
            'primary_status': 'on_duty_at_site',
            'display_status': 'On Duty at Site',
            'has_active_alert': False,
            'consecutive_outside_count': 0,
            'last_location_point': loc_point,
            'last_communication_at': now
        }
    )
    print(f"Guard Monitoring Status set: {status_obj.display_status} (primary_status={status_obj.primary_status})")
    print(f"Coordinates attached: lat={status_obj.last_location_point.latitude}, lon={status_obj.last_location_point.longitude}")

    print("=" * 60)
    print(f"SUCCESS: {guard.full_name} is now ACTIVE at {target_lat}, {target_lon}!")
    print("=" * 60)

if __name__ == '__main__':
    assign_guard()
