import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from rest_framework.test import APIClient

def test_client_portal(email, pwd, client_name):
    client = APIClient()
    # Sign in
    res = client.post('/api/auth/sign-in/', {
        'identifier': email,
        'password': pwd,
        'platform': 'WEB'
    }, format='json')
    assert res.status_code == 200, f"Sign in failed for {email}: {res.data}"

    # 1. Assigned sites
    sites_res = client.get('/api/portal/sites/')
    assert sites_res.status_code == 200, f"Sites fetch failed: {sites_res.data}"
    sites = sites_res.data.get('results', sites_res.data) if isinstance(sites_res.data, dict) else sites_res.data
    print(f"\n[{client_name}] Accessible Sites: {len(sites)}")
    for s in sites:
        site_id = s.get('site_id')
        site_name = s.get('site_name')
        print(f"  - Site: {site_name} ({site_id})")
        # 2. Get assigned guards via deployment endpoint
        guards_res = client.get(f'/api/portal/deployment/?site_id={site_id}')
        assert guards_res.status_code == 200, f"Guards fetch failed: {guards_res.data}"
        current_guards = guards_res.data.get('current_shift_guards', [])
        next_guards = guards_res.data.get('next_shift_guards', [])
        all_guards = current_guards + next_guards
        print(f"    Assigned Guards ({len(all_guards)}):")
        for g in all_guards:
            print(f"      * Guard: {g.get('name')} | ID: {g.get('guard_id')} | Shift: {g.get('shift')} | Status: {g.get('status')} | Duty Date: {g.get('duty_date')}")

print("=" * 60)
print("TESTING CLIENT PORTAL SITES & ASSIGNED GUARDS")
print("=" * 60)

test_client_portal('client.wipro@securityagency.local', 'ClientPass123!', 'Wipro Enterprises')
test_client_portal('client.titan@securityagency.local', 'ClientPass123!', 'Titan Company')
