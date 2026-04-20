ALTER TABLE "group" ADD COLUMN IF NOT EXISTS creator_id VARCHAR(50) REFERENCES student(student_id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION trg_auto_add_creator() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.creator_id IS NOT NULL THEN
        -- Add as member
        INSERT INTO group_member (student_id, group_id, joined_at)
        VALUES (NEW.creator_id, NEW.group_id, CURRENT_TIMESTAMP)
        ON CONFLICT DO NOTHING;
        
        -- Add as admin
        INSERT INTO admin_member (student_id, group_id, admin_notes)
        VALUES (NEW.creator_id, NEW.group_id, 'Original Creator')
        ON CONFLICT DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_auto_add_creator ON "group";
CREATE TRIGGER trigger_auto_add_creator
AFTER INSERT ON "group"
FOR EACH ROW EXECUTE FUNCTION trg_auto_add_creator();
