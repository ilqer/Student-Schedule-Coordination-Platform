import json
import re
import uuid
from datetime import date, datetime

from django.db import IntegrityError, connection, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

VALID_DAYS = {'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'}
DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
DAY_TO_BYDAY = {
    'Mon': 'MO',
    'Tue': 'TU',
    'Wed': 'WE',
    'Thu': 'TH',
    'Fri': 'FR',
    'Sat': 'SA',
    'Sun': 'SU',
}
BYDAY_TO_DAY = {value: key for key, value in DAY_TO_BYDAY.items()}


SEARCH_COURSES_SQL = '''
SELECT
    c.course_code,
    c.course_name,
    c.dept_code,
    s.section_id,
    s.instructor,
    s.quota,
    EXISTS (
        SELECT 1
        FROM takes t
        WHERE t.student_id = %s
          AND t.course_code = c.course_code
          AND t.section_id = s.section_id
    ) AS is_enrolled,
    STRING_AGG(
        ss.day || ' ' ||
        TO_CHAR(ss.start_time, 'HH24:MI') || '-' ||
        TO_CHAR(ss.end_time, 'HH24:MI'),
        ' | '
        ORDER BY
            CASE ss.day
                WHEN 'Mon' THEN 1
                WHEN 'Tue' THEN 2
                WHEN 'Wed' THEN 3
                WHEN 'Thu' THEN 4
                WHEN 'Fri' THEN 5
                WHEN 'Sat' THEN 6
                WHEN 'Sun' THEN 7
            END,
            ss.start_time
    ) AS weekly_schedule
FROM course c
JOIN section s
  ON s.course_code = c.course_code
JOIN schedule_slot ss
  ON ss.course_code = s.course_code
 AND ss.section_id = s.section_id
WHERE (%s = '' OR c.course_code ILIKE '%%' || %s || '%%' OR c.course_name ILIKE '%%' || %s || '%%')
  AND (%s = '' OR c.dept_code = %s)
  AND (%s = '' OR ss.day = %s)
  AND (%s IS NULL OR ss.start_time >= %s)
GROUP BY c.course_code, c.course_name, c.dept_code, s.section_id, s.instructor, s.quota
ORDER BY c.course_code, s.section_id;
'''

LIST_ENROLLED_COURSES_SQL = '''
SELECT
    c.course_code,
    c.course_name,
    c.dept_code,
    t.section_id,
    s.instructor,
    s.quota,
    STRING_AGG(
        ss.day || ' ' ||
        TO_CHAR(ss.start_time, 'HH24:MI') || '-' ||
        TO_CHAR(ss.end_time, 'HH24:MI'),
        ' | '
        ORDER BY
            CASE ss.day
                WHEN 'Mon' THEN 1
                WHEN 'Tue' THEN 2
                WHEN 'Wed' THEN 3
                WHEN 'Thu' THEN 4
                WHEN 'Fri' THEN 5
                WHEN 'Sat' THEN 6
                WHEN 'Sun' THEN 7
            END,
            ss.start_time
    ) AS weekly_schedule
FROM takes t
JOIN course c
  ON c.course_code = t.course_code
JOIN section s
  ON s.course_code = t.course_code
 AND s.section_id = t.section_id
JOIN schedule_slot ss
  ON ss.course_code = t.course_code
 AND ss.section_id = t.section_id
WHERE t.student_id = %s
GROUP BY c.course_code, c.course_name, c.dept_code, t.section_id, s.instructor, s.quota
ORDER BY c.course_code, t.section_id;
'''

LIST_PERSONAL_EVENTS_SQL = '''
SELECT
    e.event_id,
    e.title,
    e.date,
    e.start_time,
    e.end_time,
    e.recurrence_rule,
    pe.note
FROM personal_event pe
JOIN event e ON e.event_id = pe.event_id
WHERE pe.student_id = %s
ORDER BY e.date NULLS LAST, e.start_time, e.title;
'''

