import os
import sys
from datetime import datetime, time, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from django.utils import timezone
from master_data.models import ClientSite, SiteShift, PostType
from guard_management.models import Employee
from deployment_roster.models import PostSlot, RosterAssignment

def main():
    target_lat = 15.366480
    target_lon = 75.128470
    
    # 1. Site
    site = ClientSite.objects.filter(site_code='SITE-WIP-HQ').first()
    if not site:
        site = ClientSite.objects.filter(site_name__icontains="Wipro").first()
    
    # Ensure site coordinates match user's coordinates exactly
    site.latitude = target_lat
    site.longitude = target_lon
    site.save(update_fields=['latitude', 'longitude'])
    
    print(f"Site: {site.site_name} (Code: {site.site_code}) at ({site.latitude}, {site.longitude})")
    
    # 2. Shift
    shift = SiteShift.objects.filter(site=site).first()
    if not shift:
        shift = SiteShift.objects.create(
            company=site.client.company,
            site=site,
            shift_name="General Duty Shift (08:00 - 20:00)",
            start_time=time(8, 0),
            end_time=time(20, 0),
            hours=12.0
        )
    print(f"Shift: {shift.shift_name} ({shift.start_time} - {shift.end_time})")
    
    # 3. Post Type
    post_type = PostType.objects.first()
    
    # 4. Guard
    guard = Employee.objects.get(employee_code='SEC-GRD-002')
    print(f"Guard: {guard.full_name} ({guard.employee_code}) - Email: guard.manjunath@securityagency.local")
    
    today = timezone.localdate()
    tomorrow = today + timedelta(days=1)
    
    for duty_date in [today, tomorrow]:
        # Create or update slot
        slot, _ = PostSlot.objects.update_or_create(
            site=site,
            shift=shift,
            post_type=post_type,
            deployment_date=duty_date,
            slot_sequence=1,
            defaults={
                'company_id': guard.company_id,
                'slot_status': 'filled'
            }
        )
        
        # Now window covering right now so guard can check in at any time
        now_dt = timezone.now()
        start_dt = now_dt - timedelta(hours=2)
        end_dt = now_dt + timedelta(hours=10)
        
        assignment, created = RosterAssignment.objects.update_or_create(
            slot=slot,
            employee=guard,
            deployment_date=duty_date,
            defaults={
                'company_id': guard.company_id,
                'site': site,
                'shift': shift,
                'post_type': post_type,
                'start_time': start_dt,
                'end_time': end_dt,
                'status': 'acknowledged',
                'assignment_type': 'regular'
            }
        )
        action = "Created" if created else "Updated"
        print(f"✓ {action} Duty Assignment for {duty_date}:")
        print(f"   Assignment ID: {assignment.assignment_id}")
        print(f"   Shift Timing: {start_dt.strftime('%H:%M')} to {end_dt.strftime('%H:%M')} (Active Now)")
        print(f"   Status: {assignment.status}")

if __name__ == '__main__':
    main()
