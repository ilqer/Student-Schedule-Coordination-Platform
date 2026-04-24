import json
from django.db import connection
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt
from datetime import datetime

@csrf_exempt
@require_http_methods(['GET'])
def fetch_messages(request, group_id):
    student_id = request.GET.get('student_id')
    search = request.GET.get('search', '').strip()
    offset = int(request.GET.get('offset', 0))
    limit = int(request.GET.get('limit', 50))

    if not student_id:
        return JsonResponse({'error': 'student_id is required'}, status=401)

    with connection.cursor() as cursor:
        # B1 Check membership
        cursor.execute(
            '''
            SELECT 1
            FROM group_member gm
            WHERE gm.student_id = %s
              AND gm.group_id = %s;
            ''', [student_id, group_id]
        )
        if cursor.fetchone() is None:
            return JsonResponse({'error': 'Not a member'}, status=403)

        matches_info = []

        if search:
            # Find ALL matching messages and their overall offsets
            cursor.execute(
                '''
                SELECT 
                    match.message_id,
                    (SELECT COUNT(*) 
                     FROM message m2 
                     WHERE m2.group_id = %s 
                       AND (m2.timestamp > match.timestamp OR (m2.timestamp = match.timestamp AND m2.message_id >= match.message_id))) as row_num
                FROM message match
                WHERE match.group_id = %s AND match.content ILIKE %s
                ORDER BY match.timestamp DESC, match.message_id DESC;
                ''', [group_id, group_id, f"%{search}%"]
            )
            for m_row in cursor.fetchall():
                matches_info.append({
                    'message_id': m_row[0],
                    'row_num': m_row[1]
                })

            # If standard offset wasn't requested directly but search was, update initial offset to center first match
            if matches_info and request.GET.get('offset', None) is None:
                offset = max(0, matches_info[0]['row_num'] - (limit // 2))

        base_query = "WHERE m.group_id = %s"
        params = [group_id, limit, offset]

        cursor.execute(
            f'''
            SELECT *
            FROM (
                SELECT
                    m.message_id,
                    m.student_id,
                    s.name AS sender_name,
                    m.content,
                    m.timestamp,
                    m.is_edited
                FROM message m
                JOIN student s ON s.student_id = m.student_id
                {base_query}
                ORDER BY m.timestamp DESC, m.message_id DESC
                LIMIT %s OFFSET %s
            ) AS recent
            ORDER BY recent.timestamp ASC, recent.message_id ASC;
            ''', params
        )
        
        messages = []
        for row in cursor.fetchall():
            msg_id, sender_id, sender_name, content, ts, is_edited = row
            # Ensure correct display timezone/format
            formatted_time = ts.strftime('%H:%M') if ts else ''

            messages.append({
                'id': msg_id,
                'senderId': sender_id,
                'senderName': sender_name,
                'text': content,
                'timestamp': formatted_time,
                'rawTimestamp': ts.isoformat() if ts else None,
                'isOwn': sender_id == student_id,
                'isEdited': is_edited,
                'utcNow': datetime.utcnow().isoformat() + 'Z' # Help UI diff calculation
            })

    return JsonResponse({'messages': messages, 'matches': matches_info, 'new_offset': offset}, status=200)
