import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from django.db import connection, transaction
from foundation.models import User
from master_data.models import Client
from guard_management.models import Employee
from panic_escalation.models import PanicAlert
from incident_management.models import Incident

def delete_site(site):
    site_attrs = [
        'roster_assignments', 'post_slots', 'shifts', 'geofences',
        'supervisor_assignments', 'manpower_requirements', 'agreements',
        'billing_rates', 'service_requests', 'rosters', 'shift_swaps',
        'attendance_periods', 'attendance_records', 'regularisations',
        'handovers', 'monitoring_duties', 'monitoring_statuses',
        'monitoring_alerts', 'outage_groups', 'incidents',
        'incidentcontext_set', 'incidentclientversion_set',
        'guard_requests', 'tickets', 'panic_alerts', 'panic_config',
        'client_access_grants'
    ]
    for attr in site_attrs:
        rel = getattr(site, attr, None)
        if rel is not None:
            try:
                rel.all().delete()
            except Exception as e:
                pass
    site.delete()

def delete_client(client):
    print(f"Purging old client: {client.display_name} ({client.client_code})")
    for site in list(client.sites.all()):
        delete_site(site)
    client_attrs = [
        'contacts', 'agreements', 'billing_rates', 'service_requests',
        'quotations', 'incident_shares', 'tickets', 'announcements'
    ]
    for attr in client_attrs:
        rel = getattr(client, attr, None)
        if rel is not None:
            try:
                rel.all().delete()
            except Exception as e:
                pass
    if hasattr(client, 'portal_configuration'):
        try:
            client.portal_configuration.delete()
        except Exception:
            pass
    client.delete()

def delete_user(user):
    print(f"Purging user: {user.email}")
    user_attrs = [
        'scope_grants', 'sessions', 'bound_devices', 'device_change_requests',
        'login_attempts', 'one_time_tokens', 'notifications', 'push_tokens',
        'notification_preference', 'consent_records', 'closed_periods',
        'reopened_periods', 'attendance_revisions', 'reviewed_regularisations',
        'attendance_approvals', 'period_exceptions', 'alertrule_set',
        'acknowledged_alerts', 'resolved_alerts', 'sent_pings',
        'trackingconfiguration_set', 'supervised_incidents', 'reviewed_incidents',
        'incidentcontext_set', 'incidentattachment_set', 'incidentaddendum_set',
        'incidenttimeline_set', 'assigned_incident_tasks', 'created_incident_tasks',
        'incidentclientversion_set', 'guardrequest_set', 'cost_approved_requests',
        'guardrequestreply_set', 'assigned_client_tickets', 'clientticketmessage_set',
        'panicrecipient_set', 'panicacknowledgement_set', 'panicresponderaction_set',
        'panicfalsealarmreport_set', 'panicresolution_set', 'reviewed_panic_resolutions',
        'paniceventtimeline_set', 'panictestdrill_set', 'panicwelfarefollowup_set',
        'site_access_restrictions', 'notification_preferences', 'document_downloads',
        'portal_events', 'supervisor_assignments'
    ]
    for attr in user_attrs:
        rel = getattr(user, attr, None)
        if rel is not None:
            try:
                rel.all().delete()
            except Exception as e:
                pass
    user.delete()

def delete_employee(emp):
    print(f"Purging employee: {emp.employee_code} ({emp.first_name} {emp.last_name})")
    emp_attrs = [
        'documents', 'trainings', 'checks', 'leaves', 'status_history',
        'disciplinary_records', 'id_cards', 'change_requests',
        'roster_assignments', 'swap_requests_made', 'swap_requests_received',
        'duty_acknowledgements', 'reliever_memberships', 'attendance_records',
        'attendance_captures', 'regularisations', 'manual_counters',
        'monitoring_duties', 'location_points', 'heartbeats',
        'monitoring_statuses', 'monitoring_status_histories',
        'monitoring_alerts', 'supervisor_pings', 'reported_incidents',
        'incidentcontext_set', 'submitted_requests', 'client_complaints',
        'panic_alerts', 'panicfalsealarmreport', 'panic_readiness'
    ]
    for attr in emp_attrs:
        rel = getattr(emp, attr, None)
        if rel is not None:
            try:
                if hasattr(rel, 'all'):
                    rel.all().delete()
                else:
                    rel.delete()
            except Exception as e:
                pass
    emp.delete()

def cleanup():
    print("=" * 60)
    print("PURGING OLD PANICS, INCIDENTS, AND LEGACY TEST DATA")
    print("=" * 60)

    with connection.cursor() as cursor:
        cursor.execute("SET session_replication_role = 'replica';")

    try:
        with transaction.atomic():
            # 1. Delete all Panic Alerts
            panic_count = PanicAlert.objects.count()
            print(f"Deleting {panic_count} PanicAlerts...")
            PanicAlert.objects.all().delete()
            print(f"Panic alerts remaining: {PanicAlert.objects.count()}")

            # 2. Delete all Incidents
            inc_count = Incident.objects.count()
            print(f"Deleting {inc_count} Incidents...")
            Incident.objects.all().delete()
            print(f"Incidents remaining: {Incident.objects.count()}")

            # 3. Purge old client 'CLI-INFY-001'
            for c in Client.objects.filter(client_code='CLI-INFY-001'):
                delete_client(c)

            # 4. Purge old guard employee 'SEC-GRD-001'
            for g in Employee.objects.filter(employee_code='SEC-GRD-001'):
                delete_employee(g)

            # 5. Purge old supervisor Venkatesh Rao if user supervisor@securityagency.local exists
            for u in User.objects.filter(email='supervisor@securityagency.local'):
                delete_user(u)

            # 6. Purge old client user client@securityagency.local
            for u in User.objects.filter(email='client@securityagency.local'):
                delete_user(u)

            # 7. Purge old guard user guard@securityagency.local if still exists
            for u in User.objects.filter(email='guard@securityagency.local'):
                delete_user(u)

        print("=" * 60)
        print("CLEANUP COMPLETED SUCCESSFULLY")
        print("=" * 60)
    finally:
        with connection.cursor() as cursor:
            cursor.execute("SET session_replication_role = 'origin';")

if __name__ == '__main__':
    cleanup()
