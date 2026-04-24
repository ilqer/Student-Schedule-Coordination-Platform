-- CS353 Project - Section 2.3 (No UI)
-- Authentication (student login/register) and Group Chat SQL.
--
-- Notes:
-- 1) Parameters use PostgreSQL positional placeholders ($1, $2, ...).
-- 2) Password hashing is done in backend code; SQL stores only password_hash.
-- 3) There is no separate system-admin login in the ER model. "Admin" is contextual
--    to a group and can be checked via admin_member.

-- =========================================================
-- A) LOGIN / REGISTER (STANDARD FUNCTIONALITY)
-- =========================================================

-- A1) Register a student account
INSERT INTO student (student_id, email, name, password_hash)
VALUES ($1, $2, $3, $4);

-- A2) Retrieve credentials for login validation by email
SELECT student_id, name, password_hash
FROM student
WHERE email = $1;

-- A3) Optional pre-checks to return user-friendly errors
-- Duplicate email check
SELECT 1
FROM student
WHERE email = $1;

-- Duplicate student_id check
SELECT 1
FROM student
WHERE student_id = $1;

-- A4) Contextual admin check (group-specific; not a separate login)
-- Returns a row if the logged-in student is admin in the target group.
SELECT 1
FROM admin_member am
WHERE am.student_id = $1
  AND am.group_id = $2;

-- =========================================================
-- B) GROUP CHAT (ADDITIONAL FUNCTIONALITY)
-- =========================================================

-- B1) Verify that the sender is a member of the group before writing/reading chat
SELECT 1
FROM group_member gm
WHERE gm.student_id = $1
  AND gm.group_id = $2;

-- B2) Send message
-- message_id can be generated in backend (UUID/string).
INSERT INTO message (message_id, group_id, student_id, content, timestamp)
VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP);

-- B3) Retrieve full chat history for one group (oldest -> newest)
SELECT
    m.message_id,
    m.student_id,
    s.name AS sender_name,
    m.content,
    m.timestamp
FROM message m
JOIN student s ON s.student_id = m.student_id
WHERE m.group_id = $1
ORDER BY m.timestamp ASC, m.message_id ASC;

-- B4) Retrieve latest N messages for initial chat load (newest-first subquery, then UI order)
SELECT *
FROM (
    SELECT
        m.message_id,
        m.student_id,
        s.name AS sender_name,
        m.content,
        m.timestamp
    FROM message m
    JOIN student s ON s.student_id = m.student_id
    WHERE m.group_id = $1
    ORDER BY m.timestamp DESC, m.message_id DESC
    LIMIT $2
) AS recent
ORDER BY recent.timestamp ASC, recent.message_id ASC;

-- B5) Poll messages after the last seen timestamp (simple incremental fetch)
SELECT
    m.message_id,
    m.student_id,
    s.name AS sender_name,
    m.content,
    m.timestamp
FROM message m
JOIN student s ON s.student_id = m.student_id
WHERE m.group_id = $1
  AND m.timestamp > $2
ORDER BY m.timestamp ASC, m.message_id ASC;

-- B6) Optional message edit by original sender
UPDATE message
SET content = $1,
    timestamp = CURRENT_TIMESTAMP,
    is_edited = TRUE
WHERE message_id = $2
  AND student_id = $3
  AND group_id = $4;

-- B7) Optional message delete by original sender
DELETE FROM message
WHERE message_id = $1
  AND student_id = $2
  AND group_id = $3;

-- Performance optimization recommendation for chat history queries:
-- Create a composite index to accelerate filtering and ordering by group + time.
CREATE INDEX IF NOT EXISTS idx_message_group_timestamp
ON message (group_id, timestamp);


