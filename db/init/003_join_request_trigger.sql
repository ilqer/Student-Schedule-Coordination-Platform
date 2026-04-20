CREATE OR REPLACE FUNCTION trg_validate_join_request() RETURNS TRIGGER AS $$
BEGIN
    -- Check if student already a member
    IF EXISTS (
        SELECT 1 FROM group_member 
        WHERE student_id = NEW.student_id AND group_id = NEW.group_id
    ) THEN
        RAISE EXCEPTION 'You are already a member of this group.';
    END IF;

    -- Check if pending request exists
    IF EXISTS (
        SELECT 1 FROM join_request 
        WHERE student_id = NEW.student_id AND group_id = NEW.group_id AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'A pending request already exists.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_validate_join_request ON join_request;
CREATE TRIGGER trigger_validate_join_request
BEFORE INSERT ON join_request
FOR EACH ROW EXECUTE FUNCTION trg_validate_join_request();
