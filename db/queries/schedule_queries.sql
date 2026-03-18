-- CS353 Project - Section 2.3-B
-- Personal Schedule Management SQL
--
-- Covers:
-- 1) course search/filtering
-- 2) add/remove course
-- 3) add/remove one-time event
-- 4) add/remove periodic event
-- 5) overlap checks before inserts

-- =========================================================
-- A) SEARCH / FILTER COURSES
-- =========================================================

SELECT
    c.course_code,
    c.course_name,
    c.dept_code,
    s.section_id,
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
FROM course c
JOIN section s
  ON s.course_code = c.course_code
JOIN schedule_slot ss
  ON ss.course_code = s.course_code
 AND ss.section_id = s.section_id
WHERE ($1 IS NULL OR c.course_code ILIKE '%' || $1 || '%'
               OR c.course_name ILIKE '%' || $1 || '%')
  AND ($2 IS NULL OR c.dept_code = $2)
  AND ($3 IS NULL OR ss.day = $3)
  AND ($4 IS NULL OR ss.start_time >= $4)
GROUP BY
    c.course_code,
    c.course_name,
    c.dept_code,
    s.section_id,
    s.instructor,
    s.quota
ORDER BY c.course_code, s.section_id;

-- =========================================================
-- B) ADD / REMOVE COURSE
-- =========================================================

INSERT INTO takes (student_id, course_code, section_id)
VALUES ($1, $2, $3);

DELETE FROM takes
WHERE student_id = $1
  AND course_code = $2
  AND section_id = $3;

-- =========================================================
-- C) ADD / REMOVE PERSONAL EVENTS
-- =========================================================

-- C1) Add one-time event
INSERT INTO event (event_id, title, date, start_time, end_time, recurrence_rule)
VALUES ($1, $2, $3, $4, $5, NULL);

INSERT INTO personal_event (event_id, note, student_id)
VALUES ($1, $6, $7);

-- C2) Add weekly / periodic event
INSERT INTO event (event_id, title, date, start_time, end_time, recurrence_rule)
VALUES ($1, $2, $3, $4, $5, $6);

INSERT INTO personal_event (event_id, note, student_id)
VALUES ($1, $7, $8);

-- C3) Remove personal event owned by a student
DELETE FROM event
WHERE event_id = $1
  AND EXISTS (
      SELECT 1
      FROM personal_event pe
      WHERE pe.event_id = event.event_id
        AND pe.student_id = $2
  );

-- =========================================================
-- D) OVERLAP CHECKS
-- =========================================================

-- D1) Before adding a course
WITH candidate_slots AS (
    SELECT ss.day, ss.start_time, ss.end_time
    FROM schedule_slot ss
    WHERE ss.course_code = $2
      AND ss.section_id = $3
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code AS conflicting_id,
        cs.day,
        cs.start_time,
        cs.end_time
    FROM candidate_slots cs
    JOIN takes t
      ON t.student_id = $1
    JOIN schedule_slot existing_ss
      ON existing_ss.course_code = t.course_code
     AND existing_ss.section_id = t.section_id
     AND existing_ss.day = cs.day
     AND cs.start_time < existing_ss.end_time
     AND cs.end_time > existing_ss.start_time
),
one_time_event_conflicts AS (
    SELECT
        'one_time_event' AS conflict_type,
        e.event_id AS conflicting_id,
        cs.day,
        cs.start_time,
        cs.end_time
    FROM candidate_slots cs
    JOIN personal_event pe
      ON pe.student_id = $1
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
        cs.start_time,
        cs.end_time
    FROM candidate_slots cs
    JOIN personal_event pe
      ON pe.student_id = $1
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%'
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

-- D2) Before adding a one-time event
WITH new_event AS (
    SELECT
        $2::date AS event_date,
        TRIM(TO_CHAR($2::date, 'Dy')) AS event_day,
        $3::time AS start_time,
        $4::time AS end_time
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code AS conflicting_id
    FROM new_event ne
    JOIN takes t
      ON t.student_id = $1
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
        e.event_id AS conflicting_id
    FROM new_event ne
    JOIN personal_event pe
      ON pe.student_id = $1
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule IS NULL
     AND e.date = ne.event_date
     AND ne.start_time < e.end_time
     AND ne.end_time > e.start_time
),
periodic_event_conflicts AS (
    SELECT
        'periodic_event' AS conflict_type,
        e.event_id AS conflicting_id
    FROM new_event ne
    JOIN personal_event pe
      ON pe.student_id = $1
    JOIN event e
      ON e.event_id = pe.event_id
     AND e.recurrence_rule LIKE 'FREQ=WEEKLY%'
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

-- D3) Before adding a weekly event
WITH new_event AS (
    SELECT
        $2::time AS start_time,
        $3::time AS end_time,
        $4::text[] AS byday_codes
),
expanded_days AS (
    SELECT unnest(byday_codes) AS byday_code
    FROM new_event
),
course_conflicts AS (
    SELECT
        'course' AS conflict_type,
        t.course_code AS conflicting_id,
        expanded_days.byday_code
    FROM new_event ne
    JOIN expanded_days
      ON TRUE
    JOIN takes t
      ON t.student_id = $1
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
        'event' AS conflict_type,
        e.event_id AS conflicting_id,
        expanded_days.byday_code
    FROM new_event ne
    JOIN expanded_days
      ON TRUE
    JOIN personal_event pe
      ON pe.student_id = $1
    JOIN event e
      ON e.event_id = pe.event_id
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
