import json
import uuid
from datetime import datetime
from pathlib import Path

from django.db import connection, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from core.sql_loader import load_named_queries


QUERY_FILE = Path('/workspace_db/queries/group_dynamics_queries.sql')
QUERIES = load_named_queries(QUERY_FILE)
VALID_DAYS = {'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'}
VALID_SORTS = {'name_asc', 'name_desc', 'member_count_desc', 'recent_activity_desc'}

ONE_TIME_SCHEDULE_CONFLICTS_SQL = '''
WITH candidate AS (
    SELECT
        %s::date AS event_date,
        TRIM(TO_CHAR(%s::date, 'Dy')) AS event_day,
        %s::time AS start_time,
        %s::time AS end_time
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code || '-' || t.section_id AS conflicting_id,
        c.event_day AS day,
        ss.start_time,
        ss.end_time
    FROM candidate c
    JOIN takes t
      ON t.student_id = %s
    JOIN schedule_slot ss
      ON ss.course_code = t.course_code
     AND ss.section_id = t.section_id
     AND ss.day = c.event_day
     AND c.start_time < ss.end_time
     AND c.end_time > ss.start_time
),
one_time_event_conflicts AS (
    SELECT
        'one_time_event' AS conflict_type,
        e.event_id AS conflicting_id,
        TRIM(TO_CHAR(e.date, 'Dy')) AS day,
        e.start_time,
        e.end_time
    FROM candidate c
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule IS NULL
     AND e.date = c.event_date
     AND c.start_time < e.end_time
     AND c.end_time > e.start_time
),
periodic_event_conflicts AS (
    SELECT
        'periodic_event' AS conflict_type,
        e.event_id AS conflicting_id,
        c.event_day AS day,
        e.start_time,
        e.end_time
    FROM candidate c
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%%'
     AND c.start_time < e.end_time
     AND c.end_time > e.start_time
    JOIN LATERAL regexp_match(e.recurrence_rule, 'BYDAY=([A-Z,]+)') matched_days ON TRUE
    WHERE CASE c.event_day
              WHEN 'Mon' THEN 'MO'
              WHEN 'Tue' THEN 'TU'
              WHEN 'Wed' THEN 'WE'
              WHEN 'Thu' THEN 'TH'
              WHEN 'Fri' THEN 'FR'
              WHEN 'Sat' THEN 'SA'
              WHEN 'Sun' THEN 'SU'
          END = ANY (string_to_array(matched_days[1], ','))
)
SELECT *
FROM course_conflicts
UNION ALL
SELECT *
FROM one_time_event_conflicts
UNION ALL
SELECT *
FROM periodic_event_conflicts;
'''

LOCATION_CONFLICTS_SQL = '''
WITH candidate AS (
    SELECT
        %s::date AS event_date,
        TRIM(TO_CHAR(%s::date, 'Dy')) AS event_day,
        %s::time AS start_time,
        %s::time AS end_time,
        %s::text AS location
),
course_room_conflicts AS (
    SELECT
        'course_room' AS conflict_type,
        ss.course_code || '-' || ss.section_id AS conflicting_id,
        c.event_day AS day,
        ss.start_time,
        ss.end_time
    FROM candidate c
    JOIN schedule_slot ss
      ON ss.room = c.location
     AND ss.day = c.event_day
     AND c.start_time < ss.end_time
     AND c.end_time > ss.start_time
),
group_event_location_conflicts AS (
    SELECT
        'group_event_location' AS conflict_type,
        ge.event_id AS conflicting_id,
        TRIM(TO_CHAR(e.date, 'Dy')) AS day,
        e.start_time,
        e.end_time
    FROM candidate c
    JOIN group_event ge
      ON ge.location = c.location
    JOIN event e
      ON e.event_id = ge.event_id
     AND e.date = c.event_date
     AND c.start_time < e.end_time
     AND c.end_time > e.start_time
)
SELECT *
FROM course_room_conflicts
UNION ALL
SELECT *
FROM group_event_location_conflicts;
'''


def _json_body(request):
    if not request.body:
        return {}
    try:
        return json.loads(request.body)
    except json.JSONDecodeError:
        return None


def _student_id(request, payload=None):
    payload = payload or {}
    return request.headers.get('X-Student-Id') or payload.get('student_id') or request.GET.get('student_id')


