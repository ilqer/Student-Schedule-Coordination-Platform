-- CS353 Project - Section 2.3 Part C
-- Group Dynamics SQL (executable templates for backend integration)
-- Placeholder style: %(param_name)s

-- =========================================================
-- A) GROUP FORMATION + ADMIN ASSIGNMENT
-- =========================================================

-- name: create_group
INSERT INTO "group" (group_id, name, category, description)
VALUES (%(group_id)s, %(name)s, %(category)s, %(description)s);

-- name: add_group_member
INSERT INTO group_member (student_id, group_id, joined_at)
VALUES (%(student_id)s, %(group_id)s, CURRENT_TIMESTAMP);

-- name: add_admin_member
INSERT INTO admin_member (student_id, group_id, admin_notes)
VALUES (%(student_id)s, %(group_id)s, %(admin_notes)s);

-- name: list_group_events
SELECT
    ge.event_id,
    e.title,
    e.date,
    e.start_time,
    e.end_time,
    ge.location,
    ge.approval_status,
    ge.organizer_student_id,
    s.name AS organizer_name,
    COALESCE(inv.response_status, 'pending') AS my_response_status,
    COALESCE(stats.accepted_count, 0) AS accepted_count,
    COALESCE(stats.rejected_count, 0) AS rejected_count,
    COALESCE(stats.pending_count, 0) AS pending_count
FROM group_event ge
JOIN event e
  ON e.event_id = ge.event_id
JOIN student s
  ON s.student_id = ge.organizer_student_id
LEFT JOIN invited_to inv
  ON inv.event_id = ge.event_id
 AND inv.group_id = ge.organizer_group_id
 AND inv.student_id = %(student_id)s
LEFT JOIN (
    SELECT
        event_id,
        group_id,
        COUNT(*) FILTER (WHERE response_status = 'accepted') AS accepted_count,
        COUNT(*) FILTER (WHERE response_status = 'rejected') AS rejected_count,
        COUNT(*) FILTER (WHERE response_status = 'pending') AS pending_count
    FROM invited_to
    GROUP BY event_id, group_id
) stats
  ON stats.event_id = ge.event_id
 AND stats.group_id = ge.organizer_group_id
WHERE ge.organizer_group_id = %(group_id)s
ORDER BY e.date ASC, e.start_time ASC, e.title ASC;

-- name: create_group_event
INSERT INTO event (event_id, title, date, start_time, end_time, recurrence_rule)
VALUES (%(event_id)s, %(title)s, %(date)s, %(start_time)s, %(end_time)s, NULL);

-- name: create_group_event_record
INSERT INTO group_event (event_id, location, approval_status, organizer_student_id, organizer_group_id)
VALUES (%(event_id)s, %(location)s, %(approval_status)s, %(organizer_student_id)s, %(organizer_group_id)s);

-- name: invite_group_members_to_event
INSERT INTO invited_to (student_id, group_id, event_id, response_status)
SELECT student_id, group_id, %(event_id)s, %(response_status)s
FROM group_member
WHERE group_id = %(group_id)s;

-- name: invite_member_to_existing_group_events
INSERT INTO invited_to (student_id, group_id, event_id, response_status)
SELECT %(student_id)s, ge.organizer_group_id, ge.event_id, %(response_status)s
FROM group_event ge
WHERE ge.organizer_group_id = %(group_id)s
ON CONFLICT (student_id, group_id, event_id) DO NOTHING;

-- name: ensure_single_event_invitation
INSERT INTO invited_to (student_id, group_id, event_id, response_status)
VALUES (%(student_id)s, %(group_id)s, %(event_id)s, %(response_status)s)
ON CONFLICT (student_id, group_id, event_id) DO NOTHING;

-- name: event_invitation_exists
SELECT 1
FROM invited_to
WHERE student_id = %(student_id)s
  AND group_id = %(group_id)s
  AND event_id = %(event_id)s;

-- name: group_event_exists
SELECT 1
FROM group_event
WHERE event_id = %(event_id)s
  AND organizer_group_id = %(group_id)s;

-- name: group_event_details
SELECT e.title, e.date, e.start_time, e.end_time, ge.location, ge.approval_status
FROM group_event ge
JOIN event e ON e.event_id = ge.event_id
WHERE ge.event_id = %(event_id)s
  AND ge.organizer_group_id = %(group_id)s;

