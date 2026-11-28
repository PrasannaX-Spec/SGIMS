"""
Seed demo accounts and test data for all roles:
- ADMIN: admin@securityagency.local / AdminPass123!
- SUPERVISOR: supervisor@securityagency.local / SuperPass123!
- CLIENT: client@securityagency.local / ClientPass123!
- GUARD: guard@securityagency.local / GuardPass123!
"""
import os
import django
from datetime import date, datetime, timedelta
from django.utils import timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth.hashers import make_password
from foundation.models import Company, User, ScopeGrant
from master_data.models import Client, ClientSite, SiteSupervisorAssignment, PostType, SiteShift
from guard_management.models import Employee
from deployment_roster.models import PostSlot, RosterAssignment
from client_portal.models import ClientUserSiteAccess

def seed():
    print("Seeding demo accounts for all roles...")

    # 1. Company
    company, _ = Company.objects.get_or_create(
        legal_name="Karnataka Security Services Ltd",
        defaults={
            'trade_name': "Karnataka Security Services",
            'country_code': "IN",
            'state_code': "KA",
            'time_zone': "Asia/Kolkata",
            'is_active': True
        }
    )

    # 2. Client Organization
    client_org, _ = Client.objects.get_or_create(
        company_id=company.company_id,
        client_code="CLI-INFY-001",
        defaults={
            'legal_name': "Infosys Technologies Ltd",
            'display_name': "Infosys EC Campus",
            'client_type': "corporate",
            'status': "active",
            'billing_email': "fm.billing@infosys.com",
            'billing_phone': "+918028520261"
        }
    )

    # 3. Client Sites
    site_a, _ = ClientSite.objects.get_or_create(
        client=client_org,
        site_code="SITE-EC-PH1",
        defaults={
            'site_name': "Infosys Phase 1 Tech Park",
            'operational_status': "active",
            'latitude': 12.8452,
            'longitude': 77.6632,
            'geofence_radius_m': 150
        }
    )

    site_b, _ = ClientSite.objects.get_or_create(
        client=client_org,
        site_code="SITE-MYS-01",
        defaults={
            'site_name': "Infosys Mysore Development Center",
            'operational_status': "active",
            'latitude': 12.3550,
            'longitude': 76.5980,
            'geofence_radius_m': 200
        }
    )

    # 4. Post Type and Shift
    post_type, _ = PostType.objects.get_or_create(
        company_id=company.company_id,
        code="UNARMED-SEC",
        defaults={'name': "Standard Security Officer"}
    )

    shift, _ = SiteShift.objects.get_or_create(
        site=site_a,
        shift_code="S-MORN-EC",
        defaults={
            'shift_name': "Morning Shift",
            'start_time': "06:00:00",
            'end_time': "14:00:00",
            'duration_minutes': 480,
            'is_active': True
        }
    )

    # 5. Guard Employee
    guard_emp, _ = Employee.objects.get_or_create(
        company_id=company.company_id,
        employee_code="SEC-GRD-001",
        defaults={
            'first_name': "Basavaraj",
            'last_name': "Koppal",
            'phone': "+919876543210",
            'address': {'permanent': "123 Electronic City, Bengaluru"},
            'date_joined': date.today(),
            'designation': "Security Officer",
            'employment_status': "active",
            'lifecycle_status': "active"
        }
    )

    # 6. PostSlot and Roster Assignment for today
    today = date.today()
    slot, _ = PostSlot.objects.get_or_create(
        site=site_a,
        shift=shift,
        post_type=post_type,
        deployment_date=today,
        slot_sequence=1,
        defaults={
            'company_id': company.company_id,
            'slot_status': "filled"
        }
    )

    RosterAssignment.objects.get_or_create(
        slot=slot,
        employee=guard_emp,
        deployment_date=today,
        defaults={
            'company_id': company.company_id,
            'site': site_a,
            'shift': shift,
            'post_type': post_type,
            'start_time': timezone.now(),
            'end_time': timezone.now() + timedelta(hours=8),
            'status': "scheduled",
            'assignment_type': "regular"
        }
    )

    # 7. Users for all 4 roles
    # ADMIN
    admin_user, _ = User.objects.get_or_create(
        email="admin@securityagency.local",
        company=company,
        defaults={
            'full_name': "System Administrator",
            'role': "ADMIN",
            'password_hash': make_password("AdminPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    admin_user.password_hash = make_password("AdminPass123!")
    admin_user.status = "ACTIVE"
    admin_user.failed_attempts = 0
    admin_user.locked_until = None
    admin_user.save()
    ScopeGrant.objects.get_or_create(company=company, user=admin_user, scope_type="ALL", effective_from="2020-01-01")

    # SUPERVISOR
    super_user, _ = User.objects.get_or_create(
        email="supervisor@securityagency.local",
        company=company,
        defaults={
            'full_name': "Venkatesh Rao (Supervisor)",
            'role': "SUPERVISOR",
            'phone': "+919870000002",
            'password_hash': make_password("SuperPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    super_user.password_hash = make_password("SuperPass123!")
    super_user.status = "ACTIVE"
    super_user.failed_attempts = 0
    super_user.locked_until = None
    super_user.save()
    ScopeGrant.objects.get_or_create(company=company, user=super_user, scope_type="SITE", target_id=site_a.site_id, effective_from=today)
    SiteSupervisorAssignment.objects.get_or_create(
        site=site_a,
        supervisor_user_id=super_user.user_id,
        defaults={'role_type': "primary", 'effective_from': timezone.now(), 'is_active': True}
    )

    # CLIENT
    client_user, _ = User.objects.get_or_create(
        email="client@securityagency.local",
        company=company,
        defaults={
            'client_company_id': client_org.client_id,
            'full_name': "Pradeep Kumar (Client Facility Manager)",
            'role': "CLIENT",
            'phone': "+919870000003",
            'password_hash': make_password("ClientPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    client_user.password_hash = make_password("ClientPass123!")
    client_user.client_company_id = client_org.client_id
    client_user.status = "ACTIVE"
    client_user.failed_attempts = 0
    client_user.locked_until = None
    client_user.save()
    ScopeGrant.objects.get_or_create(company=company, user=client_user, scope_type="SITE", target_id=site_a.site_id, effective_from=today)

    # GUARD
    guard_user, _ = User.objects.get_or_create(
        email="guard@securityagency.local",
        company=company,
        defaults={
            'guard_profile_id': guard_emp.employee_id,
            'full_name': "Basavaraj Koppal (Security Guard)",
            'role': "GUARD",
            'phone': guard_emp.phone,
            'password_hash': make_password("GuardPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    guard_user.password_hash = make_password("GuardPass123!")
    guard_user.guard_profile_id = guard_emp.employee_id
    guard_user.status = "ACTIVE"
    guard_user.failed_attempts = 0
    guard_user.locked_until = None
    guard_user.save()
    ScopeGrant.objects.get_or_create(company=company, user=guard_user, scope_type="OWN_PROFILE", effective_from=today)

    print("\n==================================================================")
    print("Demo Accounts Seeded Successfully!")
    print("==================================================================")
    print("1. ADMIN:")
    print("   Email:    admin@securityagency.local")
    print("   Password: AdminPass123!")
    print("2. SUPERVISOR:")
    print("   Email:    supervisor@securityagency.local")
    print("   Password: SuperPass123!")
    print("3. CLIENT:")
    print("   Email:    client@securityagency.local")
    print("   Password: ClientPass123!")
    print("4. GUARD:")
    print("   Email:    guard@securityagency.local")
    print("   Password: GuardPass123!")
    print("==================================================================")

if __name__ == '__main__':
    seed()
