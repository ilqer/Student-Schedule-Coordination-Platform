import json
from pathlib import Path

from django.contrib.auth.hashers import make_password
from django.test import Client, TestCase
from django.db import connection


class GroupDynamicsApiTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        default_init_dir = Path('/workspace_db/init')
        fallback_init_dir = Path(__file__).resolve().parents[2] / 'db' / 'init'
        init_dir = default_init_dir if default_init_dir.exists() else fallback_init_dir

        schema_files = [
            init_dir / '001_init_schema.sql',
            init_dir / '002_creator_trigger.sql',
            init_dir / '003_join_request_trigger.sql',
            init_dir / '004_views.sql',
        ]

        with connection.cursor() as cursor:
            for schema_file in schema_files:
                if schema_file.exists():
                    cursor.execute(schema_file.read_text(encoding='utf-8'))

    def setUp(self):
        self.client = Client()
        with connection.cursor() as cursor:
            cursor.execute('DELETE FROM invited_to;')
            cursor.execute('DELETE FROM group_event;')
            cursor.execute('DELETE FROM message;')
            cursor.execute('DELETE FROM admin_member;')
            cursor.execute('DELETE FROM join_request;')
            cursor.execute('DELETE FROM group_member;')
            cursor.execute('DELETE FROM "group";')
            cursor.execute('DELETE FROM personal_event;')
            cursor.execute('DELETE FROM event;')
            cursor.execute('DELETE FROM takes;')
            cursor.execute('DELETE FROM schedule_slot;')
            cursor.execute('DELETE FROM section;')
            cursor.execute('DELETE FROM course;')
            cursor.execute('DELETE FROM department;')
            cursor.execute('DELETE FROM student;')

        self._insert_student('22000000', 'alice@ug.bilkent.edu.tr', 'Alice')
        self._insert_student('22000001', 'bob@ug.bilkent.edu.tr', 'Bob')
        self._insert_student('22000002', 'cara@ug.bilkent.edu.tr', 'Cara')

    def _insert_student(self, student_id, email, name):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO student (student_id, email, name, password_hash)
                VALUES (%s, %s, %s, %s)
                ''',
                [student_id, email, name, 'hashed'],
            )

    def _create_group(self, creator='22000000', name='Team Alpha'):
        response = self.client.post(
            '/api/groups/create',
            data=json.dumps({'name': name, 'category': 'Project', 'description': 'CS353 team'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID=creator,
        )
        self.assertEqual(response.status_code, 201)
        return response.json()['group_id']

    def _add_member(self, group_id, student_id, is_admin=False):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO group_member (student_id, group_id, joined_at)
                VALUES (%s, %s, CURRENT_TIMESTAMP)
                ''',
                [student_id, group_id],
            )
            if is_admin:
                cursor.execute(
                    '''
                    INSERT INTO admin_member (student_id, group_id, admin_notes)
                    VALUES (%s, %s, %s)
                    ''',
                    [student_id, group_id, 'promoted'],
                )

    def _insert_personal_event(self, event_id, student_id, title, event_date, start_time, end_time, note=''):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO event (event_id, title, date, start_time, end_time, recurrence_rule)
                VALUES (%s, %s, %s, %s, %s, NULL)
                ''',
                [event_id, title, event_date, start_time, end_time],
            )
            cursor.execute(
                '''
                INSERT INTO personal_event (event_id, note, student_id)
                VALUES (%s, %s, %s)
                ''',
                [event_id, note, student_id],
            )

    def _create_group_event(self, group_id, organizer='22000000', title='Team Study Session', event_date='2026-05-10', start_time='14:00', end_time='15:00', location='Library Room B'):
        response = self.client.post(
            f'/api/groups/{group_id}/events/create',
            data=json.dumps(
                {
                    'title': title,
                    'date': event_date,
                    'start_time': start_time,
                    'end_time': end_time,
                    'location': location,
                }
            ),
            content_type='application/json',
            HTTP_X_STUDENT_ID=organizer,
        )
        return response

    def test_create_group_assigns_creator_as_admin(self):
        group_id = self._create_group()

        with connection.cursor() as cursor:
            cursor.execute(
                '''
                SELECT 1 FROM group_member WHERE group_id = %s AND student_id = %s
                ''',
                [group_id, '22000000'],
            )
            self.assertIsNotNone(cursor.fetchone())

            cursor.execute(
                '''
                SELECT 1 FROM admin_member WHERE group_id = %s AND student_id = %s
                ''',
                [group_id, '22000000'],
            )
            self.assertIsNotNone(cursor.fetchone())

    def test_join_request_deduplication(self):
        group_id = self._create_group()

        first = self.client.post(
            f'/api/groups/{group_id}/join-requests',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(first.status_code, 201)

        second = self.client.post(
            f'/api/groups/{group_id}/join-requests',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(second.status_code, 409)

    def test_admin_can_view_and_approve_join_request(self):
        group_id = self._create_group()

        create_request = self.client.post(
            f'/api/groups/{group_id}/join-requests',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(create_request.status_code, 201)
        request_id = create_request.json()['request_id']

        list_response = self.client.get(
            f'/api/groups/{group_id}/join-requests/pending',
            {'student_id': '22000000'},
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.json()['requests']), 1)

        decide_response = self.client.post(
            f'/api/groups/{group_id}/join-requests/{request_id}/decide',
            data=json.dumps({'status': 'approved'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(decide_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT 1 FROM group_member WHERE group_id = %s AND student_id = %s',
                [group_id, '22000001'],
            )
            self.assertIsNotNone(cursor.fetchone())

    def test_remove_member_permissions(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)
        self._add_member(group_id, '22000002', is_admin=False)

        non_admin_remove = self.client.post(
            f'/api/groups/{group_id}/remove-member',
            data=json.dumps({'target_student_id': '22000002'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(non_admin_remove.status_code, 403)

        admin_remove = self.client.post(
            f'/api/groups/{group_id}/remove-member',
            data=json.dumps({'target_student_id': '22000001'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(admin_remove.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT 1 FROM group_member WHERE group_id = %s AND student_id = %s',
                [group_id, '22000001'],
            )
            self.assertIsNone(cursor.fetchone())

    def test_last_admin_cannot_leave_while_members_remain(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)

        response = self.client.post(
            f'/api/groups/{group_id}/leave',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(response.status_code, 409)

    def test_collective_availability_aggregation(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)

        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO department (dept_code, dept_name, faculty_name)
                VALUES ('CS', 'Computer Science', 'ENG')
                '''
            )
            cursor.execute(
                '''
                INSERT INTO course (course_code, course_name, credits, lecture_hours, lab_studio_hours, dept_code)
                VALUES ('CS 353', 'Database Systems', 4, 3, 0, 'CS')
                '''
            )
            cursor.execute(
                '''
                INSERT INTO section (course_code, section_id, instructor, quota)
                VALUES ('CS 353', '001', 'Instructor', 40)
                '''
            )
            cursor.execute(
                '''
                INSERT INTO schedule_slot (course_code, section_id, slot_id, day, start_time, end_time, room, type)
                VALUES ('CS 353', '001', 1, 'Mon', '10:00', '11:00', 'B-201', 'lecture')
                '''
            )
            cursor.execute(
                '''
                INSERT INTO takes (student_id, course_code, section_id)
                VALUES ('22000000', 'CS 353', '001')
                '''
            )

        response = self.client.get(
            f'/api/groups/{group_id}/availability',
            {
                'student_id': '22000000',
                'day': 'Mon',
                'start_time': '10:00',
                'end_time': '12:00',
                'slot_minutes': '60',
            },
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(response.status_code, 200)

        intervals = response.json()['intervals']
        self.assertEqual(len(intervals), 2)

        first_slot = intervals[0]
        self.assertEqual(first_slot['slot_start'], '10:00')
        self.assertEqual(first_slot['slot_end'], '11:00')
        self.assertEqual(first_slot['total_members'], 2)
        self.assertEqual(first_slot['conflicts_count'], 1)
        self.assertEqual(first_slot['available_count'], 1)

        second_slot = intervals[1]
        self.assertEqual(second_slot['slot_start'], '11:00')
        self.assertEqual(second_slot['slot_end'], '12:00')
        self.assertEqual(second_slot['conflicts_count'], 0)
        self.assertEqual(second_slot['available_count'], 2)

    def test_group_report_requires_admin_and_returns_stats_for_admin(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)

        non_admin_response = self.client.get(
            '/api/groups/report',
            {'group_id': group_id},
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(non_admin_response.status_code, 403)

        admin_response = self.client.get(
            '/api/groups/report',
            {'group_id': group_id},
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(admin_response.status_code, 200)
        body = admin_response.json()
        self.assertTrue(body['is_global_admin'])
        self.assertIsNotNone(body['global_stats'])
        self.assertIsNotNone(body['local_stats'])
        self.assertEqual(body['local_stats']['basic_info']['name'], 'Team Alpha')
        self.assertTrue(body['local_stats']['is_admin'])

    def test_chat_fetch_messages_requires_membership_and_returns_messages(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)

        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO message (message_id, content, timestamp, student_id, group_id, is_edited)
                VALUES (%s, %s, CURRENT_TIMESTAMP, %s, %s, FALSE)
                ''',
                ['msg-1', 'Hello team', '22000000', group_id],
            )

        forbidden_response = self.client.get(
            f'/api/chat/{group_id}/messages',
            {'student_id': '22000002'},
        )
        self.assertEqual(forbidden_response.status_code, 403)

        ok_response = self.client.get(
            f'/api/chat/{group_id}/messages',
            {'student_id': '22000001'},
        )
        self.assertEqual(ok_response.status_code, 200)
        body = ok_response.json()
        self.assertEqual(len(body['messages']), 1)
        self.assertEqual(body['messages'][0]['text'], 'Hello team')
        self.assertEqual(body['messages'][0]['senderId'], '22000000')
        self.assertFalse(body['messages'][0]['isOwn'])

    def test_non_member_cannot_create_group_event(self):
        group_id = self._create_group()

        response = self._create_group_event(group_id, organizer='22000001')
        self.assertEqual(response.status_code, 403)

    def test_member_can_create_group_event(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)

        response = self._create_group_event(group_id, organizer='22000001')
        self.assertEqual(response.status_code, 201)
        event_id = response.json()['event_id']

        with connection.cursor() as cursor:
            cursor.execute('SELECT 1 FROM group_event WHERE event_id = %s AND organizer_student_id = %s AND organizer_group_id = %s', [event_id, '22000001', group_id])
            self.assertIsNotNone(cursor.fetchone())
            cursor.execute('SELECT COUNT(*) FROM invited_to WHERE event_id = %s AND group_id = %s', [event_id, group_id])
            self.assertEqual(cursor.fetchone()[0], 2)

    def test_group_event_invalid_time_interval_is_rejected(self):
        group_id = self._create_group()

        response = self.client.post(
            f'/api/groups/{group_id}/events/create',
            data=json.dumps(
                {
                    'title': 'Bad Interval',
                    'date': '2026-05-10',
                    'start_time': '15:00',
                    'end_time': '15:00',
                    'location': 'Room 101',
                }
            ),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(response.status_code, 400)

    def test_group_event_conflicting_event_is_rejected(self):
        group_id = self._create_group()
        self._insert_personal_event('evt-organizer', '22000000', 'Advisor Meeting', '2026-05-10', '14:00', '15:00')

        response = self._create_group_event(group_id, organizer='22000000')
        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertIn('conflicts', body)
        self.assertGreaterEqual(len(body['conflicts']), 1)

    def test_group_event_conflicting_location_is_rejected(self):
        group_id = self._create_group()
        self._seed_course_section('CS 353', '001', 'Sat', '14:00', '15:00')
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                UPDATE schedule_slot
                SET room = 'Library Room B'
                WHERE course_code = 'CS 353' AND section_id = '001' AND slot_id = 1
                '''
            )

        response = self._create_group_event(group_id, event_date='2026-05-09', start_time='14:30', end_time='15:30', location='Library Room B')
        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertIn('location_conflicts', body)
        self.assertGreaterEqual(len(body['location_conflicts']), 1)

    def test_invited_members_can_accept_and_reject_group_event(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)
        response = self._create_group_event(group_id)
        self.assertEqual(response.status_code, 201)
        event_id = response.json()['event_id']

        accept_response = self.client.post(
            f'/api/groups/{group_id}/events/{event_id}/respond',
            data=json.dumps({'response_status': 'accepted'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(accept_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute('SELECT response_status FROM invited_to WHERE student_id = %s AND group_id = %s AND event_id = %s', ['22000001', group_id, event_id])
            self.assertEqual(cursor.fetchone()[0], 'accepted')

        reject_response = self.client.post(
            f'/api/groups/{group_id}/events/{event_id}/respond',
            data=json.dumps({'response_status': 'rejected'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(reject_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute('SELECT response_status FROM invited_to WHERE student_id = %s AND group_id = %s AND event_id = %s', ['22000001', group_id, event_id])
            self.assertEqual(cursor.fetchone()[0], 'rejected')

    def test_conflicting_invitation_accept_is_rejected(self):
        group_id = self._create_group()
        self._add_member(group_id, '22000001', is_admin=False)
        response = self._create_group_event(group_id, event_date='2026-05-11', start_time='16:00', end_time='17:00')
        self.assertEqual(response.status_code, 201)
        event_id = response.json()['event_id']

        self._insert_personal_event('evt-conflict', '22000001', 'Conflict Meeting', '2026-05-11', '16:30', '17:30')

        accept_response = self.client.post(
            f'/api/groups/{group_id}/events/{event_id}/respond',
            data=json.dumps({'response_status': 'accepted'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(accept_response.status_code, 409)
        body = accept_response.json()
        self.assertIn('conflicts', body)
        self.assertGreaterEqual(len(body['conflicts']), 1)

    def test_member_joining_after_event_creation_gets_pending_invitation_and_can_respond(self):
        group_id = self._create_group()
        response = self._create_group_event(group_id, event_date='2026-05-12', start_time='13:00', end_time='14:00')
        self.assertEqual(response.status_code, 201)
        event_id = response.json()['event_id']

        create_request = self.client.post(
            f'/api/groups/{group_id}/join-requests',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(create_request.status_code, 201)
        request_id = create_request.json()['request_id']

        decide_response = self.client.post(
            f'/api/groups/{group_id}/join-requests/{request_id}/decide',
            data=json.dumps({'status': 'approved'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(decide_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT response_status FROM invited_to WHERE student_id = %s AND group_id = %s AND event_id = %s',
                ['22000001', group_id, event_id],
            )
            invitation_row = cursor.fetchone()
            self.assertIsNotNone(invitation_row)
            self.assertEqual(invitation_row[0], 'pending')

        accept_response = self.client.post(
            f'/api/groups/{group_id}/events/{event_id}/respond',
            data=json.dumps({'response_status': 'accepted'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000001',
        )
        self.assertEqual(accept_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT response_status FROM invited_to WHERE student_id = %s AND group_id = %s AND event_id = %s',
                ['22000001', group_id, event_id],
            )
            self.assertEqual(cursor.fetchone()[0], 'accepted')

    def test_register_and_login_success(self):
        register_response = self.client.post(
            '/api/auth/register',
            data=json.dumps(
                {
                    'student_id': '22000999',
                    'email': 'new.user@ug.bilkent.edu.tr',
                    'name': 'New User',
                    'password': 'test-password',
                }
            ),
            content_type='application/json',
        )
        self.assertEqual(register_response.status_code, 201)

        login_response = self.client.post(
            '/api/auth/login',
            data=json.dumps({'email': 'new.user@ug.bilkent.edu.tr', 'password': 'test-password'}),
            content_type='application/json',
        )
        self.assertEqual(login_response.status_code, 200)
        self.assertEqual(login_response.json()['student_id'], '22000999')

    def test_register_rejects_invalid_email_and_student_id(self):
        response = self.client.post(
            '/api/auth/register',
            data=json.dumps(
                {
                    'student_id': 'abc123',
                    'email': 'new.user@gmail.com',
                    'name': 'New User',
                    'password': 'test-password',
                }
            ),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 400)

    def test_login_invalid_password(self):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO student (student_id, email, name, password_hash)
                VALUES (%s, %s, %s, %s)
                ''',
                ['22000888', 'locked@ug.bilkent.edu.tr', 'Locked User', make_password('correct-password')],
            )

        response = self.client.post(
            '/api/auth/login',
            data=json.dumps({'email': 'locked@ug.bilkent.edu.tr', 'password': 'wrong-password'}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 401)

    def _seed_course_section(self, course_code, section_id, day, start_time, end_time, quota=40):
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO department (dept_code, dept_name, faculty_name)
                VALUES ('CS', 'Computer Science', 'ENG')
                ON CONFLICT (dept_code) DO NOTHING;
                '''
            )
            cursor.execute(
                '''
                INSERT INTO course (course_code, course_name, credits, lecture_hours, lab_studio_hours, dept_code)
                VALUES (%s, %s, 4, 3, 0, 'CS')
                ON CONFLICT (course_code) DO NOTHING;
                ''',
                [course_code, f'{course_code} Name'],
            )
            cursor.execute(
                '''
                INSERT INTO section (course_code, section_id, instructor, quota)
                VALUES (%s, %s, 'Instructor', %s)
                ON CONFLICT (course_code, section_id) DO NOTHING;
                ''',
                [course_code, section_id, quota],
            )
            cursor.execute(
                '''
                INSERT INTO schedule_slot (course_code, section_id, slot_id, day, start_time, end_time, room, type)
                VALUES (%s, %s, 1, %s, %s, %s, 'B-201', 'lecture')
                ON CONFLICT (course_code, section_id, slot_id) DO NOTHING;
                ''',
                [course_code, section_id, day, start_time, end_time],
            )

    def test_schedule_add_course_overlap_returns_409(self):
        self._seed_course_section('CS 353', '001', 'Mon', '10:00', '11:00')
        self._seed_course_section('CS 342', '001', 'Mon', '10:30', '11:30')
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO takes (student_id, course_code, section_id)
                VALUES ('22000000', 'CS 353', '001');
                '''
            )

        response = self.client.post(
            '/api/schedule/courses/add',
            data=json.dumps({'course_code': 'CS 342', 'section_id': '001'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertIn('conflicts', body)
        self.assertGreaterEqual(len(body['conflicts']), 1)

    def test_schedule_add_course_rejects_when_quota_full(self):
        self._seed_course_section('CS 201', '001', 'Tue', '09:00', '10:00', quota=1)
        with connection.cursor() as cursor:
            # Insert another student taking the only spot
            cursor.execute("INSERT INTO student (student_id, email, name, password_hash) VALUES ('22000001', 'a@b.com', 'a', 'b') ON CONFLICT DO NOTHING;")
            cursor.execute(
                '''
                INSERT INTO takes (student_id, course_code, section_id)
                VALUES ('22000001', 'CS 201', '001');
                '''
            )

        response = self.client.post(
            '/api/schedule/courses/add',
            data=json.dumps({'course_code': 'CS 201', 'section_id': '001'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )

        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertEqual(body['error'], 'Course section is full. No quota available.')

    def test_schedule_add_course_succeeds_when_quota_available(self):
        self._seed_course_section('CS 202', '001', 'Wed', '11:00', '12:00', quota=2)
        with connection.cursor() as cursor:
            # Insert another student, 1 spot taken, 1 spot left
            cursor.execute("INSERT INTO student (student_id, email, name, password_hash) VALUES ('22000001', 'a@b.com', 'a', 'b') ON CONFLICT DO NOTHING;")
            cursor.execute(
                '''
                INSERT INTO takes (student_id, course_code, section_id)
                VALUES ('22000001', 'CS 202', '001');
                '''
            )

        response = self.client.post(
            '/api/schedule/courses/add',
            data=json.dumps({'course_code': 'CS 202', 'section_id': '001'}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )

        self.assertEqual(response.status_code, 201)
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                SELECT COUNT(*)
                FROM takes
                WHERE course_code = 'CS 202' AND section_id = '001';
                '''
            )
            self.assertEqual(cursor.fetchone()[0], 2)

    def test_schedule_course_update_replaces_section(self):
        self._seed_course_section('CS 353', '001', 'Mon', '10:00', '11:00')
        self._seed_course_section('CS 353', '002', 'Tue', '10:00', '11:00')
        with connection.cursor() as cursor:
            cursor.execute(
                '''
                INSERT INTO takes (student_id, course_code, section_id)
                VALUES ('22000000', 'CS 353', '001');
                '''
            )

        response = self.client.put(
            '/api/schedule/courses/update',
            data=json.dumps(
                {
                    'old_course_code': 'CS 353',
                    'old_section_id': '001',
                    'new_course_code': 'CS 353',
                    'new_section_id': '002',
                }
            ),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute(
                '''
                SELECT 1
                FROM takes
                WHERE student_id = '22000000' AND course_code = 'CS 353' AND section_id = '002';
                '''
            )
            self.assertIsNotNone(cursor.fetchone())
            cursor.execute(
                '''
                SELECT 1
                FROM takes
                WHERE student_id = '22000000' AND course_code = 'CS 353' AND section_id = '001';
                '''
            )
            self.assertIsNone(cursor.fetchone())

    def test_schedule_event_add_update_delete(self):
        self._seed_course_section('CS 353', '001', 'Mon', '10:00', '11:00')
        add_response = self.client.post(
            '/api/schedule/events/add',
            data=json.dumps(
                {
                    'title': 'Gym',
                    'kind': 'weekly',
                    'by_days': ['Tue', 'Thu'],
                    'start_time': '18:00',
                    'end_time': '19:00',
                    'note': 'Recurring event',
                }
            ),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(add_response.status_code, 201)
        event_id = add_response.json()['event_id']

        update_response = self.client.put(
            f'/api/schedule/events/{event_id}/update',
            data=json.dumps(
                {
                    'kind': 'one-time',
                    'date': '2026-03-24',
                    'start_time': '15:00',
                    'end_time': '16:00',
                    'title': 'Project Sync',
                    'note': 'Before demo',
                }
            ),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(update_response.status_code, 200)

        delete_response = self.client.delete(
            f'/api/schedule/events/{event_id}/remove',
            data=json.dumps({}),
            content_type='application/json',
            HTTP_X_STUDENT_ID='22000000',
        )
        self.assertEqual(delete_response.status_code, 200)

        with connection.cursor() as cursor:
            cursor.execute('SELECT 1 FROM event WHERE event_id = %s;', [event_id])
            self.assertIsNone(cursor.fetchone())