def _fetch_one(cursor, query_name, params):
    cursor.execute(QUERIES[query_name], params)
    row = cursor.fetchone()
    if row is None:
        return None
    return row[0]


def _group_context(cursor, group_id, student_id):
    is_member = _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is not None
    is_admin = _fetch_one(cursor, 'is_group_admin', {'group_id': group_id, 'student_id': student_id}) is not None
    members = int(_fetch_one(cursor, 'count_group_members', {'group_id': group_id}) or 0)
    admins = int(_fetch_one(cursor, 'count_group_admins', {'group_id': group_id}) or 0)
    return is_member, is_admin, members, admins


def _student_exists(cursor, student_id):
    return _fetch_one(cursor, 'student_exists', {'student_id': student_id}) is not None


def _group_exists(cursor, group_id):
    return _fetch_one(cursor, 'group_exists', {'group_id': group_id}) is not None


def _parse_date(value):
    if value is None:
        return None
    try:
        return datetime.strptime(str(value), '%Y-%m-%d').date()
    except ValueError:
        return None


def _parse_time(value):
    if value is None:
        return None
    try:
        return datetime.strptime(str(value), '%H:%M').time()
    except ValueError:
        return None


def _time_str(value):
    return value.strftime('%H:%M') if value else None


def _serialize_conflicts(rows):
    conflicts = []
    for row in rows:
        conflict_type, conflicting_id, day, start_time, end_time = row
        conflicts.append({
            'type': conflict_type,
            'conflicting_id': conflicting_id,
            'day': day,
            'start_time': _time_str(start_time),
            'end_time': _time_str(end_time),
        })
    return conflicts


def _check_student_one_time_conflicts(cursor, student_id, event_date, start_time, end_time):
    cursor.execute(
        ONE_TIME_SCHEDULE_CONFLICTS_SQL,
        [event_date, event_date, start_time, end_time, student_id, student_id, student_id],
    )
    return _serialize_conflicts(cursor.fetchall())


def _check_location_conflicts(cursor, event_date, start_time, end_time, location):
    cursor.execute(
        LOCATION_CONFLICTS_SQL,
        [event_date, event_date, start_time, end_time, location],
    )
    return _serialize_conflicts(cursor.fetchall())


def _group_member_rows(cursor, group_id):
    cursor.execute(QUERIES['list_group_members'], {'group_id': group_id})
    return cursor.fetchall()


def _run_index_recommendations():
    with connection.cursor() as cursor:
        cursor.execute(QUERIES['idx_group_member_lookup'])
        cursor.execute(QUERIES['idx_admin_member_lookup'])
        cursor.execute(QUERIES['idx_join_request_pending'])
        cursor.execute(QUERIES['idx_schedule_slot_lookup'])
        cursor.execute(QUERIES['idx_takes_student'])
        cursor.execute(QUERIES['idx_personal_event_student'])


@csrf_exempt
@require_http_methods(['POST'])
def create_group(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)

    name = (payload.get('name') or '').strip()
    category = (payload.get('category') or '').strip()
    description = (payload.get('description') or '').strip()

    if not name:
        return JsonResponse({'error': 'Group name is required.'}, status=400)

    group_id = str(uuid.uuid4())

    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                _run_index_recommendations()
                if not _student_exists(cursor, student_id):
                    return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
                cursor.execute(QUERIES['create_group'], {
                    'group_id': group_id,
                    'name': name,
                    'category': category,
                    'description': description,
                })
                cursor.execute(QUERIES['add_group_member'], {
                    'group_id': group_id,
                    'student_id': student_id,
                })
                cursor.execute(QUERIES['add_admin_member'], {
                    'group_id': group_id,
                    'student_id': student_id,
                    'admin_notes': 'Group creator assigned as initial admin.',
                })
    except Exception as exc:
        return JsonResponse({'error': f'Failed to create group: {exc}'}, status=500)

    return JsonResponse({
        'group_id': group_id,
        'status': 'created',
        'creator_student_id': student_id,
    }, status=201)