-- name: update_event_invitation_response
UPDATE invited_to
SET response_status = %(response_status)s
WHERE student_id = %(student_id)s
  AND group_id = %(group_id)s
  AND event_id = %(event_id)s;

-- =========================================================
-- B) GROUP SEARCH / FILTER / SORT + JOIN REQUEST
-- =========================================================

-- name: search_groups
SELECT
    g.group_id,
    g.name,
    g.category,
    g.description,
    COUNT(DISTINCT gm.student_id) AS member_count,
    MAX(gm.joined_at) AS latest_joined_at,
    COALESCE(
        STRING_AGG(
            DISTINCT (admin_s.name || ' (' || admin_s.student_id || ', ' || admin_s.email || ')'),
            ' | '
        ) FILTER (WHERE admin_s.student_id IS NOT NULL),
        ''
    ) AS admin_summary,
    EXISTS (
        SELECT 1
        FROM group_member gm2
        WHERE gm2.group_id = g.group_id
          AND gm2.student_id = %(student_id)s
    ) AS is_member,
    EXISTS (
        SELECT 1
        FROM join_request jr2
        WHERE jr2.group_id = g.group_id
          AND jr2.student_id = %(student_id)s
          AND jr2.status = 'pending'
    ) AS has_pending_request
FROM "group" g
LEFT JOIN group_member gm
  ON gm.group_id = g.group_id
LEFT JOIN admin_member am
  ON am.group_id = g.group_id
LEFT JOIN student admin_s
  ON admin_s.student_id = am.student_id
WHERE (
    %(name)s = '' OR g.name ILIKE '%%' || %(name)s || '%%'
) AND (
    %(category_query)s = '' OR COALESCE(g.category, '') ILIKE '%%' || %(category_query)s || '%%'
) AND (
    %(description)s = '' OR COALESCE(g.description, '') ILIKE '%%' || %(description)s || '%%'
)
GROUP BY g.group_id, g.name, g.category, g.description
HAVING (
    %(min_members)s IS NULL OR COUNT(DISTINCT gm.student_id) >= %(min_members)s
) AND (
    %(max_members)s IS NULL OR COUNT(DISTINCT gm.student_id) <= %(max_members)s
) AND (
    %(created_after)s IS NULL OR MIN(gm.joined_at) >= %(created_after)s::timestamp
) AND (
    %(created_before)s IS NULL OR MIN(gm.joined_at) <= %(created_before)s::timestamp
)
ORDER BY
    CASE WHEN %(sort_by)s = 'name_asc' THEN g.name END ASC,
    CASE WHEN %(sort_by)s = 'name_desc' THEN g.name END DESC,
    CASE WHEN %(sort_by)s = 'member_count_desc' THEN COUNT(DISTINCT gm.student_id) END DESC,
    CASE WHEN %(sort_by)s = 'recent_activity_desc' THEN MAX(gm.joined_at) END DESC NULLS LAST,
    g.name ASC;

-- name: update_group_metadata
UPDATE "group"
SET
    name = %(name)s,
    category = %(category)s,
    description = %(description)s
WHERE group_id = %(group_id)s;

-- name: list_group_categories
SELECT DISTINCT category
FROM "group"
WHERE category IS NOT NULL
  AND category <> ''
ORDER BY category ASC;

-- name: get_pending_join_request
SELECT jr.request_id
FROM join_request jr
WHERE jr.group_id = %(group_id)s
  AND jr.student_id = %(student_id)s
  AND jr.status = 'pending'
LIMIT 1;

-- name: insert_join_request
INSERT INTO join_request (request_id, requested_at, status, decided_at, student_id, group_id)
VALUES (%(request_id)s, CURRENT_TIMESTAMP, 'pending', NULL, %(student_id)s, %(group_id)s);

-- name: list_pending_join_requests
SELECT
    jr.request_id,
    jr.student_id,
    s.name,
    s.email,
    jr.requested_at
FROM join_request jr
JOIN student s ON s.student_id = jr.student_id
WHERE jr.group_id = %(group_id)s
  AND jr.status = 'pending'
ORDER BY jr.requested_at ASC;

-- name: decide_join_request
UPDATE join_request
SET status = %(status)s,
    decided_at = CURRENT_TIMESTAMP
WHERE group_id = %(group_id)s
  AND request_id = %(request_id)s
  AND status = 'pending'
