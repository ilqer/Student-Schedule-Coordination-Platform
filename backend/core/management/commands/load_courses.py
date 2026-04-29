from django.core.management.base import BaseCommand
from django.db import connection, transaction
import json
import os

class Command(BaseCommand):
    help = 'Load course data from all_data.json'

    def handle(self, *args, **options):
        from django.conf import settings
        candidate_paths = [
            os.path.join(settings.BASE_DIR, 'all_data.json'),
            os.path.join(settings.BASE_DIR, '..', 'all_data.json'),
            '/all_data.json',
        ]
        json_path = next((path for path in candidate_paths if os.path.isfile(path)), None)

        if json_path is None:
            self.stdout.write(self.style.WARNING(f"File not found: {candidate_paths[-1]}"))
            return

        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)

        self.stdout.write(f"Loaded JSON. Found {len(data)} departments. Inserting to database...")

        try:
            with transaction.atomic():
                with connection.cursor() as cursor:
                    # Clear out tables first to avoid conflicts if this script is re-run.
                    # Or use ON CONFLICT DO NOTHING. Let's do ON CONFLICT update/ignore.
                    for dept in data:
                        dept_code = dept.get('dept_code')
                        dept_name = dept.get('department_name', dept_code)
                        fac_name = dept.get('faculty_name', 'Unknown')
                        
                        cursor.execute("""
                            INSERT INTO department (dept_code, dept_name, faculty_name)
                            VALUES (%s, %s, %s)
                            ON CONFLICT (dept_code) DO NOTHING;
                        """, [dept_code, dept_name, fac_name])

                        for course in dept.get('courses', []):
                            c_code = course.get('course_code')
                            c_name = course.get('course_name')
                            credits = course.get('credits', {}).get('bilkent', 0)
                            lec_hours = course.get('lecture_hours', {}).get('face_to_face', 3)
                            lab_hours = course.get('lab_studio_hours', {}).get('face_to_face', 0)

                            cursor.execute("""
                                INSERT INTO course (course_code, course_name, credits, lecture_hours, lab_studio_hours, dept_code)
                                VALUES (%s, %s, %s, %s, %s, %s)
                                ON CONFLICT (course_code) DO NOTHING;
                            """, [c_code, c_name, credits, lec_hours, lab_hours, dept_code])

                            for section in course.get('sections', []):
                                s_id = section.get('section_id')
                                # "CS 101-001" -> we only want "001" for section_id
                                s_id_num = s_id.split('-')[-1] if '-' in s_id else s_id
                                instructor = section.get('instructor_and_links', 'Staff')
                                quota = section.get('assigned', {}).get('total_quota', section.get('assigned', {}).get('quota', 50))
                                if isinstance(quota, str): quota = 50 # Fallback

                                cursor.execute("""
                                    INSERT INTO section (course_code, section_id, instructor, quota)
                                    VALUES (%s, %s, %s, %s)
                                    ON CONFLICT (course_code, section_id) DO UPDATE SET quota = EXCLUDED.quota;
                                """, [c_code, s_id_num, instructor, quota])

                                for idx, slot in enumerate(section.get('schedule', [])):
                                    day = slot.get('day')
                                    start_time = slot.get('start')
                                    end_time = slot.get('end')
                                    room = slot.get('room', 'TBA')
                                    cls_type = slot.get('class', 'lecture')

                                    # Try insert
                                    cursor.execute("""
                                        INSERT INTO schedule_slot (course_code, section_id, slot_id, day, start_time, end_time, room, type)
                                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                                        ON CONFLICT (course_code, section_id, slot_id) DO NOTHING;
                                    """, [c_code, s_id_num, idx+1, day, start_time, end_time, room, cls_type])
            self.stdout.write(self.style.SUCCESS("Successfully loaded course data!"))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Error: {e}"))