@require_http_methods(['GET'])
def list_group_events(request, group_id):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
        if not _group_exists(cursor, group_id):
            return JsonResponse({'error': 'Group not found.'}, status=404)
        if _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is None:
            return JsonResponse({'error': 'Only group members can view group events.'}, status=403)

        cursor.execute(QUERIES['list_group_events'], {'group_id': group_id, 'student_id': student_id})
        rows = cursor.fetchall()

    events = []
    for row in rows:
        events.append({
            'event_id': row[0],
            'title': row[1],
            'date': row[2].isoformat() if row[2] else None,
            'start_time': _time_str(row[3]),
            'end_time': _time_str(row[4]),
            'location': row[5] or '',
            'approval_status': row[6] or '',
            'organizer_student_id': row[7],
            'organizer_name': row[8],
            'my_response_status': row[9],
            'accepted_count': row[10],
            'rejected_count': row[11],
            'pending_count': row[12],
        })

    return JsonResponse({'events': events}, status=200)


@csrf_exempt
@require_http_methods(['POST'])
def create_group_event(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    title = str(payload.get('title', '')).strip()
    location = str(payload.get('location', '')).strip()
    raw_date = payload.get('date')
    raw_start_time = payload.get('start_time', payload.get('startTime'))
    raw_end_time = payload.get('end_time', payload.get('endTime'))
    override_conflict = bool(payload.get('override_conflict', False))

    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if not title or not location or not raw_date or not raw_start_time or not raw_end_time:
        return JsonResponse({'error': 'title, date, start_time, end_time, and location are required.'}, status=400)

    event_date = _parse_date(raw_date)
    start_time = _parse_time(raw_start_time)
    end_time = _parse_time(raw_end_time)
    if event_date is None:
        return JsonResponse({'error': 'date must use YYYY-MM-DD format.'}, status=400)
    if start_time is None or end_time is None:
        return JsonResponse({'error': 'start_time and end_time must use HH:MM format.'}, status=400)
    if end_time <= start_time:
        return JsonResponse({'error': 'end_time must be later than start_time.'}, status=400)

    event_id = str(uuid.uuid4())

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            if _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is None:
                return JsonResponse({'error': 'Only group members can organize group events.'}, status=403)

            member_rows = _group_member_rows(cursor, group_id)
            member_conflicts = []
            organizer_conflicts = []
            for member_row in member_rows:
                member_id = member_row[0]
                member_name = member_row[1]
                conflicts = _check_student_one_time_conflicts(cursor, member_id, event_date, start_time, end_time)
                if conflicts:
                    member_conflicts.append({
                        'student_id': member_id,
                        'name': member_name,
                        'conflicts': conflicts,
                    })
                    if member_id == student_id:
                        organizer_conflicts = conflicts

            if not override_conflict:
                if organizer_conflicts:
                    return JsonResponse(
                        {
                            'error': 'Group event conflicts with the organizer schedule.',
                            'conflicts': organizer_conflicts,
                            'member_conflicts': member_conflicts,
                        },
                        status=409,
                    )

                if member_conflicts:
                    return JsonResponse(
                        {
                            'error': 'Group event conflicts with one or more group members.',
                            'member_conflicts': member_conflicts,
                        },
                        status=409,
                    )

                location_conflicts = _check_location_conflicts(cursor, event_date, start_time, end_time, location)
                if location_conflicts:
                    return JsonResponse(
                        {
                            'error': 'Selected location conflicts with another course or event.',
                            'location_conflicts': location_conflicts,
                        },
                        status=409,
                    )

            cursor.execute(
                QUERIES['create_group_event'],
                {
                    'event_id': event_id,
                    'title': title,
                    'date': event_date,
                    'start_time': start_time,
                    'end_time': end_time,
                },
            )
            cursor.execute(
                QUERIES['create_group_event_record'],
                {
                    'event_id': event_id,
                    'location': location,
                    'approval_status': 'pending',
                    'organizer_student_id': student_id,
                    'organizer_group_id': group_id,
                },
            )
            cursor.execute(
                QUERIES['invite_group_members_to_event'],
                {
                    'event_id': event_id,
                    'group_id': group_id,
                    'response_status': 'pending',
                },
            )

    return JsonResponse(
        {
            'status': 'created',
            'event_id': event_id,
            'group_id': group_id,
            'member_conflicts': [],
        },
        status=201,
    )


@csrf_exempt
@require_http_methods(['POST'])
def respond_to_group_event(request, group_id, event_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    response_status = str(payload.get('response_status', payload.get('status', ''))).strip().lower()
    override_conflict = bool(payload.get('override_conflict', False))
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if response_status not in {'accepted', 'rejected'}:
        return JsonResponse({'error': 'response_status must be accepted or rejected.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            if _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is None:
                return JsonResponse({'error': 'Only group members can respond to group events.'}, status=403)
            if _fetch_one(cursor, 'group_event_exists', {'group_id': group_id, 'event_id': event_id}) is None:
                return JsonResponse({'error': 'Group event not found.'}, status=404)
            if _fetch_one(cursor, 'event_invitation_exists', {'group_id': group_id, 'event_id': event_id, 'student_id': student_id}) is None:
                cursor.execute(
                    QUERIES['ensure_single_event_invitation'],
                    {
                        'student_id': student_id,
                        'group_id': group_id,
                        'event_id': event_id,
                        'response_status': 'pending',
                    },
                )

            if response_status == 'accepted' and not override_conflict:
                cursor.execute(QUERIES['group_event_details'], {'group_id': group_id, 'event_id': event_id})
                row = cursor.fetchone()
                if row is None:
                    return JsonResponse({'error': 'Group event details not found.'}, status=404)
                _, event_date, start_time, end_time, _, _ = row
                conflicts = _check_student_one_time_conflicts(cursor, student_id, event_date, start_time, end_time)
                if conflicts:
                    return JsonResponse(
                        {
                            'error': 'Cannot accept invitation because the event conflicts with your schedule.',
                            'conflicts': conflicts,
                        },
                        status=409,
                    )

            cursor.execute(
                QUERIES['update_event_invitation_response'],
                {
                    'group_id': group_id,
                    'event_id': event_id,
                    'student_id': student_id,
                    'response_status': response_status,
                },
            )

    return JsonResponse(
        {
            'status': response_status,
            'event_id': event_id,
            'group_id': group_id,
            'student_id': student_id,
        },
        status=200,
    )


@require_http_methods(['GET'])
def list_groups(request):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    name = (request.GET.get('name') or '').strip()
    category_query = (request.GET.get('category_query') or '').strip()
    description = (request.GET.get('description') or '').strip()
    sort_by = (request.GET.get('sort_by') or 'name_asc').strip()

    min_members = request.GET.get('min_members')
    max_members = request.GET.get('max_members')
    created_after = request.GET.get('created_after')
    created_before = request.GET.get('created_before')

    try:
        min_members = int(min_members) if min_members else None
    except ValueError:
        min_members = None

    try:
        max_members = int(max_members) if max_members else None
    except ValueError:
        max_members = None

    created_after = created_after.strip() if created_after else None
    created_before = created_before.strip() if created_before else None

    if sort_by not in VALID_SORTS:
        return JsonResponse({'error': 'Invalid sort_by.'}, status=400)

    with connection.cursor() as cursor:
        _run_index_recommendations()
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
        cursor.execute(QUERIES['search_groups'], {
            'student_id': student_id,
            'name': name,
            'category_query': category_query,
            'description': description,
            'sort_by': sort_by,
            'min_members': min_members,
            'max_members': max_members,
            'created_after': created_after,
            'created_before': created_before,
        })
        rows = cursor.fetchall()
        cursor.execute(QUERIES['list_group_categories'])
        categories = [row[0] for row in cursor.fetchall()]

    groups = []
    for row in rows:
        groups.append({
            'group_id': row[0],
            'name': row[1],
            'category': row[2] or '',
            'description': row[3] or '',
            'member_count': row[4],
            'latest_joined_at': row[5].isoformat() if row[5] else None,
            'admin_summary': row[6] or '',
            'is_member': row[7],
            'has_pending_request': row[8],
        })

    return JsonResponse({'groups': groups, 'categories': categories})


@csrf_exempt
@require_http_methods(['PUT'])
def update_group_metadata(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    acting_student_id = _student_id(request, payload)
    if not acting_student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)

    name = (payload.get('name') or '').strip()
    category = (payload.get('category') or '').strip()
    description = (payload.get('description') or '').strip()

    if not name:
        return JsonResponse({'error': 'Group name is required.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, acting_student_id):
                return JsonResponse({'error': 'Acting student not found.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            if _fetch_one(cursor, 'is_group_admin', {'group_id': group_id, 'student_id': acting_student_id}) is None:
                return JsonResponse({'error': 'Only group admins can update group metadata.'}, status=403)

            cursor.execute(
                QUERIES['update_group_metadata'],
                {
                    'group_id': group_id,
                    'name': name,
                    'category': category,
                    'description': description,
                },
            )

    return JsonResponse(
        {
            'status': 'updated',
            'group_id': group_id,
            'name': name,
            'category': category,
            'description': description,
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(['POST'])
def send_join_request(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)

    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                _run_index_recommendations()
                if not _student_exists(cursor, student_id):
                    return JsonResponse({'error': 'Student not found.'}, status=404)
                if not _group_exists(cursor, group_id):
                    return JsonResponse({'error': 'Group not found.'}, status=404)

                request_id = str(uuid.uuid4())
                cursor.execute(QUERIES['insert_join_request'], {
                    'request_id': request_id,
                    'group_id': group_id,
                    'student_id': student_id,
                })
    except Exception as exc:
        # DB Exception from trigger arrives here
        return JsonResponse({'error': f'{exc}'}, status=409)

    return JsonResponse({'request_id': request_id, 'status': 'pending'}, status=201)


@require_http_methods(['GET'])
def list_pending_join_requests(request, group_id):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
        if not _group_exists(cursor, group_id):
            return JsonResponse({'error': 'Group not found.'}, status=404)
        if _fetch_one(cursor, 'is_group_admin', {'group_id': group_id, 'student_id': student_id}) is None:
            return JsonResponse({'error': 'Only admins can view pending requests.'}, status=403)

        cursor.execute(QUERIES['list_pending_join_requests'], {'group_id': group_id})
        rows = cursor.fetchall()

    requests = []
    for row in rows:
        requests.append({
            'request_id': row[0],
            'student_id': row[1],
            'name': row[2],
            'email': row[3],
            'requested_at': row[4].isoformat() if row[4] else None,
        })

    return JsonResponse({'requests': requests})


@csrf_exempt
@require_http_methods(['POST'])
def decide_join_request(request, group_id, request_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    acting_student_id = _student_id(request, payload)
    status = (payload.get('status') or '').strip().lower()

    if not acting_student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if status not in {'approved', 'rejected'}:
        return JsonResponse({'error': 'status must be approved or rejected.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, acting_student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            if _fetch_one(cursor, 'is_group_admin', {'group_id': group_id, 'student_id': acting_student_id}) is None:
                return JsonResponse({'error': 'Only admins can decide join requests.'}, status=403)

            cursor.execute(
                QUERIES['decide_join_request'],
                {'group_id': group_id, 'request_id': request_id, 'status': status},
            )
            decision_row = cursor.fetchone()
            if decision_row is None:
                return JsonResponse({'error': 'Pending join request not found.'}, status=404)

            _, joining_student_id, _ = decision_row
            if status == 'approved':
                cursor.execute(
                    QUERIES['invite_member_to_existing_group_events'],
                    {
                        'student_id': joining_student_id,
                        'group_id': group_id,
                        'response_status': 'pending',
                    },
                )

    return JsonResponse({'request_id': request_id, 'status': status})


@require_http_methods(['GET'])
def list_group_members(request, group_id):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
        if not _group_exists(cursor, group_id):
            return JsonResponse({'error': 'Group not found.'}, status=404)
        if _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is None:
            return JsonResponse({'error': 'Only group members can see member list.'}, status=403)

        cursor.execute(QUERIES['list_group_members'], {'group_id': group_id})
        rows = cursor.fetchall()

    members = []
    for row in rows:
        members.append({
            'student_id': row[0],
            'name': row[1],
            'email': row[2],
            'joined_at': row[3].isoformat() if row[3] else None,
            'is_admin': row[4],
        })

    return JsonResponse({'members': members})


@csrf_exempt
@require_http_methods(['POST'])
def leave_group(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            is_member, is_admin, member_count, admin_count = _group_context(cursor, group_id, student_id)
            if not is_member:
                return JsonResponse({'error': 'You are not a member of this group.'}, status=409)

            if is_admin and admin_count == 1 and member_count > 1:
                return JsonResponse({
                    'error': 'Last admin cannot leave while other members remain. Assign another admin first.'
                }, status=409)

            cursor.execute(QUERIES['remove_group_member'], {'group_id': group_id, 'student_id': student_id})

    return JsonResponse({'status': 'left'})


@csrf_exempt
@require_http_methods(['POST'])
def remove_member(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    acting_student_id = _student_id(request, payload)
    target_student_id = payload.get('target_student_id')

    if not acting_student_id:
        return JsonResponse({'error': 'Missing acting student_id (X-Student-Id header or payload).'}, status=400)
    if not target_student_id:
        return JsonResponse({'error': 'Missing target_student_id.'}, status=400)
    if acting_student_id == target_student_id:
        return JsonResponse({'error': 'Use leave endpoint to remove yourself.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, acting_student_id):
                return JsonResponse({'error': 'Acting student not found.'}, status=404)
            if not _student_exists(cursor, target_student_id):
                return JsonResponse({'error': 'Target student not found.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            is_member, is_admin, _, _ = _group_context(cursor, group_id, acting_student_id)
            if not is_member:
                return JsonResponse({'error': 'You are not a member of this group.'}, status=403)
            if not is_admin:
                return JsonResponse({'error': 'Only admins can remove members.'}, status=403)

            target_is_member, target_is_admin, member_count, admin_count = _group_context(cursor, group_id, target_student_id)
            if not target_is_member:
                return JsonResponse({'error': 'Target is not a member of this group.'}, status=409)

            if target_is_admin and admin_count == 1 and member_count > 1:
                return JsonResponse({
                    'error': 'Cannot remove the last admin while other members remain.'
                }, status=409)

            cursor.execute(QUERIES['remove_group_member'], {'group_id': group_id, 'student_id': target_student_id})

    return JsonResponse({'status': 'removed', 'target_student_id': target_student_id})


@csrf_exempt
@require_http_methods(['POST'])
def promote_member(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    acting_student_id = _student_id(request, payload)
    target_student_id = payload.get('target_student_id')

    if not acting_student_id:
        return JsonResponse({'error': 'Missing acting student_id (X-Student-Id header or payload).'}, status=400)
    if not target_student_id:
        return JsonResponse({'error': 'Missing target_student_id.'}, status=400)
    if acting_student_id == target_student_id:
        return JsonResponse({'error': 'You are already an admin.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, acting_student_id):
                return JsonResponse({'error': 'Acting student not found.'}, status=404)
            if not _student_exists(cursor, target_student_id):
                return JsonResponse({'error': 'Target student not found.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            is_member, is_admin, _, _ = _group_context(cursor, group_id, acting_student_id)
            if not is_member:
                return JsonResponse({'error': 'You are not a member of this group.'}, status=403)
            if not is_admin:
                return JsonResponse({'error': 'Only admins can promote members.'}, status=403)

            target_is_member, target_is_admin, _, _ = _group_context(cursor, group_id, target_student_id)
            if not target_is_member:
                return JsonResponse({'error': 'Target is not a member of this group.'}, status=409)
            if target_is_admin:
                return JsonResponse({'error': 'Target is already an admin.'}, status=409)

            cursor.execute(QUERIES['add_admin_member'], {
                'group_id': group_id,
                'student_id': target_student_id,
                'admin_notes': 'Promoted by another admin.',
            })

    return JsonResponse({'status': 'promoted', 'target_student_id': target_student_id})


@csrf_exempt
@require_http_methods(['POST'])
def demote_self(request, group_id):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)

    if not student_id:
        return JsonResponse({'error': 'Missing student_id.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found.'}, status=404)
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Group not found.'}, status=404)
            is_member, is_admin, member_count, admin_count = _group_context(cursor, group_id, student_id)
            if not is_member:
                return JsonResponse({'error': 'You are not a member of this group.'}, status=403)
            if not is_admin:
                return JsonResponse({'error': 'You are not an admin.'}, status=409)

            if admin_count == 1:
                return JsonResponse({
                    'error': 'Last admin cannot demote themselves. Assign another admin first or delete the group.'
                }, status=409)

            cursor.execute(QUERIES['remove_member_admin_role'], {'group_id': group_id, 'student_id': student_id})

    return JsonResponse({'status': 'demoted'})


@require_http_methods(['GET'])
def group_availability(request, group_id):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    day = (request.GET.get('day') or '').strip()
    start_time = (request.GET.get('start_time') or '').strip()
    end_time = (request.GET.get('end_time') or '').strip()
    slot_minutes_raw = (request.GET.get('slot_minutes') or '60').strip()

    if day not in VALID_DAYS:
        return JsonResponse({'error': 'Invalid day. Expected Mon..Sun.'}, status=400)
    if not start_time or not end_time:
        return JsonResponse({'error': 'start_time and end_time are required (HH:MM).'}, status=400)

    try:
        slot_minutes = int(slot_minutes_raw)
    except ValueError:
        return JsonResponse({'error': 'slot_minutes must be an integer.'}, status=400)

    if slot_minutes <= 0 or slot_minutes > 240:
        return JsonResponse({'error': 'slot_minutes must be between 1 and 240.'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
        if not _group_exists(cursor, group_id):
            return JsonResponse({'error': 'Group not found.'}, status=404)
        if _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is None:
            return JsonResponse({'error': 'Only group members can view availability.'}, status=403)

        _run_index_recommendations()
        cursor.execute(QUERIES['group_availability_by_interval'], {
            'group_id': group_id,
            'day': day,
            'start_time': start_time,
            'end_time': end_time,
            'slot_minutes': slot_minutes,
        })
        rows = cursor.fetchall()

    intervals = []
    for row in rows:
        intervals.append({
            'slot_start': row[0],
            'slot_end': row[1],
            'total_members': row[2],
            'conflicts_count': row[3],
            'available_count': row[4],
            'conflicting_member_ids': row[5],
        })

    return JsonResponse({
        'group_id': group_id,
        'day': day,
        'start_time': start_time,
        'end_time': end_time,
        'slot_minutes': slot_minutes,
        'intervals': intervals,
    })


@require_http_methods(['GET'])
def group_report(request):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header).'}, status=400)

    group_id = request.GET.get('group_id')
    group_id = group_id.strip() if group_id else None

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found.'}, status=404)

        # 1. Global Admin Check: If not a global admin anywhere, completely lock them out
        is_global_admin = _fetch_one(cursor, 'is_global_admin', {'student_id': student_id}) is not None
        if not is_global_admin:
            return JsonResponse({'error': 'Access Denied: You must be an admin to view detailed reports.'}, status=403)

        # 2. Global Stats Execute
        cursor.execute(QUERIES['get_global_report_stats'])
        global_rows = cursor.fetchall()
        global_stats = []
        for row in global_rows:
            global_stats.append({
                'category': row[0],
                'num_groups': row[1],
                'min_members': row[2],
                'max_members': row[3],
                'avg_members': float(row[4]) if row[4] is not None else 0.0,
            })

        response_data = {
            'is_global_admin': True,
            'global_stats': global_stats,
            'local_stats': None
        }

        # 3. Local Group Stats (Conditional)
        if group_id:
            # Check if valid group
            if not _group_exists(cursor, group_id):
                return JsonResponse({'error': 'Selected Group not found.'}, status=404)
                
            cursor.execute(QUERIES['get_group_basic_info'], {'group_id': group_id})
            basic_row = cursor.fetchone()
            if not basic_row:
                return JsonResponse({'error': 'Group basic info missing.'}, status=500)
            
            basic_info = {
                'name': basic_row[0],
                'category': basic_row[1],
                'description': basic_row[2],
                'total_size': basic_row[3],
            }

            is_member = _fetch_one(cursor, 'is_group_member', {'group_id': group_id, 'student_id': student_id}) is not None
            is_local_admin = _fetch_one(cursor, 'is_group_admin', {'group_id': group_id, 'student_id': student_id}) is not None

            local_stats = {
                'basic_info': basic_info,
                'is_member': is_member,
                'is_admin': is_local_admin,
                'engagement': None
            }

            # If local admin, unleash the engagement profile complex report
            if is_local_admin:
                cursor.execute(QUERIES['get_specific_group_report_stats'], {'group_id': group_id})
                eng_rows = cursor.fetchall()
                engagement = []
                for row in eng_rows:
                    engagement.append({
                        'local_role': row[0],
                        'people_count': row[1],
                        'min_groups_joined': row[2],
                        'max_groups_joined': row[3],
                        'avg_groups_joined': float(row[4]) if row[4] is not None else 0.0,
                    })
                local_stats['engagement'] = engagement

            response_data['local_stats'] = local_stats

    return JsonResponse(response_data)