RETURNING request_id, student_id, status;

-- =========================================================
-- C) MEMBERSHIP + ADMIN GUARDS
-- =========================================================

-- name: is_group_member
SELECT 1
FROM group_member
WHERE group_id = %(group_id)s
  AND student_id = %(student_id)s;

-- name: student_exists
SELECT 1
FROM student
WHERE student_id = %(student_id)s;

-- name: group_exists
SELECT 1
FROM "group"
WHERE group_id = %(group_id)s;

-- name: is_group_admin
SELECT 1
FROM admin_member
WHERE group_id = %(group_id)s
  AND student_id = %(student_id)s;

-- name: count_group_members
SELECT COUNT(*) AS member_count
FROM group_member
WHERE group_id = %(group_id)s;

-- name: count_group_admins
SELECT COUNT(*) AS admin_count
FROM admin_member
WHERE group_id = %(group_id)s;

-- name: list_group_members
SELECT
    gm.student_id,
    s.name,
    s.email,
    gm.joined_at,
    EXISTS (
        SELECT 1
        FROM admin_member am
        WHERE am.group_id = gm.group_id
          AND am.student_id = gm.student_id
    ) AS is_admin
FROM group_member gm
JOIN student s ON s.student_id = gm.student_id
WHERE gm.group_id = %(group_id)s
ORDER BY is_admin DESC, s.name ASC;

-- name: remove_member_admin_role
DELETE FROM admin_member
WHERE group_id = %(group_id)s
  AND student_id = %(student_id)s;

-- name: remove_group_member
DELETE FROM group_member
WHERE group_id = %(group_id)s
  AND student_id = %(student_id)s;

-- =========================================================
-- D) COLLECTIVE AVAILABILITY / CONFLICT AGGREGATION
-- =========================================================

-- name: group_availability_by_interval
WITH params AS (
    SELECT
        %(group_id)s::text AS group_id,
        %(day)s::text AS day,
        %(start_time)s::time AS start_time,
        %(end_time)s::time AS end_time,
        %(slot_minutes)s::int AS slot_minutes
),
base_date AS (
    SELECT DATE '2026-01-05' AS dt
),
slots AS (
    SELECT
        gs AS slot_start,
        gs + make_interval(mins => p.slot_minutes) AS slot_end
    FROM params p
    CROSS JOIN base_date bd
    CROSS JOIN LATERAL generate_series(
        bd.dt + p.start_time,
        bd.dt + p.end_time - make_interval(mins => p.slot_minutes),
        make_interval(mins => p.slot_minutes)
    ) gs
),
group_members AS (
    SELECT gm.student_id
    FROM group_member gm
    JOIN params p ON p.group_id = gm.group_id
),
member_slots AS (
    SELECT
        gm.student_id,
        s.slot_start,
        s.slot_end
    FROM group_members gm
    CROSS JOIN slots s
),
course_conflicts AS (
    SELECT DISTINCT
        ms.student_id,
        ms.slot_start,
        ms.slot_end
    FROM member_slots ms
    JOIN params p ON TRUE
    JOIN takes t
      ON t.student_id = ms.student_id
    JOIN schedule_slot ss
      ON ss.course_code = t.course_code
     AND ss.section_id = t.section_id
     AND ss.day = p.day
    JOIN base_date bd ON TRUE
    WHERE ms.slot_start < (bd.dt + ss.end_time)
      AND ms.slot_end > (bd.dt + ss.start_time)
),
one_time_event_conflicts AS (
    SELECT DISTINCT
        ms.student_id,
        ms.slot_start,
        ms.slot_end
    FROM member_slots ms
    JOIN params p ON TRUE
    JOIN personal_event pe
      ON pe.student_id = ms.student_id
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule IS NULL
    JOIN base_date bd ON TRUE
    WHERE TRIM(TO_CHAR(e.date, 'Dy')) = p.day
      AND ms.slot_start < (bd.dt + e.end_time)
      AND ms.slot_end > (bd.dt + e.start_time)
),
weekly_event_conflicts AS (
    SELECT DISTINCT
        ms.student_id,
        ms.slot_start,
        ms.slot_end
    FROM member_slots ms
    JOIN params p ON TRUE
    JOIN personal_event pe
      ON pe.student_id = ms.student_id
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%%'
    JOIN LATERAL regexp_match(e.recurrence_rule, 'BYDAY=([A-Z,]+)') matched_days ON TRUE
    JOIN base_date bd ON TRUE
    WHERE CASE p.day
              WHEN 'Mon' THEN 'MO'
              WHEN 'Tue' THEN 'TU'
              WHEN 'Wed' THEN 'WE'
              WHEN 'Thu' THEN 'TH'
              WHEN 'Fri' THEN 'FR'
              WHEN 'Sat' THEN 'SA'
              WHEN 'Sun' THEN 'SU'
          END = ANY (string_to_array(matched_days[1], ','))
      AND ms.slot_start < (bd.dt + e.end_time)
      AND ms.slot_end > (bd.dt + e.start_time)
),
all_conflicts AS (
    SELECT * FROM course_conflicts
    UNION
    SELECT * FROM one_time_event_conflicts
    UNION
    SELECT * FROM weekly_event_conflicts
),
member_count AS (
    SELECT COUNT(*) AS total_members
    FROM group_members
)
SELECT
    TO_CHAR(s.slot_start::time, 'HH24:MI') AS slot_start,
    TO_CHAR(s.slot_end::time, 'HH24:MI') AS slot_end,
    mc.total_members,
    COUNT(DISTINCT ac.student_id) AS conflicts_count,
    mc.total_members - COUNT(DISTINCT ac.student_id) AS available_count,
    COALESCE(ARRAY_AGG(DISTINCT ac.student_id) FILTER (WHERE ac.student_id IS NOT NULL), '{}') AS conflicting_member_ids
