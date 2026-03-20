import json
from pathlib import Path

from django.contrib.auth.hashers import make_password
from django.test import Client, TestCase
from django.db import connection


class GroupDynamicsApiTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        default_schema_path = Path('/workspace_db/init/001_init_schema.sql')
        fallback_schema_path = Path(__file__).resolve().parents[2] / 'db' / 'init' / '001_init_schema.sql'
        schema_path = default_schema_path if default_schema_path.exists() else fallback_schema_path
        with connection.cursor() as cursor:
            cursor.execute(schema_path.read_text(encoding='utf-8'))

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
