/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const DAY_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Name (A-Z)' },
  { value: 'name_desc', label: 'Name (Z-A)' },
  { value: 'member_count_desc', label: 'Member Count (High-Low)' },
  { value: 'recent_activity_desc', label: 'Recent Join Activity' },
];

const selectClassName =
  'w-full px-4 py-2.5 rounded-lg border border-[#CED4DA] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0] outline-none focus:outline-none ring-0 focus:ring-0 focus:ring-offset-0 focus:shadow-none focus:border-[#0D6EFD] dark:focus:border-[#3B82F6] transition-colors cursor-pointer';

function apiGet(url, studentId) {
  return fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'X-Student-Id': studentId,
    },
  }).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error || 'Request failed.');
      error.body = body;
      error.status = response.status;
      throw error;
    }
    return body;
  });
}

function apiPost(url, studentId, payload) {
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Student-Id': studentId,
    },
    body: JSON.stringify(payload),
  }).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error || 'Request failed.');
      error.body = body;
      error.status = response.status;
      throw error;
    }
    return body;
  });
}

function apiPut(url, studentId, payload) {
  return fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Student-Id': studentId,
    },
    body: JSON.stringify(payload),
  }).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error || 'Request failed.');
      error.body = body;
      error.status = response.status;
      throw error;
    }
    return body;
  });
}

const GroupWorkspaceContext = createContext(null);