FROM slots s
CROSS JOIN member_count mc
LEFT JOIN all_conflicts ac
  ON ac.slot_start = s.slot_start
 AND ac.slot_end = s.slot_end
GROUP BY s.slot_start, s.slot_end, mc.total_members
ORDER BY s.slot_start ASC;

-- =========================================================
-- E) INDEX RECOMMENDATIONS
-- =========================================================

-- name: idx_group_member_lookup
CREATE INDEX IF NOT EXISTS idx_group_member_group_student
ON group_member (group_id, student_id);

-- name: idx_admin_member_lookup
CREATE INDEX IF NOT EXISTS idx_admin_member_group_student
ON admin_member (group_id, student_id);

-- name: idx_join_request_pending
CREATE INDEX IF NOT EXISTS idx_join_request_group_student_status
ON join_request (group_id, student_id, status);

-- name: idx_schedule_slot_lookup
CREATE INDEX IF NOT EXISTS idx_schedule_slot_day_course_section
ON schedule_slot (day, course_code, section_id, start_time, end_time);

-- name: idx_takes_student
CREATE INDEX IF NOT EXISTS idx_takes_student
ON takes (student_id, course_code, section_id);

-- name: idx_personal_event_student
CREATE INDEX IF NOT EXISTS idx_personal_event_student
ON personal_event (student_id, event_id);

-- =========================================================
-- F) DETAILED REPORTS (COMPLEX COMPLIANT)
-- =========================================================

-- name: is_global_admin
SELECT 1 FROM admin_member WHERE student_id = %(student_id)s LIMIT 1;

-- name: get_group_basic_info
SELECT name, category, description,
  (SELECT COUNT(*) FROM group_member WHERE group_id = %(group_id)s) as total_size
FROM "group" WHERE group_id = %(group_id)s;

-- name: get_global_report_stats
SELECT category, num_groups, min_members, max_members, avg_members
FROM view_category_analytics
ORDER BY num_groups DESC;

-- name: get_specific_group_report_stats
WITH member_platform_stats AS (
    SELECT 
        gm_local.student_id,
        CASE WHEN am.student_id IS NOT NULL THEN 'Admin' ELSE 'Member' END as local_role,
        vme.total_groups_joined
    FROM group_member gm_local
    LEFT JOIN admin_member am ON gm_local.group_id = am.group_id AND gm_local.student_id = am.student_id
    JOIN view_member_engagement vme ON gm_local.student_id = vme.student_id
    WHERE gm_local.group_id = %(group_id)s
)
SELECT 
    local_role, 
    COUNT(*) as people_count, 
    MIN(total_groups_joined) as min_groups_joined, 
    MAX(total_groups_joined) as max_groups_joined, 
    ROUND(AVG(total_groups_joined), 1) as avg_groups_joined
FROM member_platform_stats 
GROUP BY local_role
ORDER BY local_role;
