CREATE OR REPLACE VIEW view_category_analytics AS
SELECT
    COALESCE(g.category, 'Uncategorized') AS category,
    COUNT(DISTINCT g.group_id) AS num_groups,
    MIN(grp_sizes.member_count) AS min_members,
    MAX(grp_sizes.member_count) AS max_members,
    ROUND(AVG(grp_sizes.member_count), 1) AS avg_members
FROM (
    SELECT g_inner.group_id, g_inner.category, COUNT(gm.student_id) AS member_count
    FROM "group" g_inner
    LEFT JOIN group_member gm ON g_inner.group_id = gm.group_id
    GROUP BY g_inner.group_id, g_inner.category
) AS grp_sizes
JOIN "group" g ON g.group_id = grp_sizes.group_id
GROUP BY COALESCE(g.category, 'Uncategorized')
ORDER BY num_groups DESC;


CREATE OR REPLACE VIEW view_member_engagement AS
SELECT
    student_id,
    COUNT(group_id) AS total_groups_joined
FROM group_member
GROUP BY student_id;