export function GroupWorkspaceProvider({ children }) {
  const [studentId, setStudentId] = useState(() => sessionStorage.getItem('student_id') || '');
  const [groups, setGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [members, setMembers] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [availabilityRows, setAvailabilityRows] = useState([]);
  const [groupEvents, setGroupEvents] = useState([]);
  const [groupEventConflicts, setGroupEventConflicts] = useState([]);
  const [groupEventLocationConflicts, setGroupEventLocationConflicts] = useState([]);
  const [isOverridingCreate, setIsOverridingCreate] = useState(false);
  const [overridingRespondEventId, setOverridingRespondEventId] = useState(null);
  const [overridingRespondConflicts, setOverridingRespondConflicts] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const [createForm, setCreateForm] = useState({
    name: '',
    category: '',
    description: '',
  });

  const [filters, setFilters] = useState({
    name: '',
    categoryQuery: '',
    description: '',
    sortBy: 'name_asc',
    minMembers: '',
    maxMembers: '',
    createdAfter: '',
    createdBefore: '',
  });

  const [availabilityForm, setAvailabilityForm] = useState({
    day: 'Mon',
    startTime: '09:00',
    endTime: '18:00',
    slotMinutes: '60',
  });

  const [groupEventForm, setGroupEventForm] = useState({
    title: '',
    date: '',
    startTime: '12:00',
    endTime: '13:00',
    location: '',
  });

  const [groupSettingsForm, setGroupSettingsForm] = useState({
    name: '',
    category: '',
    description: '',
  });

  const selectedGroup = useMemo(
    () => groups.find((group) => group.group_id === selectedGroupId) || null,
    [groups, selectedGroupId],
  );

  const isSelectedGroupAdmin = useMemo(
    () => members.some((member) => member.student_id === studentId && member.is_admin),
    [members, studentId],
  );

  const adminCount = useMemo(() => members.filter((m) => m.is_admin).length, [members]);

  function updateCreateForm(field, value) {
    setCreateForm((current) => ({ ...current, [field]: value }));
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function updateAvailabilityForm(field, value) {
    setAvailabilityForm((current) => ({ ...current, [field]: value }));
  }

  function updateGroupEventForm(field, value) {
    setGroupEventForm((current) => ({ ...current, [field]: value }));
  }

  function updateGroupSettingsForm(field, value) {
    setGroupSettingsForm((current) => ({ ...current, [field]: value }));
  }

  async function loadGroups() {
    if (!studentId.trim()) {
      setMessage('Student ID is required to load groups.');
      return;
    }

    try {
      const params = new URLSearchParams({
        student_id: studentId,
        name: filters.name,
        category_query: filters.categoryQuery,
        description: filters.description,
        sort_by: filters.sortBy,
        ...(filters.minMembers && { min_members: filters.minMembers }),
        ...(filters.maxMembers && { max_members: filters.maxMembers }),
        ...(filters.createdAfter && { created_after: filters.createdAfter }),
        ...(filters.createdBefore && { created_before: filters.createdBefore }),
      });
      const data = await apiGet(`/api/groups?${params.toString()}`, studentId);
      setGroups(data.groups || []);
      setCategories(data.categories || []);
      if (selectedGroupId && !(data.groups || []).some((group) => group.group_id === selectedGroupId && group.is_member)) {
        setSelectedGroupId('');
        setMembers([]);
        setPendingRequests([]);
        setAvailabilityRows([]);
        setGroupEvents([]);
        setGroupEventConflicts([]);
        setGroupEventLocationConflicts([]);
      }
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadMembers(groupId) {
    if (!groupId) {
      return;
    }

    try {
      const data = await apiGet(`/api/groups/${groupId}/members?student_id=${encodeURIComponent(studentId)}`, studentId);
      setMembers(data.members || []);
    } catch (error) {
      setMembers([]);
      setMessage(error.message);
    }
  }

  async function loadPendingRequests(groupId) {
    if (!groupId) {
      setPendingRequests([]);
      return;
    }

    try {
      const data = await apiGet(
        `/api/groups/${groupId}/join-requests/pending?student_id=${encodeURIComponent(studentId)}`,
        studentId,
      );
      setPendingRequests(data.requests || []);
    } catch (error) {
      setPendingRequests([]);
      if (error.message !== 'Only admins can view pending requests.') {
        setMessage(error.message);
      }
    }
  }

  async function loadGroupEvents(groupId) {
    if (!groupId) {
      setGroupEvents([]);
      return;
    }

    try {
      const data = await apiGet(`/api/groups/${groupId}/events?student_id=${encodeURIComponent(studentId)}`, studentId);
      setGroupEvents(data.events || []);
    } catch (error) {
      setGroupEvents([]);
      setMessage(error.message);
    }
  }

  useEffect(() => {
    loadGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    studentId,
    filters.name,
    filters.categoryQuery,
    filters.description,
    filters.sortBy,
    filters.minMembers,
    filters.maxMembers,
    filters.createdAfter,
    filters.createdBefore,
  ]);

  useEffect(() => {
    loadMembers(selectedGroupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroupId]);

  useEffect(() => {
    if (isSelectedGroupAdmin) {
      loadPendingRequests(selectedGroupId);
    } else {
      setPendingRequests([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroupId, isSelectedGroupAdmin]);

  useEffect(() => {
    loadGroupEvents(selectedGroupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroupId]);

  useEffect(() => {
    if (!selectedGroup) {
      setGroupSettingsForm({ name: '', category: '', description: '' });
      return;
    }
    setGroupSettingsForm({
      name: selectedGroup.name || '',
      category: selectedGroup.category || '',
      description: selectedGroup.description || '',
    });
  }, [selectedGroup]);

  async function handleCreateGroup(event) {
    event.preventDefault();
    if (!createForm.name.trim()) {
      setMessage('Group name is required.');
      return;
    }

    try {
      await apiPost('/api/groups/create', studentId, createForm);
      setCreateForm({ name: '', category: '', description: '' });
      setMessage('Group created. You were assigned as admin.');
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleJoin(groupId) {
    try {
      await apiPost(`/api/groups/${groupId}/join-requests`, studentId, {});
      setMessage('Join request sent.');
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleLeave(groupId) {
    try {
      await apiPost(`/api/groups/${groupId}/leave`, studentId, {});
      setMessage('You left the group.');
      if (selectedGroupId === groupId) {
        setSelectedGroupId('');
        setMembers([]);
        setPendingRequests([]);
        setAvailabilityRows([]);
        setGroupEvents([]);
        setGroupEventConflicts([]);
        setGroupEventLocationConflicts([]);
      }
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleJoinRequestDecision(requestId, status) {
    if (!selectedGroupId) {
      return;
    }

    try {
      await apiPost(`/api/groups/${selectedGroupId}/join-requests/${requestId}/decide`, studentId, { status });
      setMessage(`Join request ${status}.`);
      await loadPendingRequests(selectedGroupId);
      await loadMembers(selectedGroupId);
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleRemoveMember(targetStudentId) {
    if (!selectedGroupId) {
      return;
    }

    try {
      await apiPost(`/api/groups/${selectedGroupId}/remove-member`, studentId, {
        target_student_id: targetStudentId,
      });
      setMessage(`Removed member ${targetStudentId}.`);
      await loadMembers(selectedGroupId);
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handlePromoteMember(targetStudentId) {
    if (!selectedGroupId) {
      return;
    }

    try {
      await apiPost(`/api/groups/${selectedGroupId}/promote-member`, studentId, {
        target_student_id: targetStudentId,
      });
      setMessage(`Promoted member ${targetStudentId}.`);
      await loadMembers(selectedGroupId);
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleDemoteSelf() {
    if (!selectedGroupId) return;

    try {
      await apiPost(`/api/groups/${selectedGroupId}/demote-self`, studentId, {});
      setMessage('You have demoted yourself successfully.');
      await loadMembers(selectedGroupId);
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleLoadAvailability(event) {
    event.preventDefault();
    if (!selectedGroupId) {
      setMessage('Select a group first.');
      return;
    }

    try {
      const params = new URLSearchParams({
        student_id: studentId,
        day: availabilityForm.day,
        start_time: availabilityForm.startTime,
        end_time: availabilityForm.endTime,
        slot_minutes: availabilityForm.slotMinutes,
      });
      const data = await apiGet(`/api/groups/${selectedGroupId}/availability?${params.toString()}`, studentId);
      setAvailabilityRows(data.intervals || []);
      setMessage('Availability loaded.');
    } catch (error) {
      setAvailabilityRows([]);
      setMessage(error.message);
    }
  }

  async function handleCreateGroupEvent(event, override = false) {
    if (event) event.preventDefault();
    if (!selectedGroupId) {
      setMessage('Select a group first.');
      return;
    }

    if (!groupEventForm.title.trim() || !groupEventForm.date || !groupEventForm.location.trim()) {
      setGroupEventConflicts([]);
      setGroupEventLocationConflicts([]);
      setMessage('Group event requires title, date, location, start time, and end time.');
      return;
    }

    try {
      await apiPost(`/api/groups/${selectedGroupId}/events/create`, studentId, {
        title: groupEventForm.title.trim(),
        date: groupEventForm.date,
        start_time: groupEventForm.startTime,
        end_time: groupEventForm.endTime,
        location: groupEventForm.location.trim(),
        override_conflict: override,
      });
      setGroupEventForm({
        title: '',
        date: '',
        startTime: '12:00',
        endTime: '13:00',
        location: '',
      });
      setGroupEventConflicts([]);
      setGroupEventLocationConflicts([]);
      setIsOverridingCreate(false);
      setMessage('Group event created and invitations were sent to group members.');
      await loadGroupEvents(selectedGroupId);
    } catch (error) {
      setMessage(error.message);
      setGroupEventConflicts(error.body?.member_conflicts || []);
      setGroupEventLocationConflicts(error.body?.location_conflicts || []);
      if (error.status === 409) {
        setIsOverridingCreate(true);
      }
    }
  }

  async function handleRespondToGroupEvent(eventId, responseStatus, override = false) {
    if (!selectedGroupId) {
      setMessage('Select a group first.');
      return;
    }

    try {
      await apiPost(`/api/groups/${selectedGroupId}/events/${eventId}/respond`, studentId, {
        response_status: responseStatus,
        override_conflict: override,
      });
      setMessage(`Invitation ${responseStatus}.`);
      setOverridingRespondEventId(null);
      setOverridingRespondConflicts([]);
      await loadGroupEvents(selectedGroupId);
    } catch (error) {
      setMessage(error.message);
      if (error.status === 409) {
        setOverridingRespondEventId(eventId);
        setOverridingRespondConflicts(error.body?.conflicts || []);
      }
    }
  }

  async function handleUpdateGroupMetadata(event) {
    event.preventDefault();
    if (!selectedGroupId) {
      setMessage('Select a group first.');
      return;
    }
    if (!groupSettingsForm.name.trim()) {
      setMessage('Group name is required.');
      return;
    }

    try {
      await apiPut(`/api/groups/${selectedGroupId}/update`, studentId, {
        name: groupSettingsForm.name.trim(),
        category: groupSettingsForm.category.trim(),
        description: groupSettingsForm.description.trim(),
      });
      setMessage('Group details updated.');
      await loadGroups();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const value = {
    DAY_OPTIONS,
    SORT_OPTIONS,
    selectClassName,
    studentId,
    setStudentId,
    groups,
    categories,
    selectedGroupId,
    setSelectedGroupId,
    selectedGroup,
    members,
    pendingRequests,
    availabilityRows,
    groupEvents,
    groupEventConflicts,
    groupEventLocationConflicts,
    isOverridingCreate,
    overridingRespondEventId,
    overridingRespondConflicts,
    message,
    createForm,
    filters,
    availabilityForm,
    groupEventForm,
    groupSettingsForm,
    isSelectedGroupAdmin,
    updateCreateForm,
    updateFilter,
    updateAvailabilityForm,
    updateGroupEventForm,
    updateGroupSettingsForm,
    handleCreateGroup,
    handleJoin,
    handleLeave,
    handleJoinRequestDecision,
    handleRemoveMember,
    handlePromoteMember,
    handleDemoteSelf,
    handleLoadAvailability,
    handleCreateGroupEvent,
    handleRespondToGroupEvent,
    handleUpdateGroupMetadata,
    adminCount,
  };

  return <GroupWorkspaceContext.Provider value={value}>{children}</GroupWorkspaceContext.Provider>;
}

export function useGroupWorkspace() {
  const value = useContext(GroupWorkspaceContext);
  if (!value) {
    throw new Error('useGroupWorkspace must be used within GroupWorkspaceProvider');
  }
  return value;
}
