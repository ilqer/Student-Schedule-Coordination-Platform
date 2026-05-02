import json
import uuid
from urllib.parse import parse_qs
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.db import connection
from django.utils import timezone
class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.group_id = self.scope['url_route']['kwargs']['group_id']
        self.room_group_name = f'chat_{self.group_id}'
        query_string = self.scope['query_string'].decode()
        query_params = parse_qs(query_string)
        self.student_id = query_params.get('student_id', [None])[0]
        if not self.student_id:
            await self.close()
            return
        is_member = await self.verify_membership(self.student_id, self.group_id)
        if not is_member:
            await self.close()
            return
        await self.accept()
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            return
        
        try:
            action = data.get('action', 'send_message')
            if action == 'send_message':
                content = data.get('message')
                if not content: return
                msg_id, sender_name, timestamp, raw_ts = await self.save_message(self.student_id, self.group_id, content)
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_message',
                        'message': content,
                        'student_id': self.student_id,
                        'sender_name': sender_name,
                        'message_id': msg_id,
                        'timestamp': timestamp,
                        'rawTimestamp': raw_ts,
                        'utcNow': timezone.now().isoformat(),
                        'action': 'new_message',
                        'group_id': self.group_id
                    }
                )
            elif action == 'edit_message':
                msg_id = data.get('message_id')
                new_content = data.get('content')
                if msg_id and new_content:
                    updated = await self.edit_db_message(self.student_id, self.group_id, msg_id, new_content)
                    if updated:
                        await self.channel_layer.group_send(
                            self.room_group_name,
                            {
                                'type': 'chat_message',
                                'action': 'message_edited',
                                'message_id': msg_id,
                                'content': new_content,
                                'group_id': self.group_id
                            }
                        )
            elif action == 'delete_message':
                msg_id = data.get('message_id')
                if msg_id:
                    deleted = await self.delete_db_message(self.student_id, self.group_id, msg_id)
                    if deleted:
                        await self.channel_layer.group_send(
                            self.room_group_name,
                            {
                                'type': 'chat_message',
                                'action': 'message_deleted',
                                'message_id': msg_id,
                                'group_id': self.group_id
                            }
                        )
        except Exception as e:
            # Send error back to the user without closing the connection
            await self.send(text_data=json.dumps({
                'action': 'error',
                'message': f'Server error: {str(e)}'
            }))

    async def chat_message(self, event):
        await self.send(text_data=json.dumps(event))
    @database_sync_to_async
    def verify_membership(self, student_id, group_id):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                SELECT 1
                FROM group_member gm
                WHERE gm.student_id = %s
                  AND gm.group_id = %s;
                ''', [student_id, group_id]
            )
            return cursor.fetchone() is not None

    @database_sync_to_async
    def save_message(self, student_id, group_id, content):
        from django.db import transaction
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute('SELECT name FROM student WHERE student_id = %s;', [student_id])
                row = cursor.fetchone()
                sender_name = row[0] if row else "Unknown"

                # Create message ID and Timestamp. Let Postgres handle TS or send from python.
                msg_id = str(uuid.uuid4())
                ts = timezone.now()
                
                cursor.execute(
                    '''
                    INSERT INTO message (message_id, group_id, student_id, content, timestamp)
                    VALUES (%s, %s, %s, %s, %s);
                    ''', [msg_id, group_id, student_id, content, ts]
                )
                
                return msg_id, sender_name, ts.strftime('%H:%M'), ts.isoformat()

    @database_sync_to_async
    def edit_db_message(self, student_id, group_id, msg_id, new_content):
        from django.db import transaction
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    '''
                    UPDATE message
                    SET content = %s, is_edited = TRUE, timestamp = CURRENT_TIMESTAMP
                    WHERE message_id = %s AND student_id = %s AND group_id = %s
                      AND timestamp >= CURRENT_TIMESTAMP - interval '10 minutes'
                    RETURNING message_id;
                    ''', [new_content, msg_id, student_id, group_id]
                )
                return cursor.fetchone() is not None

    @database_sync_to_async
    def delete_db_message(self, student_id, group_id, msg_id):
        from django.db import transaction
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    '''
                    DELETE FROM message
                    WHERE message_id = %s AND student_id = %s AND group_id = %s
                      AND timestamp >= CURRENT_TIMESTAMP - interval '10 minutes'
                    RETURNING message_id;
                    ''', [msg_id, student_id, group_id]
                )
                return cursor.fetchone() is not None