COURSE_CONFLICTS_SQL = '''
WITH candidate_slots AS (
    SELECT ss.day, ss.start_time, ss.end_time
    FROM schedule_slot ss
    WHERE ss.course_code = %s
      AND ss.section_id = %s
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code || '-' || t.section_id AS conflicting_id,
        cs.day,
        cs.start_time,
        cs.end_time
    FROM candidate_slots cs
    JOIN takes t
      ON t.student_id = %s
    JOIN schedule_slot existing_ss
      ON existing_ss.course_code = t.course_code
     AND existing_ss.section_id = t.section_id
     AND existing_ss.day = cs.day
     AND cs.start_time < existing_ss.end_time
     AND cs.end_time > existing_ss.start_time
    WHERE NOT (%s IS NOT NULL AND t.course_code = %s AND t.section_id = %s)
),
one_time_event_conflicts AS (
    SELECT
        'one_time_event' AS conflict_type,
        e.event_id AS conflicting_id,
        cs.day,
        e.start_time,
        e.end_time
    FROM candidate_slots cs
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule IS NULL
     AND TRIM(TO_CHAR(e.date, 'Dy')) = cs.day
     AND cs.start_time < e.end_time
     AND cs.end_time > e.start_time
),
periodic_event_conflicts AS (
    SELECT
        'periodic_event' AS conflict_type,
        e.event_id AS conflicting_id,
        cs.day,
        e.start_time,
        e.end_time
    FROM candidate_slots cs
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%%'
     AND cs.start_time < e.end_time
     AND cs.end_time > e.start_time
    JOIN LATERAL regexp_match(e.recurrence_rule, 'BYDAY=([A-Z,]+)') matched_days ON TRUE
    WHERE CASE cs.day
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

ONE_TIME_EVENT_CONFLICTS_SQL = '''
WITH new_event AS (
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
        ne.event_day AS day,
        ss.start_time,
        ss.end_time
    FROM new_event ne
    JOIN takes t
      ON t.student_id = %s
    JOIN schedule_slot ss
      ON ss.course_code = t.course_code
     AND ss.section_id = t.section_id
     AND ss.day = ne.event_day
     AND ne.start_time < ss.end_time
     AND ne.end_time > ss.start_time
),
one_time_event_conflicts AS (
    SELECT
        'one_time_event' AS conflict_type,
        e.event_id AS conflicting_id,
        TRIM(TO_CHAR(e.date, 'Dy')) AS day,
        e.start_time,
        e.end_time
    FROM new_event ne
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND (%s IS NULL OR pe.event_id <> %s)
     AND e.recurrence_rule IS NULL
     AND e.date = ne.event_date
     AND ne.start_time < e.end_time
     AND ne.end_time > e.start_time
),
periodic_event_conflicts AS (
    SELECT
        'periodic_event' AS conflict_type,
        e.event_id AS conflicting_id,
        ne.event_day AS day,
        e.start_time,
        e.end_time
    FROM new_event ne
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND (%s IS NULL OR pe.event_id <> %s)
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%%'
     AND ne.start_time < e.end_time
     AND ne.end_time > e.start_time
    JOIN LATERAL regexp_match(e.recurrence_rule, 'BYDAY=([A-Z,]+)') matched_days ON TRUE
    WHERE CASE ne.event_day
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

WEEKLY_EVENT_CONFLICTS_SQL = '''
WITH new_event AS (
    SELECT
        %s::time AS start_time,
        %s::time AS end_time,
        %s::text[] AS byday_codes
),
expanded_days AS (
    SELECT unnest(byday_codes) AS byday_code
    FROM new_event
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code || '-' || t.section_id AS conflicting_id,
        CASE expanded_days.byday_code
            WHEN 'MO' THEN 'Mon'
            WHEN 'TU' THEN 'Tue'
            WHEN 'WE' THEN 'Wed'
            WHEN 'TH' THEN 'Thu'
            WHEN 'FR' THEN 'Fri'
            WHEN 'SA' THEN 'Sat'
            WHEN 'SU' THEN 'Sun'
        END AS day,
        ss.start_time,
        ss.end_time
    FROM new_event ne
    JOIN expanded_days ON TRUE
    JOIN takes t
      ON t.student_id = %s
    JOIN schedule_slot ss
      ON ss.course_code = t.course_code
     AND ss.section_id = t.section_id
     AND CASE ss.day
             WHEN 'Mon' THEN 'MO'
             WHEN 'Tue' THEN 'TU'
             WHEN 'Wed' THEN 'WE'
             WHEN 'Thu' THEN 'TH'
             WHEN 'Fri' THEN 'FR'
             WHEN 'Sat' THEN 'SA'
             WHEN 'Sun' THEN 'SU'
         END = expanded_days.byday_code
     AND ne.start_time < ss.end_time
     AND ne.end_time > ss.start_time
),
event_conflicts AS (
    SELECT
        CASE WHEN e.recurrence_rule IS NULL THEN 'one_time_event' ELSE 'periodic_event' END AS conflict_type,
        e.event_id AS conflicting_id,
        CASE expanded_days.byday_code
            WHEN 'MO' THEN 'Mon'
            WHEN 'TU' THEN 'Tue'
            WHEN 'WE' THEN 'Wed'
            WHEN 'TH' THEN 'Thu'
            WHEN 'FR' THEN 'Fri'
            WHEN 'SA' THEN 'Sat'
            WHEN 'SU' THEN 'Sun'
        END AS day,
        e.start_time,
        e.end_time
    FROM new_event ne
    JOIN expanded_days ON TRUE
    JOIN personal_event pe
      ON pe.student_id = %s
    JOIN event e
      ON e.event_id = pe.event_id
     AND (%s IS NULL OR pe.event_id <> %s)
     AND ne.start_time < e.end_time
     AND ne.end_time > e.start_time
    LEFT JOIN LATERAL regexp_match(e.recurrence_rule, 'BYDAY=([A-Z,]+)') matched_days ON TRUE
    LEFT JOIN LATERAL (
        SELECT CASE TRIM(TO_CHAR(e.date, 'Dy'))
                   WHEN 'Mon' THEN 'MO'
                   WHEN 'Tue' THEN 'TU'
                   WHEN 'Wed' THEN 'WE'
                   WHEN 'Thu' THEN 'TH'
                   WHEN 'Fri' THEN 'FR'
                   WHEN 'Sat' THEN 'SA'
                   WHEN 'Sun' THEN 'SU'
               END AS one_time_day_code
    ) one_time_day ON TRUE
    WHERE (
        (e.recurrence_rule IS NULL AND one_time_day.one_time_day_code = expanded_days.byday_code)
        OR expanded_days.byday_code = ANY (string_to_array(matched_days[1], ','))
    )
)
SELECT *
FROM course_conflicts
UNION ALL
SELECT *
FROM event_conflicts;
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
    return (
        request.headers.get('X-Student-Id')
        or payload.get('student_id')
        or payload.get('studentId')
        or request.GET.get('student_id')
    )


def _time_str(value):
    return value.strftime('%H:%M') if value else None


def _parse_time(value):
    if value is None:
        return None
    try:
        return datetime.strptime(str(value), '%H:%M').time()
    except ValueError:
        return None


def _parse_date(value):
    if value is None:
        return None
    try:
        return datetime.strptime(str(value), '%Y-%m-%d').date()
    except ValueError:
        return None


def _student_exists(cursor, student_id):
    cursor.execute('SELECT 1 FROM student WHERE student_id = %s;', [student_id])
    return cursor.fetchone() is not None


def _section_exists(cursor, course_code, section_id):
    cursor.execute(
        '''
        SELECT 1
        FROM section
        WHERE course_code = %s AND section_id = %s;
        ''',
        [course_code, section_id],
    )
    return cursor.fetchone() is not None


def _event_owned_by_student(cursor, event_id, student_id):
    cursor.execute(
        '''
        SELECT 1
        FROM personal_event
        WHERE event_id = %s AND student_id = %s;
        ''',
        [event_id, student_id],
    )
    return cursor.fetchone() is not None


def _normalize_byday_codes(by_days):
    if by_days is None:
        return []

    if isinstance(by_days, str):
        raw_values = [item.strip() for item in by_days.split(',') if item.strip()]
    elif isinstance(by_days, list):
        raw_values = [str(item).strip() for item in by_days if str(item).strip()]
    else:
        return []

    seen = set()
    normalized = []
    for value in raw_values:
        token = value.upper()
        if token in BYDAY_TO_DAY:
            code = token
        else:
            title = value[:1].upper() + value[1:3].lower() if len(value) >= 3 else value
            code = DAY_TO_BYDAY.get(title)

        if code and code not in seen:
            seen.add(code)
            normalized.append(code)

    normalized.sort(key=lambda code: DAY_ORDER.index(BYDAY_TO_DAY[code]))
    return normalized


def _parse_recurrence_rule(rule):
    if not rule:
        return []
    match = re.search(r'BYDAY=([A-Z,]+)', rule)
    if not match:
        return []
    return _normalize_byday_codes(match.group(1).split(','))


def _build_recurrence_rule(byday_codes):
    return f"FREQ=WEEKLY;BYDAY={','.join(byday_codes)}"


def _serialize_conflicts(rows):
    conflicts = []
    for row in rows:
        conflict_type, conflicting_id, day, start_time, end_time = row
        conflicts.append(
            {
                'type': conflict_type,
                'conflicting_id': conflicting_id,
                'day': day,
                'start_time': _time_str(start_time),
                'end_time': _time_str(end_time),
            }
        )
    return conflicts


def _event_payload_to_model(payload, existing=None):
    existing = existing or {}

    title = str(payload.get('title', existing.get('title', ''))).strip()
    note = str(payload.get('note', existing.get('note', ''))).strip()

    raw_kind = payload.get('kind', existing.get('kind', 'one-time'))
    kind = str(raw_kind).strip().lower()

    raw_date = payload.get('date', existing.get('date'))
    raw_start = payload.get('start_time', payload.get('start', existing.get('start_time')))
    raw_end = payload.get('end_time', payload.get('end', existing.get('end_time')))
    raw_by_days = payload.get('by_days', payload.get('byDays', existing.get('by_days')))

    if kind not in {'one-time', 'weekly'}:
        return None, 'kind must be one-time or weekly.'
    if not title:
        return None, 'title is required.'

    start_time = _parse_time(raw_start)
    end_time = _parse_time(raw_end)
    if start_time is None or end_time is None:
        return None, 'start_time and end_time must use HH:MM format.'
    if start_time >= end_time:
        return None, 'end_time must be later than start_time.'

    event_date = _parse_date(raw_date)
    if kind == 'one-time':
        if event_date is None:
            return None, 'One-time events require a valid date (YYYY-MM-DD).'
        byday_codes = []
        recurrence_rule = None
    else:
        byday_codes = _normalize_byday_codes(raw_by_days)
        if not byday_codes:
            return None, 'Weekly events require at least one day (Mon..Sun or MO..SU).'
        recurrence_rule = _build_recurrence_rule(byday_codes)
        if event_date is None:
            event_date = date.today()

    return (
        {
            'title': title,
            'note': note,
            'kind': kind,
            'date': event_date,
            'start_time': start_time,
            'end_time': end_time,
            'byday_codes': byday_codes,
            'recurrence_rule': recurrence_rule,
        },
        None,
    )


def _check_course_conflicts(cursor, student_id, course_code, section_id, exclude_course_code=None, exclude_section_id=None):
    cursor.execute(
        COURSE_CONFLICTS_SQL,
        [
            course_code,
            section_id,
            student_id,
            exclude_course_code,
            exclude_course_code,
            exclude_section_id,
            student_id,
            student_id,
        ],
    )
    return _serialize_conflicts(cursor.fetchall())


def _check_one_time_event_conflicts(cursor, student_id, event_date, start_time, end_time, exclude_event_id=None):
    cursor.execute(
        ONE_TIME_EVENT_CONFLICTS_SQL,
        [
            event_date,
            event_date,
            start_time,
            end_time,
            student_id,
            student_id,
            exclude_event_id,
            exclude_event_id,
            student_id,
            exclude_event_id,
            exclude_event_id,
        ],
    )
    return _serialize_conflicts(cursor.fetchall())


def _check_weekly_event_conflicts(cursor, student_id, start_time, end_time, byday_codes, exclude_event_id=None):
    cursor.execute(
        WEEKLY_EVENT_CONFLICTS_SQL,
        [
            start_time,
            end_time,
            byday_codes,
            student_id,
            student_id,
            exclude_event_id,
            exclude_event_id,
        ],
    )
    return _serialize_conflicts(cursor.fetchall())


@require_http_methods(['GET'])
def search_courses(request):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    query = (request.GET.get('query') or request.GET.get('q') or '').strip()
    dept = (request.GET.get('dept') or request.GET.get('department') or '').strip()
    day = (request.GET.get('day') or '').strip()
    start_after_raw = (request.GET.get('start_after') or request.GET.get('startAfter') or '').strip()

    if day and day not in VALID_DAYS:
        return JsonResponse({'error': f'Invalid day. Allowed values: {", ".join(DAY_ORDER)}.'}, status=400)

    start_after = _parse_time(start_after_raw) if start_after_raw else None
    if start_after_raw and start_after is None:
        return JsonResponse({'error': 'start_after must use HH:MM format.'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)

        cursor.execute(
            SEARCH_COURSES_SQL,
            [
                student_id,
                query,
                query,
                query,
                dept,
                dept,
                day,
                day,
                start_after,
                start_after,
            ],
        )
        rows = cursor.fetchall()

    courses = []
    for row in rows:
        courses.append(
            {
                'course_code': row[0],
                'course_name': row[1],
                'dept_code': row[2],
                'section_id': row[3],
                'instructor': row[4],
                'quota': row[5],
                'is_enrolled': row[6],
                'weekly_schedule': row[7],
            }
        )

    return JsonResponse({'courses': courses})


@require_http_methods(['GET'])
def schedule_overview(request):
    student_id = _student_id(request)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or query param).'}, status=400)

    with connection.cursor() as cursor:
        if not _student_exists(cursor, student_id):
            return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)

        cursor.execute(LIST_ENROLLED_COURSES_SQL, [student_id])
        course_rows = cursor.fetchall()

        cursor.execute(LIST_PERSONAL_EVENTS_SQL, [student_id])
        event_rows = cursor.fetchall()

    courses = []
    for row in course_rows:
        courses.append(
            {
                'course_code': row[0],
                'course_name': row[1],
                'dept_code': row[2],
                'section_id': row[3],
                'instructor': row[4],
                'quota': row[5],
                'weekly_schedule': row[6],
            }
        )

    events = []
    for row in event_rows:
        byday_codes = _parse_recurrence_rule(row[5])
        events.append(
            {
                'event_id': row[0],
                'title': row[1],
                'date': row[2].isoformat() if row[2] else None,
                'start_time': _time_str(row[3]),
                'end_time': _time_str(row[4]),
                'recurrence_rule': row[5],
                'kind': 'weekly' if row[5] and row[5].startswith('FREQ=WEEKLY') else 'one-time',
                'by_days': [BYDAY_TO_DAY.get(code, code) for code in byday_codes],
                'note': row[6] or '',
            }
        )

    return JsonResponse({'courses': courses, 'events': events})


@csrf_exempt
@require_http_methods(['POST'])
def add_course(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    course_code = str(payload.get('course_code', payload.get('courseCode', ''))).strip()
    section_id = str(payload.get('section_id', payload.get('sectionId', ''))).strip()

    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if not course_code or not section_id:
        return JsonResponse({'error': 'course_code and section_id are required.'}, status=400)

    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                if not _student_exists(cursor, student_id):
                    return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)
                cursor.execute(
                    '''
                    SELECT quota FROM section WHERE course_code = %s AND section_id = %s;
                    ''',
                    [course_code, section_id],
                )
                quota_row = cursor.fetchone()
                if quota_row is None:
                    return JsonResponse({'error': 'Course section not found.'}, status=404)
                quota = quota_row[0]

                # Check current enrollment
                cursor.execute(
                    '''
                    SELECT COUNT(*) FROM takes WHERE course_code = %s AND section_id = %s;
                    ''',
                    [course_code, section_id],
                )
                enrollment_count = cursor.fetchone()[0]

                if enrollment_count >= quota:
                    return JsonResponse({'error': 'Course section is full. No quota available.'}, status=409)

                cursor.execute(
                    '''
                    SELECT 1 FROM takes WHERE student_id = %s AND course_code = %s AND section_id = %s;
                    ''',
                    [student_id, course_code, section_id],
                )
                if cursor.fetchone() is not None:
                    return JsonResponse({'error': 'Course section is already in the schedule.'}, status=409)

                cursor.execute(
                    '''
                    SELECT
                        s.quota,
                        COALESCE(enrolled.current_count, 0) AS current_count
                    FROM section s
                    LEFT JOIN (
                        SELECT course_code, section_id, COUNT(*) AS current_count
                        FROM takes
                        WHERE course_code = %s AND section_id = %s
                        GROUP BY course_code, section_id
                    ) enrolled
                      ON enrolled.course_code = s.course_code
                     AND enrolled.section_id = s.section_id
                    WHERE s.course_code = %s AND s.section_id = %s;
                    ''',
                    [course_code, section_id, course_code, section_id],
                )
                quota_row = cursor.fetchone()
                if quota_row is None:
                    return JsonResponse({'error': 'Course section not found.'}, status=404)

                quota, current_count = quota_row
                if quota is not None and current_count >= quota:
                    return JsonResponse(
                        {
                            'error': 'Section quota is full. Course was not added.',
                            'quota': quota,
                            'current_count': current_count,
                        },
                        status=409,
                    )

                conflicts = _check_course_conflicts(cursor, student_id, course_code, section_id)
                if conflicts:
                    return JsonResponse(
                        {
                            'error': 'Schedule overlap detected. Course was not added.',
                            'conflicts': conflicts,
                        },
                        status=409,
                    )

                cursor.execute(
                    '''
                    INSERT INTO takes (student_id, course_code, section_id)
                    VALUES (%s, %s, %s);
                    ''',
                    [student_id, course_code, section_id],
                )
    except IntegrityError as exc:
        return JsonResponse({'error': f'Failed to add course: {exc}'}, status=409)

    return JsonResponse(
        {
            'status': 'added',
            'student_id': student_id,
            'course_code': course_code,
            'section_id': section_id,
        },
        status=201,
    )


@csrf_exempt
@require_http_methods(['PUT'])
def update_course(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    old_course_code = str(payload.get('old_course_code', payload.get('oldCourseCode', ''))).strip()
    old_section_id = str(payload.get('old_section_id', payload.get('oldSectionId', ''))).strip()
    new_course_code = str(payload.get('new_course_code', payload.get('newCourseCode', payload.get('course_code', '')))).strip()
    new_section_id = str(payload.get('new_section_id', payload.get('newSectionId', payload.get('section_id', '')))).strip()

    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if not old_course_code or not old_section_id or not new_course_code or not new_section_id:
        return JsonResponse(
            {
                'error': 'old_course_code, old_section_id, new_course_code, and new_section_id are required.',
            },
            status=400,
        )

    if old_course_code == new_course_code and old_section_id == new_section_id:
        return JsonResponse({'status': 'unchanged'}, status=200)

    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                if not _student_exists(cursor, student_id):
                    return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)

                cursor.execute(
                    '''
                    SELECT 1
                    FROM takes
                    WHERE student_id = %s AND course_code = %s AND section_id = %s;
                    ''',
                    [student_id, old_course_code, old_section_id],
                )
                if cursor.fetchone() is None:
                    return JsonResponse({'error': 'Old course selection not found in student schedule.'}, status=404)

                cursor.execute(
                    '''
                    SELECT quota FROM section WHERE course_code = %s AND section_id = %s;
                    ''',
                    [new_course_code, new_section_id],
                )
                new_quota_row = cursor.fetchone()
                if new_quota_row is None:
                    return JsonResponse({'error': 'Target course section not found.'}, status=404)
                new_quota = new_quota_row[0]

                cursor.execute(
                    '''
                    SELECT COUNT(*) FROM takes WHERE course_code = %s AND section_id = %s;
                    ''',
                    [new_course_code, new_section_id],
                )
                new_enrollment = cursor.fetchone()[0]
                if new_enrollment >= new_quota:
                    return JsonResponse({'error': 'Target course section is full. No quota available.'}, status=409)

                conflicts = _check_course_conflicts(
                    cursor,
                    student_id,
                    new_course_code,
                    new_section_id,
                    exclude_course_code=old_course_code,
                    exclude_section_id=old_section_id,
                )
                if conflicts:
                    return JsonResponse(
                        {
                            'error': 'Schedule overlap detected. Course was not updated.',
                            'conflicts': conflicts,
                        },
                        status=409,
                    )

                cursor.execute(
                    '''
                    DELETE FROM takes
                    WHERE student_id = %s AND course_code = %s AND section_id = %s;
                    ''',
                    [student_id, old_course_code, old_section_id],
                )

                cursor.execute(
                    '''
                    INSERT INTO takes (student_id, course_code, section_id)
                    VALUES (%s, %s, %s);
                    ''',
                    [student_id, new_course_code, new_section_id],
                )
    except IntegrityError as exc:
        return JsonResponse({'error': f'Failed to update course: {exc}'}, status=409)

    return JsonResponse(
        {
            'status': 'updated',
            'student_id': student_id,
            'old': {'course_code': old_course_code, 'section_id': old_section_id},
            'new': {'course_code': new_course_code, 'section_id': new_section_id},
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(['DELETE'])
def remove_course(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    course_code = str(payload.get('course_code', payload.get('courseCode', ''))).strip()
    section_id = str(payload.get('section_id', payload.get('sectionId', ''))).strip()

    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)
    if not course_code or not section_id:
        return JsonResponse({'error': 'course_code and section_id are required.'}, status=400)

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)

            cursor.execute(
                '''
                DELETE FROM takes
                WHERE student_id = %s AND course_code = %s AND section_id = %s;
                ''',
                [student_id, course_code, section_id],
            )
            deleted = cursor.rowcount

    if not deleted:
        return JsonResponse({'error': 'Course selection not found in student schedule.'}, status=404)

    return JsonResponse(
        {
            'status': 'removed',
            'student_id': student_id,
            'course_code': course_code,
            'section_id': section_id,
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(['POST'])
def add_event(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON body.'}, status=400)

    student_id = _student_id(request, payload)
    if not student_id:
        return JsonResponse({'error': 'Missing student_id (X-Student-Id header or payload).'}, status=400)

    event_data, error = _event_payload_to_model(payload)
    if error:
        return JsonResponse({'error': error}, status=400)

    event_id = str(uuid.uuid4())

    with transaction.atomic():
        with connection.cursor() as cursor:
            if not _student_exists(cursor, student_id):
                return JsonResponse({'error': 'Student not found for provided student_id.'}, status=404)

            if event_data['kind'] == 'one-time':
                conflicts = _check_one_time_event_conflicts(
                    cursor,
                    student_id,
                    event_data['date'],
                    event_data['start_time'],
                    event_data['end_time'],
                )
            else:
                conflicts = _check_weekly_event_conflicts(
                    cursor,
                    student_id,
                    event_data['start_time'],
                    event_data['end_time'],
                    event_data['byday_codes'],
                )

            if conflicts:
                return JsonResponse(
                    {
                        'error': 'Schedule overlap detected. Event was not added.',
                        'conflicts': conflicts,
                    },
                    status=409,
                )

            cursor.execute(
                '''
                INSERT INTO event (event_id, title, date, start_time, end_time, recurrence_rule)
                VALUES (%s, %s, %s, %s, %s, %s);
                ''',
                [
                    event_id,
                    event_data['title'],
                    event_data['date'],
                    event_data['start_time'],
                    event_data['end_time'],
                    event_data['recurrence_rule'],
                ],
            )
            cursor.execute(
                '''
                INSERT INTO personal_event (event_id, note, student_id)
                VALUES (%s, %s, %s);
                ''',
                [event_id, event_data['note'], student_id],
            )

    return JsonResponse(
        {
            'status': 'added',
            'event_id': event_id,
            'student_id': student_id,
        },
        status=201,
    )


@csrf_exempt
@require_http_methods(['PUT'])
def update_event(request, event_id):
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

            cursor.execute(
                '''
                SELECT
                    e.title,
                    e.date,
                    e.start_time,
                    e.end_time,
                    e.recurrence_rule,
                    pe.note
                FROM event e
                JOIN personal_event pe ON pe.event_id = e.event_id
                WHERE e.event_id = %s
                  AND pe.student_id = %s;
                ''',
                [event_id, student_id],
            )
            current = cursor.fetchone()
            if current is None:
                return JsonResponse({'error': 'Event not found for this student.'}, status=404)

            current_model = {
                'title': current[0],
                'date': current[1].isoformat() if current[1] else None,
                'start_time': _time_str(current[2]),
                'end_time': _time_str(current[3]),
                'kind': 'weekly' if current[4] and current[4].startswith('FREQ=WEEKLY') else 'one-time',
                'by_days': [BYDAY_TO_DAY.get(code, code) for code in _parse_recurrence_rule(current[4])],
                'note': current[5] or '',
            }

            event_data, error = _event_payload_to_model(payload, existing=current_model)
            if error:
                return JsonResponse({'error': error}, status=400)

            if event_data['kind'] == 'one-time':
                conflicts = _check_one_time_event_conflicts(
                    cursor,
                    student_id,
                    event_data['date'],
                    event_data['start_time'],
                    event_data['end_time'],
                    exclude_event_id=event_id,
                )
            else:
                conflicts = _check_weekly_event_conflicts(
                    cursor,
                    student_id,
                    event_data['start_time'],
                    event_data['end_time'],
                    event_data['byday_codes'],
                    exclude_event_id=event_id,
                )

            if conflicts:
                return JsonResponse(
                    {
                        'error': 'Schedule overlap detected. Event was not updated.',
                        'conflicts': conflicts,
                    },
                    status=409,
                )

            cursor.execute(
                '''
                UPDATE event
                SET title = %s,
                    date = %s,
                    start_time = %s,
                    end_time = %s,
                    recurrence_rule = %s
                WHERE event_id = %s;
                ''',
                [
                    event_data['title'],
                    event_data['date'],
                    event_data['start_time'],
                    event_data['end_time'],
                    event_data['recurrence_rule'],
                    event_id,
                ],
            )
            cursor.execute(
                '''
                UPDATE personal_event
                SET note = %s
                WHERE event_id = %s
                  AND student_id = %s;
                ''',
                [event_data['note'], event_id, student_id],
            )

    return JsonResponse({'status': 'updated', 'event_id': event_id, 'student_id': student_id}, status=200)


@csrf_exempt
@require_http_methods(['DELETE'])
def remove_event(request, event_id):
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
            if not _event_owned_by_student(cursor, event_id, student_id):
                return JsonResponse({'error': 'Event not found for this student.'}, status=404)

            cursor.execute(
                '''
                DELETE FROM event
                WHERE event_id = %s;
                ''',
                [event_id],
            )

    return JsonResponse({'status': 'removed', 'event_id': event_id, 'student_id': student_id}, status=200)
