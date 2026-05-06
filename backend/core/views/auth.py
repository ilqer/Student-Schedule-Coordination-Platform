import json
import re

from django.contrib.auth.hashers import check_password, make_password
from django.db import connection, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods


VALID_EMAIL_DOMAINS = {'bilkent.edu.tr', 'ug.bilkent.edu.tr', 'alumni.bilkent.edu.tr'}
STUDENT_ID_PATTERN = re.compile(r'^\d{8}$')


def _json_body(request):
    if not request.body:
        return {}
    try:
        return json.loads(request.body)
    except json.JSONDecodeError:
        return None


@csrf_exempt
@require_http_methods(['POST'])
def register_student(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = (payload.get('student_id') or payload.get('studentId') or '').strip()
    email = (payload.get('email') or '').strip().lower()
    name = (payload.get('name') or '').strip()
    password = payload.get('password') or ''

    if not student_id or not email or not name or not password:
        return JsonResponse({'error': 'student_id, email, name, and password are required.'}, status=400)

    if len(name) < 3 or len(name) > 18:
        return JsonResponse({'error': 'Name must be between 3 and 18 characters.'}, status=400)

    if len(password) < 6 or len(password) > 18:
        return JsonResponse({'error': 'Password must be between 6 and 18 characters.'}, status=400)

    email_parts = email.split('@')
    if len(email_parts) != 2 or email_parts[1] not in VALID_EMAIL_DOMAINS:
        return JsonResponse({'error': 'Please use a valid Bilkent email address.'}, status=400)

    if STUDENT_ID_PATTERN.fullmatch(student_id) is None:
        return JsonResponse({'error': 'Student ID must be exactly 8 digits.'}, status=400)

    password_hash = make_password(password)

    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1 FROM student WHERE email = %s;', [email])
            if cursor.fetchone() is not None:
                return JsonResponse({'error': 'Email already exists.'}, status=409)

            cursor.execute('SELECT 1 FROM student WHERE student_id = %s;', [student_id])
            if cursor.fetchone() is not None:
                return JsonResponse({'error': 'Student ID already exists.'}, status=409)

            cursor.execute('SELECT 1 FROM student WHERE name = %s;', [name])
            if cursor.fetchone() is not None:
                return JsonResponse({'error': 'Name already exists.'}, status=409)

            cursor.execute(
                '''
                INSERT INTO student (student_id, email, name, password_hash)
                VALUES (%s, %s, %s, %s);
                ''',
                [student_id, email, name, password_hash],
            )

    return JsonResponse(
        {
            'student_id': student_id,
            'email': email,
            'name': name,
            'message': 'Registration successful.',
        },
        status=201,
    )


@csrf_exempt
@require_http_methods(['POST'])
def login_student(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    email = (payload.get('email') or '').strip().lower()
    password = payload.get('password') or ''

    if not email or not password:
        return JsonResponse({'error': 'Email and password are required.'}, status=400)

    with connection.cursor() as cursor:
        cursor.execute(
            '''
            SELECT student_id, email, name, password_hash
            FROM student
            WHERE email = %s;
            ''',
            [email],
        )
        row = cursor.fetchone()

    if row is None:
        return JsonResponse({'error': 'Invalid email or password.'}, status=401)

    student_id, db_email, name, password_hash = row
    if not check_password(password, password_hash):
        return JsonResponse({'error': 'Invalid email or password.'}, status=401)

    return JsonResponse(
        {
            'student_id': student_id,
            'email': db_email,
            'name': name,
            'message': 'Login successful.',
        },
        status=200,
    )
