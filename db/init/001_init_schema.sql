CREATE TABLE department (
    dept_code VARCHAR(10) PRIMARY KEY,
    dept_name VARCHAR(255) NOT NULL,
    faculty_name VARCHAR(255)
    -- Optional: add semester VARCHAR(10) if you want to include the semester field from the JSON
);

CREATE TABLE course (
    course_code VARCHAR(20) PRIMARY KEY, -- e.g., 'ADA 131'
    course_name VARCHAR(255) NOT NULL,
    credits INT,
    lecture_hours INT,
    lab_studio_hours INT,
    dept_code VARCHAR(10),
    
    -- Mapping the 'offers' relationship
    FOREIGN KEY (dept_code) REFERENCES department(dept_code)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE section (
    course_code VARCHAR(20),
    section_id VARCHAR(50), -- e.g., '001' or 'ADA 131-001'
    instructor VARCHAR(255),
    quota INT,
    
    CONSTRAINT section_quota_nonnegative CHECK (quota >= 0),
    
    -- Composite Primary Key (Weak Entity Rule)
    PRIMARY KEY (course_code, section_id),
    
    -- Mapping the 'has_section' identifying relationship
    FOREIGN KEY (course_code) REFERENCES course(course_code)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE schedule_slot (
    course_code VARCHAR(20),
    section_id VARCHAR(50),
    slot_id INT, -- Partial key to distinguish slots within the same section
    day VARCHAR(10), -- e.g., 'Mon', 'Tue'
    start_time TIME, -- e.g., '13:30:00'
    end_time TIME,
    room VARCHAR(50),
    type VARCHAR(50), -- e.g., 'cl_lab_LL', 'cl_lecture'
    
    -- Ensures every slot has a valid time interval
    CONSTRAINT schedule_slot_valid_time CHECK (end_time > start_time),
    
    -- Composite Primary Key cascading down from Course -> Section -> Slot
    PRIMARY KEY (course_code, section_id, slot_id),
    
    -- Mapping the 'has_slot' identifying relationship
    FOREIGN KEY (course_code, section_id) REFERENCES section(course_code, section_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE student (
    student_id VARCHAR(50) PRIMARY KEY, 
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL
);

CREATE TABLE takes (
    student_id VARCHAR(50),
    course_code VARCHAR(20),
    section_id VARCHAR(50),
    
    -- The Primary Key is the combination of all participating Foreign Keys
    PRIMARY KEY (student_id, course_code, section_id),
    
    -- Foreign Key referencing the student
    FOREIGN KEY (student_id) REFERENCES student(student_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    -- Composite Foreign Key referencing the section
    FOREIGN KEY (course_code, section_id) REFERENCES section(course_code, section_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE event (
    event_id VARCHAR(50) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    date DATE,
    start_time TIME,
    end_time TIME,
    recurrence_rule VARCHAR(100) -- Handles the periodic events requirement
);

CREATE TABLE personal_event (
    event_id VARCHAR(50) PRIMARY KEY,
    note TEXT,
    student_id VARCHAR(50) NOT NULL, -- Mapped from the 1:M 'creates' relationship
    
    -- Link back to the parent 'event' table
    FOREIGN KEY (event_id) REFERENCES event(event_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    -- Link to the creator (Student)
    FOREIGN KEY (student_id) REFERENCES student(student_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE "group" (
    group_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    description TEXT
);

CREATE TABLE join_request (
    request_id VARCHAR(50) PRIMARY KEY,
    requested_at TIMESTAMP,
    status VARCHAR(50),
    decided_at TIMESTAMP,
    
    -- Foreign keys representing the 1:M relationships
    student_id VARCHAR(50) NOT NULL,
    group_id VARCHAR(50) NOT NULL,
    
    FOREIGN KEY (student_id) REFERENCES student(student_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    FOREIGN KEY (group_id) REFERENCES "group"(group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE group_member (
    student_id VARCHAR(50),
    group_id VARCHAR(50) NOT NULL,
    joined_at TIMESTAMP,
    
    -- Composite Primary Key (Weak Entity Rule)
    PRIMARY KEY (student_id, group_id),
    
    -- Foreign Keys linking back to parents
    FOREIGN KEY (student_id) REFERENCES student(student_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    FOREIGN KEY (group_id) REFERENCES "group"(group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE message (
    message_id VARCHAR(50) PRIMARY KEY,
    content TEXT NOT NULL,
    timestamp TIMESTAMP,
    is_edited BOOLEAN DEFAULT FALSE,

    -- Composite Foreign Key mapped from group_member
    student_id VARCHAR(50) NOT NULL,
    group_id VARCHAR(50) NOT NULL,
    
    FOREIGN KEY (student_id, group_id) REFERENCES group_member(student_id, group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE admin_member (
    student_id VARCHAR(50),
    group_id VARCHAR(50),
    admin_notes TEXT,
    
    -- The Primary Key is inherited entirely from the parent
    PRIMARY KEY (student_id, group_id),
    
    -- Link back to the parent 'group_member' table
    FOREIGN KEY (student_id, group_id) REFERENCES group_member(student_id, group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE group_event (
    event_id VARCHAR(50) PRIMARY KEY,
    location VARCHAR(255),
    approval_status VARCHAR(50),
    
    -- Mapping the 1:M 'organizes' relationship
    -- Added NOT NULL to enforce the total participation (double line)
    organizer_student_id VARCHAR(50) NOT NULL,
    organizer_group_id VARCHAR(50) NOT NULL,
    
    -- Link back to the parent 'event' table (ISA hierarchy)
    FOREIGN KEY (event_id) REFERENCES event(event_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    -- Foreign Key referencing the specific group_member who organized it
    FOREIGN KEY (organizer_student_id, organizer_group_id) REFERENCES group_member(student_id, group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

CREATE TABLE invited_to (
    student_id VARCHAR(50),
    group_id VARCHAR(50),
    event_id VARCHAR(50),
    
    -- Attribute belonging to the relationship diamond
    response_status VARCHAR(50),
    
    -- The Primary Key is the combination of all participating Foreign Keys
    PRIMARY KEY (student_id, group_id, event_id),
    
    -- Link back to the invited member
    FOREIGN KEY (student_id, group_id) REFERENCES group_member(student_id, group_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
        
    -- Link back to the specific event
    FOREIGN KEY (event_id) REFERENCES group_event(event_id)
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

-- =========================================================
-- DATABASE TRIGGERS
-- =========================================================

-- Trigger: Prevent a student from taking sections with overlapping schedule slots
CREATE OR REPLACE FUNCTION trg_prevent_takes_overlap() RETURNS TRIGGER AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM schedule_slot new_slot
        JOIN schedule_slot existing_slot
          ON existing_slot.day = new_slot.day
         AND new_slot.start_time < existing_slot.end_time
         AND new_slot.end_time > existing_slot.start_time
        JOIN takes t
          ON t.course_code = existing_slot.course_code
         AND t.section_id = existing_slot.section_id
        WHERE new_slot.course_code = NEW.course_code
          AND new_slot.section_id = NEW.section_id
          AND t.student_id = NEW.student_id
          AND (
              TG_OP <> 'UPDATE'
              OR t.course_code <> OLD.course_code
              OR t.section_id <> OLD.section_id
          )
    ) THEN
        RAISE EXCEPTION 'Enrollment blocked: section %-% overlaps with an existing schedule for student %',
            NEW.course_code, NEW.section_id, NEW.student_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_takes_overlap
BEFORE INSERT OR UPDATE ON takes
FOR EACH ROW EXECUTE FUNCTION trg_prevent_takes_overlap();

-- Trigger: Auto-join groups when request is approved
CREATE OR REPLACE FUNCTION trg_join_request_approved() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
        INSERT INTO group_member (student_id, group_id, joined_at)
        VALUES (NEW.student_id, NEW.group_id, CURRENT_TIMESTAMP);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_join_request_approved
AFTER UPDATE ON join_request
FOR EACH ROW EXECUTE FUNCTION trg_join_request_approved();


-- Trigger: Auto-delete groups when the last member is removed
CREATE OR REPLACE FUNCTION trg_delete_empty_group() RETURNS TRIGGER AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM group_member WHERE group_id = OLD.group_id) THEN
        DELETE FROM "group" WHERE group_id = OLD.group_id;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_delete_empty_group
AFTER DELETE ON group_member
FOR EACH ROW EXECUTE FUNCTION trg_delete_empty_group();
