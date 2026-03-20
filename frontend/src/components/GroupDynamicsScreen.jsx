import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppCard, CenteredPage, FormField, PrimaryButton, TextInput } from './ui';

const DAY_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Name (A-Z)' },
  { value: 'name_desc', label: 'Name (Z-A)' },
  { value: 'member_count_desc', label: 'Member Count (High-Low)' },
  { value: 'recent_activity_desc', label: 'Recent Join Activity' },
];

const selectClassName =
  'w-full px-4 py-2.5 rounded-lg border border-[#CED4DA] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:focus:ring-[#3B82F6] transition-colors';

function apiGet(url, studentId) {
  return fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'X-Student-Id': studentId,
    },
  }).then(async (response) => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.error || 'Request failed.');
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
      throw new Error(body.error || 'Request failed.');
    }
    return body;
  });
}

export function GroupDynamicsScreen() {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState(() => localStorage.getItem('student_id') || '22000000');
  const [groups, setGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [members, setMembers] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [availabilityRows, setAvailabilityRows] = useState([]);
  const [message, setMessage] = useState('');

  const [createForm, setCreateForm] = useState({
    name: '',
    category: '',
    description: '',
  });

  const [filters, setFilters] = useState({
    query: '',
    category: '',
    sortBy: 'name_asc',
  });

  const [availabilityForm, setAvailabilityForm] = useState({
    day: 'Mon',
    startTime: '09:00',
    endTime: '18:00',
    slotMinutes: '60',
  });

  const selectedGroup = useMemo(
    () => groups.find((group) => group.group_id === selectedGroupId) || null,
    [groups, selectedGroupId],
  );
  const isSelectedGroupAdmin = useMemo(
    () => members.some((member) => member.student_id === studentId && member.is_admin),
    [members, studentId],
  );

  function updateCreateForm(field, value) {
    setCreateForm((current) => ({ ...current, [field]: value }));
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function updateAvailabilityForm(field, value) {
    setAvailabilityForm((current) => ({ ...current, [field]: value }));
  }

  async function loadGroups() {
    if (!studentId.trim()) {
      setMessage('Student ID is required to load groups.');
      return;
    }

    try {
      const params = new URLSearchParams({
        student_id: studentId,
        query: filters.query,
        category: filters.category,
        sort_by: filters.sortBy,
      });
      const data = await apiGet(`/api/groups?${params.toString()}`, studentId);
      setGroups(data.groups || []);
      setCategories(data.categories || []);
      if (selectedGroupId && !(data.groups || []).some((group) => group.group_id === selectedGroupId)) {
        setSelectedGroupId('');
        setMembers([]);
        setPendingRequests([]);
        setAvailabilityRows([]);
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

  useEffect(() => {
    loadGroups();
  }, [studentId, filters.query, filters.category, filters.sortBy]);

  useEffect(() => {
    loadMembers(selectedGroupId);
  }, [selectedGroupId]);

  useEffect(() => {
    if (isSelectedGroupAdmin) {
      loadPendingRequests(selectedGroupId);
    } else {
      setPendingRequests([]);
    }
  }, [selectedGroupId, isSelectedGroupAdmin]);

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

  function handleLogout() {
    localStorage.removeItem('student_id');
    localStorage.removeItem('student_email');
    localStorage.removeItem('student_name');
    navigate('/');
  }

  return (
    <CenteredPage className="items-start py-10">
      <div className="w-full max-w-6xl space-y-6">
        <AppCard className="max-w-none">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <FormField label="Current Student ID" htmlFor="student-id">
              <TextInput
                id="student-id"
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                placeholder="22000000"
              />
            </FormField>
            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
              Demo auth context: set this value to act as a different student.
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333] hover:opacity-90 transition-opacity"
            >
              Logout
            </button>
          </div>
        </AppCard>

        <div className="grid lg:grid-cols-2 gap-6">
          <AppCard className="max-w-none">
            <h2 className="text-xl font-semibold mb-4">Create Group</h2>
            <form className="space-y-4" onSubmit={handleCreateGroup}>
              <FormField label="Group Name" htmlFor="group-name">
                <TextInput
                  id="group-name"
                  value={createForm.name}
                  onChange={(event) => updateCreateForm('name', event.target.value)}
                />
              </FormField>

              <FormField label="Category" htmlFor="group-category">
                <TextInput
                  id="group-category"
                  value={createForm.category}
                  onChange={(event) => updateCreateForm('category', event.target.value)}
                  placeholder="Study, Project, Club"
                />
              </FormField>

              <FormField label="Description" htmlFor="group-description">
                <textarea
                  id="group-description"
                  className={selectClassName}
                  rows={3}
                  value={createForm.description}
                  onChange={(event) => updateCreateForm('description', event.target.value)}
                  placeholder="What is this group for?"
                />
              </FormField>

              <PrimaryButton type="submit">Create Group</PrimaryButton>
            </form>
          </AppCard>

          <AppCard className="max-w-none">
            <h2 className="text-xl font-semibold mb-4">Find Groups</h2>
            <div className="grid sm:grid-cols-3 gap-3 mb-4">
              <TextInput
                value={filters.query}
                onChange={(event) => updateFilter('query', event.target.value)}
                placeholder="Search name/category/description"
              />
              <select
                className={selectClassName}
                value={filters.category}
                onChange={(event) => updateFilter('category', event.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <select
                className={selectClassName}
                value={filters.sortBy}
                onChange={(event) => updateFilter('sortBy', event.target.value)}
              >
                {SORT_OPTIONS.map((sort) => (
                  <option key={sort.value} value={sort.value}>
                    {sort.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {groups.map((group) => (
                <div
                  key={group.group_id}
                  className={`rounded-lg border p-4 cursor-pointer transition-colors ${
                    selectedGroupId === group.group_id
                      ? 'border-[#0D6EFD] dark:border-[#3B82F6] bg-blue-50/40 dark:bg-blue-900/20'
                      : 'border-[#CED4DA]/60 dark:border-[#333333]/60'
                  }`}
                  onClick={() => setSelectedGroupId(group.group_id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{group.name}</h3>
                      <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{group.category || 'Uncategorized'}</p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C]">
                      {group.member_count} members
                    </span>
                  </div>
                  <p className="text-sm mt-2 text-[#495057] dark:text-[#B0B0B0]">{group.description || 'No description.'}</p>
                  <div className="mt-3 flex gap-2">
                    {!group.is_member && !group.has_pending_request ? (
                      <button
                        type="button"
                        className="px-3 py-1.5 rounded-lg text-sm bg-[#0D6EFD] dark:bg-[#3B82F6] text-white"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleJoin(group.group_id);
                        }}
                      >
                        Send Join Request
                      </button>
                    ) : null}
                    {group.has_pending_request ? (
                      <span className="px-3 py-1.5 rounded-lg text-sm bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                        Pending Request
                      </span>
                    ) : null}
                    {group.is_member ? (
                      <button
                        type="button"
                        className="px-3 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleLeave(group.group_id);
                        }}
                      >
                        Leave Group
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
              {groups.length === 0 ? <p className="text-sm text-[#6C757D]">No groups match filters.</p> : null}
            </div>
          </AppCard>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <AppCard className="max-w-none">
            <h2 className="text-xl font-semibold mb-4">Member Management</h2>
            <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0] mb-3">
              Policy: last admin cannot leave or be removed while other members remain.
            </p>
            <div className="space-y-2">
              {selectedGroup ? (
                members.map((member) => (
                  <div key={member.student_id} className="flex items-center justify-between rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3">
                    <div>
                      <div className="font-medium">{member.name}</div>
                      <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                        {member.student_id} • {member.email}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {member.is_admin ? (
                        <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C]">Admin</span>
                      ) : null}
                      {member.student_id !== studentId ? (
                        <button
                          type="button"
                          className="px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                          onClick={() => handleRemoveMember(member.student_id)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#6C757D]">Select a group to manage members.</p>
              )}
            </div>
          </AppCard>

          <AppCard className="max-w-none">
            <h2 className="text-xl font-semibold mb-4">Pending Join Requests</h2>
            {!selectedGroup ? <p className="text-sm text-[#6C757D]">Select a group first.</p> : null}
            {selectedGroup && !isSelectedGroupAdmin ? (
              <p className="text-sm text-[#6C757D]">Only admins can see pending requests.</p>
            ) : null}
            {selectedGroup && isSelectedGroupAdmin ? (
              <div className="space-y-2">
                {pendingRequests.map((request) => (
                  <div
                    key={request.request_id}
                    className="flex items-center justify-between rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3"
                  >
                    <div>
                      <div className="font-medium">{request.name}</div>
                      <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                        {request.student_id} • {request.email}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="px-2.5 py-1.5 rounded-lg text-sm bg-emerald-600 text-white"
                        onClick={() => handleJoinRequestDecision(request.request_id, 'approved')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                        onClick={() => handleJoinRequestDecision(request.request_id, 'rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
                {pendingRequests.length === 0 ? (
                  <p className="text-sm text-[#6C757D]">No pending requests.</p>
                ) : null}
              </div>
            ) : null}
          </AppCard>
        </div>

        <div className="grid lg:grid-cols-1 gap-6">
          <AppCard className="max-w-none">
            <h2 className="text-xl font-semibold mb-4">Collective Availability</h2>
            <form className="grid sm:grid-cols-2 gap-3 mb-4" onSubmit={handleLoadAvailability}>
              <FormField label="Day" htmlFor="availability-day">
                <select
                  id="availability-day"
                  className={selectClassName}
                  value={availabilityForm.day}
                  onChange={(event) => updateAvailabilityForm('day', event.target.value)}
                >
                  {DAY_OPTIONS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Slot Minutes" htmlFor="availability-slot-minutes">
                <TextInput
                  id="availability-slot-minutes"
                  value={availabilityForm.slotMinutes}
                  onChange={(event) => updateAvailabilityForm('slotMinutes', event.target.value)}
                />
              </FormField>
              <FormField label="Start Time" htmlFor="availability-start-time">
                <TextInput
                  id="availability-start-time"
                  type="time"
                  value={availabilityForm.startTime}
                  onChange={(event) => updateAvailabilityForm('startTime', event.target.value)}
                />
              </FormField>
              <FormField label="End Time" htmlFor="availability-end-time">
                <TextInput
                  id="availability-end-time"
                  type="time"
                  value={availabilityForm.endTime}
                  onChange={(event) => updateAvailabilityForm('endTime', event.target.value)}
                />
              </FormField>
              <div className="sm:col-span-2">
                <PrimaryButton type="submit">Calculate Availability</PrimaryButton>
              </div>
            </form>

            <div className="overflow-x-auto rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60">
              <table className="w-full text-sm">
                <thead className="bg-[#F1F3F5] dark:bg-[#2C2C2C]">
                  <tr>
                    <th className="text-left px-3 py-2">Interval</th>
                    <th className="text-left px-3 py-2">Available</th>
                    <th className="text-left px-3 py-2">Conflicts</th>
                    <th className="text-left px-3 py-2">Conflict IDs</th>
                  </tr>
                </thead>
                <tbody>
                  {availabilityRows.map((row) => (
                    <tr key={`${row.slot_start}-${row.slot_end}`} className="border-t border-[#CED4DA]/40 dark:border-[#333333]/50">
                      <td className="px-3 py-2">{row.slot_start}-{row.slot_end}</td>
                      <td className="px-3 py-2">{row.available_count} / {row.total_members}</td>
                      <td className="px-3 py-2">{row.conflicts_count}</td>
                      <td className="px-3 py-2">{(row.conflicting_member_ids || []).join(', ') || '-'}</td>
                    </tr>
                  ))}
                  {availabilityRows.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-[#6C757D]" colSpan={4}>
                        Select a group and calculate availability.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </AppCard>
        </div>

        <AppCard className="max-w-none">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-[#495057] dark:text-[#B0B0B0]">{message || 'Ready.'}</p>
            <div className="flex gap-3 text-sm">
              <Link to="/" className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline">Login</Link>
              <Link to="/chat" className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline">Chat</Link>
              <Link to="/schedule" className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline">Schedule</Link>
            </div>
          </div>
        </AppCard>
      </div>
    </CenteredPage>
  );
}
