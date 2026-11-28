"""
Script to add:
- 2 Clients (Wipro Enterprises, Titan Company) with Sites and Client Users
- 2 Guards (Manjunath Gowda, Ramesh Nayak) with Employee Profiles, Roster Deployments, and Guard Users
- 1 Supervisor (Suresh Kumar) assigned to both sites with Supervisor User
"""
import os
import django
from datetime import date, timedelta
from django.utils import timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth.hashers import make_password
from foundation.models import Company, User, ScopeGrant
from master_data.models import Client, ClientSite, SiteSupervisorAssignment, PostType, SiteShift
from guard_management.models import Employee
from deployment_roster.models import PostSlot, RosterAssignment

def add_data():
    print("=" * 60)
    print("ADDING 2 CLIENTS, 2 GUARDS, AND 1 SUPERVISOR")
    print("=" * 60)

    # 1. Company
    company = Company.objects.first()
    if not company:
        company = Company.objects.create(
            legal_name="Karnataka Security Services Ltd",
            trade_name="Karnataka Security Services",
            country_code="IN",
            state_code="KA",
            time_zone="Asia/Kolkata",
            is_active=True
        )
    print(f"Using Company: {company.legal_name} ({company.company_id})")

    # 2. Shared PostType
    post_type, _ = PostType.objects.get_or_create(
        company_id=company.company_id,
        code="UNARMED-SEC",
        defaults={'name': "Standard Security Officer"}
    )

    today = date.today()

    # =========================================================================
    # 3. CLIENT 1: WIPRO ENTERPRISES LTD
    # =========================================================================
    wipro_client, _ = Client.objects.get_or_create(
        company_id=company.company_id,
        client_code="CLI-WIPRO-002",
        defaults={
            'legal_name': "Wipro Enterprises Ltd",
            'display_name': "Wipro Sarjapur Campus",
            'client_type': "corporate",
            'status': "active",
            'billing_email': "facilities.billing@wipro.com",
            'billing_phone': "+918028440011"
        }
    )

    wipro_site_hq, _ = ClientSite.objects.get_or_create(
        client=wipro_client,
        site_code="SITE-WIP-HQ",
        defaults={
            'site_name': "Wipro Corporate HQ (Sarjapur)",
            'operational_status': "active",
            'latitude': 12.9102,
            'longitude': 77.6854,
            'geofence_radius_m': 180
        }
    )

    wipro_site_ec, _ = ClientSite.objects.get_or_create(
        client=wipro_client,
        site_code="SITE-WIP-EC",
        defaults={
            'site_name': "Wipro Electronic City Campus",
            'operational_status': "active",
            'latitude': 12.8398,
            'longitude': 77.6775,
            'geofence_radius_m': 150
        }
    )

    wipro_shift, _ = SiteShift.objects.get_or_create(
        site=wipro_site_hq,
        shift_code="S-WIP-DAY",
        defaults={
            'shift_name': "Day Shift (08:00 - 16:00)",
            'start_time': "08:00:00",
            'end_time': "16:00:00",
            'duration_minutes': 480,
            'is_active': True
        }
    )

    wipro_client_user, _ = User.objects.get_or_create(
        email="client.wipro@securityagency.local",
        company=company,
        defaults={
            'client_company_id': wipro_client.client_id,
            'full_name': "Anand Deshmukh (Wipro Facilities Head)",
            'role': "CLIENT",
            'phone': "+919880001001",
            'password_hash': make_password("ClientPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    wipro_client_user.password_hash = make_password("ClientPass123!")
    wipro_client_user.client_company_id = wipro_client.client_id
    wipro_client_user.status = "ACTIVE"
    wipro_client_user.failed_attempts = 0
    wipro_client_user.locked_until = None
    wipro_client_user.save()
    ScopeGrant.objects.get_or_create(
        company=company,
        user=wipro_client_user,
        scope_type="SITE",
        target_id=wipro_site_hq.site_id,
        effective_from=today
    )
    print(f"✓ Client 1 Created: {wipro_client.legal_name} (User: client.wipro@securityagency.local)")

    # =========================================================================
    # 4. CLIENT 2: TITAN COMPANY LTD
    # =========================================================================
    titan_client, _ = Client.objects.get_or_create(
        company_id=company.company_id,
        client_code="CLI-TITAN-003",
        defaults={
            'legal_name': "Titan Company Ltd",
            'display_name': "Titan Integrity Campus",
            'client_type': "corporate",
            'status': "active",
            'billing_email': "corporate.sec@titan.co.in",
            'billing_phone': "+918067047000"
        }
    )

    titan_site_hq, _ = ClientSite.objects.get_or_create(
        client=titan_client,
        site_code="SITE-TITAN-HQ",
        defaults={
            'site_name': "Titan Corporate Integrity Campus (Electronic City)",
            'operational_status': "active",
            'latitude': 12.8360,
            'longitude': 77.6740,
            'geofence_radius_m': 160
        }
    )

    titan_site_mfg, _ = ClientSite.objects.get_or_create(
        client=titan_client,
        site_code="SITE-TITAN-MFG",
        defaults={
            'site_name': "Titan Manufacturing & Assembly Plant",
            'operational_status': "active",
            'latitude': 12.7420,
            'longitude': 77.8250,
            'geofence_radius_m': 200
        }
    )

    titan_shift, _ = SiteShift.objects.get_or_create(
        site=titan_site_hq,
        shift_code="S-TITAN-GEN",
        defaults={
            'shift_name': "General Shift (09:00 - 17:00)",
            'start_time': "09:00:00",
            'end_time': "17:00:00",
            'duration_minutes': 480,
            'is_active': True
        }
    )

    titan_client_user, _ = User.objects.get_or_create(
        email="client.titan@securityagency.local",
        company=company,
        defaults={
            'client_company_id': titan_client.client_id,
            'full_name': "Rajeshwar Rao (Titan Security Manager)",
            'role': "CLIENT",
            'phone': "+919880001002",
            'password_hash': make_password("ClientPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    titan_client_user.password_hash = make_password("ClientPass123!")
    titan_client_user.client_company_id = titan_client.client_id
    titan_client_user.status = "ACTIVE"
    titan_client_user.failed_attempts = 0
    titan_client_user.locked_until = None
    titan_client_user.save()
    ScopeGrant.objects.get_or_create(
        company=company,
        user=titan_client_user,
        scope_type="SITE",
        target_id=titan_site_hq.site_id,
        effective_from=today
    )
    print(f"✓ Client 2 Created: {titan_client.legal_name} (User: client.titan@securityagency.local)")

    # =========================================================================
    # 5. GUARD 1: MANJUNATH GOWDA (Assigned to Wipro Corporate HQ)
    # =========================================================================
    guard_emp_1, _ = Employee.objects.get_or_create(
        company_id=company.company_id,
        employee_code="SEC-GRD-002",
        defaults={
            'first_name': "Manjunath",
            'last_name': "Gowda",
            'phone': "+919876543211",
            'address': {'permanent': "45 HSR Layout, Sector 3, Bengaluru"},
            'date_joined': date(2025, 3, 1),
            'designation': "Security Officer",
            'employment_status': "active",
            'lifecycle_status': "active"
        }
    )

    wipro_slot, _ = PostSlot.objects.get_or_create(
        site=wipro_site_hq,
        shift=wipro_shift,
        post_type=post_type,
        deployment_date=today,
        slot_sequence=1,
        defaults={
            'company_id': company.company_id,
            'slot_status': "filled"
        }
    )

    RosterAssignment.objects.get_or_create(
        slot=wipro_slot,
        employee=guard_emp_1,
        deployment_date=today,
        defaults={
            'company_id': company.company_id,
            'site': wipro_site_hq,
            'shift': wipro_shift,
            'post_type': post_type,
            'start_time': timezone.now(),
            'end_time': timezone.now() + timedelta(hours=8),
            'status': "scheduled",
            'assignment_type': "regular"
        }
    )

    guard_user_1, _ = User.objects.get_or_create(
        email="guard.manjunath@securityagency.local",
        company=company,
        defaults={
            'guard_profile_id': guard_emp_1.employee_id,
            'full_name': "Manjunath Gowda (Security Guard)",
            'role': "GUARD",
            'phone': guard_emp_1.phone,
            'password_hash': make_password("GuardPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    guard_user_1.password_hash = make_password("GuardPass123!")
    guard_user_1.guard_profile_id = guard_emp_1.employee_id
    guard_user_1.status = "ACTIVE"
    guard_user_1.failed_attempts = 0
    guard_user_1.locked_until = None
    guard_user_1.save()
    ScopeGrant.objects.get_or_create(company=company, user=guard_user_1, scope_type="OWN_PROFILE", effective_from=today)
    print(f"✓ Guard 1 Created: {guard_emp_1.full_name} -> Assigned to {wipro_site_hq.site_name} (User: guard.manjunath@securityagency.local)")

    # =========================================================================
    # 6. GUARD 2: RAMESH NAYAK (Assigned to Titan Integrity Campus)
    # =========================================================================
    guard_emp_2, _ = Employee.objects.get_or_create(
        company_id=company.company_id,
        employee_code="SEC-GRD-003",
        defaults={
            'first_name': "Ramesh",
            'last_name': "Nayak",
            'phone': "+919876543212",
            'address': {'permanent': "78 Electronic City Phase 1, Bengaluru"},
            'date_joined': date(2025, 4, 15),
            'designation': "Patrol Officer",
            'employment_status': "active",
            'lifecycle_status': "active"
        }
    )

    titan_slot, _ = PostSlot.objects.get_or_create(
        site=titan_site_hq,
        shift=titan_shift,
        post_type=post_type,
        deployment_date=today,
        slot_sequence=1,
        defaults={
            'company_id': company.company_id,
            'slot_status': "filled"
        }
    )

    RosterAssignment.objects.get_or_create(
        slot=titan_slot,
        employee=guard_emp_2,
        deployment_date=today,
        defaults={
            'company_id': company.company_id,
            'site': titan_site_hq,
            'shift': titan_shift,
            'post_type': post_type,
            'start_time': timezone.now(),
            'end_time': timezone.now() + timedelta(hours=8),
            'status': "scheduled",
            'assignment_type': "regular"
        }
    )

    guard_user_2, _ = User.objects.get_or_create(
        email="guard.ramesh@securityagency.local",
        company=company,
        defaults={
            'guard_profile_id': guard_emp_2.employee_id,
            'full_name': "Ramesh Nayak (Patrol Guard)",
            'role': "GUARD",
            'phone': guard_emp_2.phone,
            'password_hash': make_password("GuardPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    guard_user_2.password_hash = make_password("GuardPass123!")
    guard_user_2.guard_profile_id = guard_emp_2.employee_id
    guard_user_2.status = "ACTIVE"
    guard_user_2.failed_attempts = 0
    guard_user_2.locked_until = None
    guard_user_2.save()
    ScopeGrant.objects.get_or_create(company=company, user=guard_user_2, scope_type="OWN_PROFILE", effective_from=today)
    print(f"✓ Guard 2 Created: {guard_emp_2.full_name} -> Assigned to {titan_site_hq.site_name} (User: guard.ramesh@securityagency.local)")

    # =========================================================================
    # 7. SUPERVISOR: SURESH KUMAR (Oversees Wipro HQ and Titan Integrity Campus)
    # =========================================================================
    sup_emp, _ = Employee.objects.get_or_create(
        company_id=company.company_id,
        employee_code="SEC-SUP-002",
        defaults={
            'first_name': "Suresh",
            'last_name': "Kumar",
            'phone': "+919870000005",
            'address': {'permanent': "12 Koramangala 4th Block, Bengaluru"},
            'date_joined': date(2024, 6, 1),
            'designation': "Field Area Supervisor",
            'employment_status': "active",
            'lifecycle_status': "active"
        }
    )

    supervisor_user, _ = User.objects.get_or_create(
        email="supervisor.suresh@securityagency.local",
        company=company,
        defaults={
            'full_name': "Suresh Kumar (Area Supervisor)",
            'role': "SUPERVISOR",
            'phone': sup_emp.phone,
            'password_hash': make_password("SuperPass123!"),
            'status': "ACTIVE",
            'must_change_password': False
        }
    )
    supervisor_user.password_hash = make_password("SuperPass123!")
    supervisor_user.status = "ACTIVE"
    supervisor_user.failed_attempts = 0
    supervisor_user.locked_until = None
    supervisor_user.save()

    # Scope grants for supervisor to both sites
    ScopeGrant.objects.get_or_create(
        company=company,
        user=supervisor_user,
        scope_type="SITE",
        target_id=wipro_site_hq.site_id,
        effective_from=today
    )
    ScopeGrant.objects.get_or_create(
        company=company,
        user=supervisor_user,
        scope_type="SITE",
        target_id=titan_site_hq.site_id,
        effective_from=today
    )

    # Site Supervisor Assignments
    SiteSupervisorAssignment.objects.get_or_create(
        site=wipro_site_hq,
        supervisor_user_id=supervisor_user.user_id,
        defaults={'role_type': "primary", 'effective_from': timezone.now(), 'is_active': True}
    )
    SiteSupervisorAssignment.objects.get_or_create(
        site=titan_site_hq,
        supervisor_user_id=supervisor_user.user_id,
        defaults={'role_type': "primary", 'effective_from': timezone.now(), 'is_active': True}
    )
    print(f"✓ Supervisor Created: {sup_emp.full_name} -> Assigned to Wipro HQ & Titan HQ (User: supervisor.suresh@securityagency.local)")

    print("\n" + "=" * 60)
    print("ALL DATA ADDED SUCCESSFULLY!")
    print("=" * 60)

if __name__ == '__main__':
    add_data()
