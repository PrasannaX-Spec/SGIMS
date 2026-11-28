import uuid
from datetime import date, datetime, timedelta
from django.test import TestCase
from django.utils import timezone
from django.contrib.auth.hashers import make_password
from rest_framework.test import APIClient
from rest_framework import status

from foundation.models import Company, User, ScopeGrant
from master_data.models import Client, ClientSite, SiteSupervisorAssignment, PostType
from guard_management.models import Employee
from deployment_roster.models import SiteShift, RosterAssignment, PostSlot
from attendance.models import AttendanceRecord
from panic_escalation.models import PanicAlert
from incident_management.models import IncidentCategory, Incident, GuardRequestType, GuardRequest
from client_portal.models import ClientUserSiteAccess, ClientPortalConfiguration


class AllRolesWorkingE2ETest(TestCase):
    """
    End-to-End Test Suite verifying complete project functionality across all 4 user roles:
    1. ADMIN (Global administrative operations, master data, monitoring, reporting)
    2. SUPERVISOR (Site operations, scoped live monitoring, panic quick resolve, attendance inspection)
    3. GUARD (Mobile operations, GPS check-in/out, panic toggle on/off, incident reporting)
    4. CLIENT (Client portal, authorized assigned sites, assigned guards, privacy protections)
    """

    def setUp(self):
        self.api = APIClient()

        # 1. Company
        self.company = Company.objects.create(
            legal_name="Apex Security Karnataka Ltd",
            trade_name="Apex Security",
            pan="ABCDE1234F",
            gstin="29ABCDE1234F1Z5",
            state_code="KA",
            is_active=True
        )

        self.other_company = Company.objects.create(
            legal_name="Other Security Agency Ltd",
            trade_name="Other Security",
            pan="XYZAB9876C",
            gstin="29XYZAB9876C1Z1",
            state_code="KA",
            is_active=True
        )

        # 2. Client Organizations
        self.client_org = Client.objects.create(
            company_id=self.company.company_id,
            legal_name="Infosys Technologies Electronic City",
            client_code="INFY-BLR",
            status="active"
        )

        self.other_client_org = Client.objects.create(
            company_id=self.company.company_id,
            legal_name="Wipro Sarjapur Campus",
            client_code="WIPRO-BLR",
            status="active"
        )

        # 3. Security Sites
        self.site_a = ClientSite.objects.create(
            client=self.client_org,
            site_code="SITE-INFY-T1",
            site_name="Infosys Tower 1 Campus",
            operational_status="active",
            latitude=12.8450,
            longitude=77.6630,
            geofence_radius_m=150
        )

        self.site_b = ClientSite.objects.create(
            client=self.client_org,
            site_code="SITE-INFY-G2",
            site_name="Infosys Gate 2 Logistics",
            operational_status="active",
            latitude=12.8470,
            longitude=77.6650,
            geofence_radius_m=100
        )

        self.other_site = ClientSite.objects.create(
            client=self.other_client_org,
            site_code="SITE-WIPRO-HQ",
            site_name="Wipro HQ Campus",
            operational_status="active",
            latitude=12.9100,
            longitude=77.6850,
            geofence_radius_m=200
        )

        # 4. Post Types & Shifts
        self.post_type = PostType.objects.create(
            company_id=self.company.company_id,
            code="ARMED-GUARD",
            name="Armed Security Guard"
        )

        self.shift_morning = SiteShift.objects.create(
            site=self.site_a,
            shift_code="S-MORN",
            shift_name="Morning Shift",
            start_time="06:00:00",
            end_time="14:00:00",
            duration_minutes=480,
            is_active=True
        )

        # 5. Guard Employee Record
        self.guard_emp = Employee.objects.create(
            company_id=self.company.company_id,
            employee_code="SEC-GRD-101",
            first_name="Basavaraj",
            last_name="Koppal",
            phone="+919876543201",
            address={"permanent": "123 HSR Layout, Sector 2, Bengaluru"},
            date_joined=date.today(),
            designation="Security Officer",
            employment_status="active",
            lifecycle_status="active"
        )

        # 6. Users for Each Role
        # Role 1: ADMIN
        self.admin_user = User.objects.create(
            company=self.company,
            email="admin@apexsecurity.com",
            full_name="Executive Administrator",
            role="ADMIN",
            phone="+919870000001",
            password_hash=make_password("AdminPass123!"),
            status="ACTIVE",
            must_change_password=False
        )
        ScopeGrant.objects.create(
            company=self.company,
            user=self.admin_user,
            scope_type="ALL",
            effective_from=date.today()
        )

        # Role 2: SUPERVISOR
        self.supervisor_user = User.objects.create(
            company=self.company,
            email="supervisor.blr@apexsecurity.com",
            full_name="Venkatesh Rao (Supervisor)",
            role="SUPERVISOR",
            phone="+919870000002",
            password_hash=make_password("SuperPass123!"),
            status="ACTIVE",
            must_change_password=False
        )
        ScopeGrant.objects.create(
            company=self.company,
            user=self.supervisor_user,
            scope_type="SITE",
            target_id=self.site_a.site_id,
            effective_from=date.today()
        )
        # Assign Supervisor to Site A only
        SiteSupervisorAssignment.objects.create(
            site=self.site_a,
            supervisor_user_id=self.supervisor_user.user_id,
            role_type="primary",
            effective_from=timezone.now(),
            is_active=True
        )

        # Role 3: GUARD
        self.guard_user = User.objects.create(
            company=self.company,
            email="guard.koppal@apexsecurity.com",
            full_name="Basavaraj Koppal",
            role="GUARD",
            phone=self.guard_emp.phone,
            password_hash=make_password("GuardPass123!"),
            guard_profile_id=self.guard_emp.employee_id,
            status="ACTIVE",
            must_change_password=False
        )
        ScopeGrant.objects.create(
            company=self.company,
            user=self.guard_user,
            scope_type="OWN_PROFILE",
            effective_from=date.today()
        )

        # Role 4: CLIENT
        self.client_user = User.objects.create(
            company=self.company,
            client_company_id=self.client_org.client_id,
            email="manager@infosys.com",
            full_name="Pradeep Kumar (Infosys FM)",
            role="CLIENT",
            phone="+919870000004",
            password_hash=make_password("ClientPass123!"),
            status="ACTIVE",
            must_change_password=False
        )
        ScopeGrant.objects.create(
            company=self.company,
            user=self.client_user,
            scope_type="SITE",
            target_id=self.site_a.site_id,
            effective_from=date.today()
        )

        # Roster Slot and Assignment for Guard at Site A today
        self.slot = PostSlot.objects.create(
            company_id=self.company.company_id,
            site=self.site_a,
            post_type=self.post_type,
            shift=self.shift_morning,
            deployment_date=date.today(),
            slot_sequence=1
        )
        self.assignment = RosterAssignment.objects.create(
            company_id=self.company.company_id,
            site=self.site_a,
            slot=self.slot,
            post_type=self.post_type,
            employee=self.guard_emp,
            shift=self.shift_morning,
            deployment_date=date.today(),
            start_time=timezone.now(),
            end_time=timezone.now() + timedelta(hours=8),
            status="scheduled",
            assignment_type="regular"
        )

    # =========================================================================
    # ROLE 1: ADMIN ROLE TESTS
    # =========================================================================

    def test_01_admin_authentication_and_core_endpoints(self):
        """ADMIN: Authenticate and access core administrative endpoints."""
        self.api.force_authenticate(user=self.admin_user)

        # 1. Access Users List
        res_users = self.api.get('/api/users/')
        self.assertEqual(res_users.status_code, status.HTTP_200_OK)
        user_emails = [u['email'] for u in res_users.data.get('results', res_users.data)]
        self.assertIn(self.admin_user.email, user_emails)

        # 2. Access Master Data - Clients
        res_clients = self.api.get('/api/master/clients/')
        self.assertEqual(res_clients.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res_clients.data), 1)

        # 3. Access Master Data - Sites
        res_sites = self.api.get('/api/master/sites/')
        self.assertEqual(res_sites.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res_sites.data), 2)

        # 4. Access Live Monitoring Status Board
        res_mon = self.api.get('/api/monitoring/status-board/')
        self.assertEqual(res_mon.status_code, status.HTTP_200_OK)

        # 5. Access Panic Alerts
        res_panic = self.api.get('/api/panic-escalation/alerts/active/')
        self.assertEqual(res_panic.status_code, status.HTTP_200_OK)

        # 6. Access Incidents Unified Inbox
        res_incidents = self.api.get('/api/incident-mgmt/inbox/')
        self.assertEqual(res_incidents.status_code, status.HTTP_200_OK)

        # 7. Access Attendance Records
        res_att = self.api.get(f'/api/attendance/records/?date={date.today().isoformat()}')
        self.assertEqual(res_att.status_code, status.HTTP_200_OK)

        # 8. Access Reports Catalogue
        res_reports = self.api.get('/api/reports/catalogue/')
        self.assertEqual(res_reports.status_code, status.HTTP_200_OK)

    # =========================================================================
    # ROLE 2: SUPERVISOR ROLE TESTS
    # =========================================================================

    def test_02_supervisor_scoped_monitoring_and_panic_resolution(self):
        """SUPERVISOR: Verify site-scoped live monitoring and 1-tap panic quick resolve."""
        self.api.force_authenticate(user=self.supervisor_user)

        # 1. Scoped Live Monitoring: Status board should only show assigned site
        res_mon = self.api.get(f'/api/monitoring/status-board/?site_id={self.site_a.site_id}')
        self.assertEqual(res_mon.status_code, status.HTTP_200_OK)

        # 2. Panic Active Alerts viewable by Supervisor
        res_panic = self.api.get('/api/panic-escalation/alerts/active/')
        self.assertEqual(res_panic.status_code, status.HTTP_200_OK)

        # 3. Trigger an alert for testing quick resolve
        active_alert = PanicAlert.objects.create(
            company_id=self.company.company_id,
            site=self.site_a,
            guard=self.guard_emp,
            alert_number=f"PANIC-{timezone.now().strftime('%Y%m%d%H%M%S')}",
            client_generated_id=f"sos-{datetime.now().timestamp()}",
            alert_status="TRIGGERED"
        )

        # 4. Supervisor executes 1-Tap Quick Resolve
        res_resolve = self.api.post(
            f'/api/panic-escalation/alerts/{active_alert.panic_alert_id}/quick-resolve/',
            {'explanation': 'Verified on site by supervisor; false alarm cleared.', 'outcome': 'RESOLVED'}
        )
        self.assertEqual(res_resolve.status_code, status.HTTP_200_OK)
        active_alert.refresh_from_db()
        self.assertEqual(active_alert.alert_status, 'CLOSED')

        # 5. Access Incidents Unified Inbox (Incidents & Guard Requests)
        res_inc = self.api.get('/api/incident-mgmt/inbox/?record_type=INCIDENT')
        self.assertEqual(res_inc.status_code, status.HTTP_200_OK)
        res_req = self.api.get('/api/incident-mgmt/inbox/?record_type=REQUEST')
        self.assertEqual(res_req.status_code, status.HTTP_200_OK)

        # 6. Access Attendance Records
        res_att = self.api.get(f'/api/attendance/records/?date={date.today().isoformat()}')
        self.assertEqual(res_att.status_code, status.HTTP_200_OK)

        # 7. Boundary Check: Supervisor CANNOT create company administrative users
        res_unauthorized = self.api.post('/api/users/', {
            'email': 'hacker@test.com',
            'role': 'ADMIN',
            'full_name': 'Hacker'
        })
        self.assertIn(res_unauthorized.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    # =========================================================================
    # ROLE 3: GUARD ROLE TESTS
    # =========================================================================

    def test_03_guard_checkin_checkout_panic_and_incident(self):
        """GUARD: Mobile check-in, panic toggle ON/OFF, and occurrence reporting."""
        self.api.force_authenticate(user=self.guard_user)

        # 1. Guard Check-In
        res_checkin = self.api.post('/api/attendance/check-in/', {
            'site_id': str(self.site_a.site_id),
            'assignment_id': str(self.assignment.assignment_id),
            'device_time': timezone.now().isoformat(),
            'latitude': 12.8450,
            'longitude': 77.6630,
            'gps_accuracy': 10.0,
            'photo_storage_key': 'attendance/photos/guard101.jpg'
        })
        self.assertEqual(res_checkin.status_code, status.HTTP_201_CREATED)
        att_record = AttendanceRecord.objects.filter(
            site=self.site_a,
            employee=self.guard_emp,
            duty_date=date.today()
        ).first()
        self.assertIsNotNone(att_record)
        self.assertIsNotNone(att_record.actual_check_in)

        # 2. Guard Toggles Panic Alert ON
        res_panic_on = self.api.post('/api/panic-escalation/alerts/toggle/', {
            'latitude': 12.8450,
            'longitude': 77.6630,
            'site_id': str(self.site_a.site_id),
            'device_time': timezone.now().isoformat()
        })
        self.assertEqual(res_panic_on.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res_panic_on.data.get('is_active'))
        alert_num = res_panic_on.data.get('alert', {}).get('alert_number')

        # 3. Guard Toggles Panic Alert OFF
        res_panic_off = self.api.post('/api/panic-escalation/alerts/toggle/')
        self.assertEqual(res_panic_off.status_code, status.HTTP_200_OK)
        self.assertFalse(res_panic_off.data.get('is_active'))

        # Verify alert was stood down / closed
        closed_alert = PanicAlert.objects.filter(alert_number=alert_num).first()
        self.assertEqual(closed_alert.alert_status, 'CLOSED')

        # 4. Guard Reports Incident
        category = IncidentCategory.objects.create(
            company_id=self.company.company_id,
            name="Suspicious Vehicle",
            code="SUSP-VEH"
        )
        res_incident = self.api.post('/api/incident-mgmt/incidents/', {
            'client_generated_id': str(uuid.uuid4()),
            'site_id': str(self.site_a.site_id),
            'category_id': str(category.category_id),
            'description': 'Unregistered vehicle parked outside north perimeter.',
            'suggested_severity': 'LOW',
            'occurred_at': timezone.now().isoformat(),
            'device_time': timezone.now().isoformat()
        })
        self.assertEqual(res_incident.status_code, status.HTTP_201_CREATED)

        # 5. Guard Check-Out
        res_checkout = self.api.post('/api/attendance/check-out/', {
            'capture_id': str(uuid.uuid4()),
            'attendance_id': str(att_record.attendance_id),
            'device_time': (timezone.now() + timedelta(hours=8)).isoformat(),
            'latitude': 12.8450,
            'longitude': 77.6630,
            'gps_accuracy': 10.0,
            'photo_storage_key': 'attendance/photos/checkout_guard101.jpg'
        })
        self.assertEqual(res_checkout.status_code, status.HTTP_200_OK)
        att_record.refresh_from_db()
        self.assertIsNotNone(att_record.actual_check_out)

        # 6. Boundary Check: Guard CANNOT access Admin reporting catalogue
        res_reports = self.api.get('/api/reports/catalogue/')
        self.assertIn(res_reports.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    # =========================================================================
    # ROLE 4: CLIENT ROLE TESTS
    # =========================================================================

    def test_04_client_portal_assigned_guards_and_privacy_safeguards(self):
        """CLIENT: Authorized sites, assigned guard visibility, privacy restrictions, and cross-client isolation."""
        self.api.force_authenticate(user=self.client_user)

        # 1. Client Dashboard Overview
        res_dash = self.api.get('/api/portal/dashboard/')
        self.assertEqual(res_dash.status_code, status.HTTP_200_OK)
        self.assertIn('summary', res_dash.data)
        self.assertIn('sites', res_dash.data)

        # 2. Client Permitted Sites List (only sees Site A and Site B belonging to Infosys)
        res_sites = self.api.get('/api/portal/sites/')
        self.assertEqual(res_sites.status_code, status.HTTP_200_OK)
        permitted_ids = [s['site_id'] for s in res_sites.data]
        self.assertIn(str(self.site_a.site_id), permitted_ids)
        self.assertIn(str(self.site_b.site_id), permitted_ids)
        self.assertNotIn(str(self.other_site.site_id), permitted_ids)

        # 3. Client views Assigned Guards on Site A
        res_dep = self.api.get(f'/api/portal/deployment/?site_id={self.site_a.site_id}')
        self.assertEqual(res_dep.status_code, status.HTTP_200_OK)
        self.assertEqual(res_dep.data['site_name'], self.site_a.site_name)
        guards_list = res_dep.data.get('current_shift_guards', [])
        self.assertGreaterEqual(len(guards_list), 1)

        guard_card = guards_list[0]
        # Verify required guard details are present
        self.assertEqual(guard_card['name'], self.guard_emp.full_name)
        self.assertEqual(guard_card['employee_code'], self.guard_emp.employee_code)
        self.assertIn('site_name', guard_card)
        self.assertIn('status_word', guard_card)
        self.assertIn('duty_date', guard_card)

        # STRICT PRIVACY VALIDATION: Client MUST NOT see guard's private telephone, home address, or GPS tracking coordinates!
        self.assertNotIn('phone', guard_card)
        self.assertNotIn('phone_number', guard_card)
        self.assertNotIn('permanent_address', guard_card)
        self.assertNotIn('current_address', guard_card)
        self.assertNotIn('latitude', guard_card)
        self.assertNotIn('longitude', guard_card)
        self.assertNotIn('gps_latitude', guard_card)
        self.assertNotIn('gps_longitude', guard_card)

        # 4. Verified Guard Safe Card endpoint also enforces strict sanitization
        res_safe_card = self.api.get(f'/api/portal/guards/{self.guard_emp.employee_id}/safe-card/')
        self.assertEqual(res_safe_card.status_code, status.HTTP_200_OK)
        self.assertNotIn('phone', res_safe_card.data)
        self.assertNotIn('permanent_address', res_safe_card.data)
        self.assertNotIn('latitude', res_safe_card.data)

        # 5. Access Attendance Today for Site A
        res_att = self.api.get(f'/api/portal/attendance/today/?site_id={self.site_a.site_id}')
        self.assertEqual(res_att.status_code, status.HTTP_200_OK)

        # 6. SCOPE ISOLATION CHECK: Client CANNOT access deployment of an unauthorized site (Wipro HQ)
        res_forbidden_site = self.api.get(f'/api/portal/deployment/?site_id={self.other_site.site_id}')
        self.assertEqual(res_forbidden_site.status_code, status.HTTP_403_FORBIDDEN)

        # 7. BOUNDARY CHECK: Client CANNOT access Admin live monitoring or user management
        res_admin_users = self.api.get('/api/users/')
        self.assertIn(res_admin_users.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])
        res_live_mon = self.api.get('/api/monitoring/status-board/')
        self.assertIn(res_live_mon.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])
