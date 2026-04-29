import os
import sys
import django
from django.core.management import execute_from_command_line
from django.conf import settings

def run_migrations():
    print("Running migrations...")
    execute_from_command_line(['manage.py', 'migrate'])

def create_superuser():
    print("Checking for superuser...")
    from django.contrib.auth import get_user_model
    User = get_user_model()
    if not User.objects.filter(username='admin').exists():
        print("Creating superuser 'admin'...")
        User.objects.create_superuser('admin', 'admin@example.com', 'admin')
    else:
        print("Superuser 'admin' already exists.")

def run_server():
    print("Starting server...")
    execute_from_command_line(['manage.py', 'runserver', '0.0.0.0:8000'])

if __name__ == '__main__':
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'project.settings')
    try:
        django.setup()
    except Exception as e:
        print(f"Error setting up Django: {e}")
        sys.exit(1)
    
    run_migrations()
    create_superuser()
    
    print("Loading courses data...")
    execute_from_command_line(['manage.py', 'load_courses'])
    
    run_server()
