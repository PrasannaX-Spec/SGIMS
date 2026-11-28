import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from rest_framework.test import APIClient
from foundation.models import User

client = APIClient()

credentials = [
    ('admin@securityagency.local', 'AdminPass123!', 'ADMIN'),
    ('supervisor.suresh@securityagency.local', 'SuperPass123!', 'SUPERVISOR'),
    ('client.wipro@securityagency.local', 'ClientPass123!', 'CLIENT'),
    ('client.titan@securityagency.local', 'ClientPass123!', 'CLIENT'),
    ('guard.manjunath@securityagency.local', 'GuardPass123!', 'GUARD'),
    ('guard.ramesh@securityagency.local', 'GuardPass123!', 'GUARD'),
]

print("=" * 60)
print("TESTING AUTHENTICATION FOR ALL 6 ACTIVE USERS")
print("=" * 60)

for email, pwd, expected_role in credentials:
    res = client.post('/api/auth/sign-in/', {
        'identifier': email,
        'password': pwd,
        'platform': 'WEB'
    }, format='json')
    if res.status_code == 200:
        user_info = res.data.get('user', {})
        print(f"✓ [200 OK] {email} -> Role: {user_info.get('role')} (ID: {user_info.get('user_id')})")
    else:
        print(f"✗ [{res.status_code}] {email} -> Error: {res.data}")
