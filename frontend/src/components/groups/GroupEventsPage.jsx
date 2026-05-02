import { AppCard, FormField, PrimaryButton, TextInput } from '../ui';
import { useGroupWorkspace } from './context';

function formatMemberConflicts(memberConflicts) {
  return memberConflicts.flatMap((member) =>
    (member.conflicts || []).map((conflict, index) => ({
      key: `${member.student_id}-${conflict.conflicting_id}-${index}`,
      text: `${member.name} (${member.student_id}) conflicts with ${conflict.type} ${conflict.conflicting_id} on ${conflict.day} ${conflict.start_time}-${conflict.end_time}`,
    })),
  );
}

export function GroupEventsPage() {
  const {
    selectedGroupId,
    groupEventForm,
    updateGroupEventForm,
    handleCreateGroupEvent,
    groupEvents,
    groupEventConflicts,
    groupEventLocationConflicts,
    isOverridingCreate,
    overridingRespondEventId,
    overridingRespondConflicts,
    handleRespondToGroupEvent,
  } = useGroupWorkspace();

  const flattenedConflicts = formatMemberConflicts(groupEventConflicts);

  return (
    <div className="space-y-6">
      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Create Group Event</h2>
        <form className="grid sm:grid-cols-2 gap-4" onSubmit={handleCreateGroupEvent}>
          <FormField label="Title" htmlFor="group-event-title">
            <TextInput
              id="group-event-title"
              value={groupEventForm.title}
              onChange={(event) => updateGroupEventForm('title', event.target.value)}
              placeholder="Study Session"
            />
          </FormField>

          <FormField label="Location" htmlFor="group-event-location">
            <TextInput
              id="group-event-location"
              value={groupEventForm.location}
              onChange={(event) => updateGroupEventForm('location', event.target.value)}
              placeholder="Library Room B"
            />
          </FormField>

          <FormField label="Date" htmlFor="group-event-date">
            <TextInput
              id="group-event-date"
              type="date"
              value={groupEventForm.date}
              onChange={(event) => updateGroupEventForm('date', event.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Time" htmlFor="group-event-start">
              <TextInput
                id="group-event-start"
                type="time"
                value={groupEventForm.startTime}
                onChange={(event) => updateGroupEventForm('startTime', event.target.value)}
              />
            </FormField>
            <FormField label="End Time" htmlFor="group-event-end">
              <TextInput
                id="group-event-end"
                type="time"
                value={groupEventForm.endTime}
                onChange={(event) => updateGroupEventForm('endTime', event.target.value)}
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <PrimaryButton
              type="submit"
              disabled={!selectedGroupId}
              onClick={(e) => {
                if (isOverridingCreate) {
                  e.preventDefault();
                  handleCreateGroupEvent(null, true);
                }
              }}
            >
              {isOverridingCreate ? 'Create Event Anyway' : 'Create Group Event'}
            </PrimaryButton>
          </div>
        </form>
      </AppCard>

      {flattenedConflicts.length > 0 ? (
        <AppCard className="max-w-none border border-[#FECACA] bg-[#FFF1F2] dark:border-[#7F1D1D] dark:bg-[#3F1111]">
          <h3 className="text-lg font-semibold text-[#991B1B] dark:text-[#FECACA]">Detected Schedule Conflicts</h3>
          <p className="text-sm text-[#991B1B] dark:text-[#FECACA] mb-2 italic">
            Creating this event will notify members regardless of their current conflicts.
          </p>
          <ul className="mt-3 space-y-2 text-sm text-[#991B1B] dark:text-[#FECACA]">
            {flattenedConflicts.map((item) => (
              <li key={item.key}>{item.text}</li>
            ))}
          </ul>
        </AppCard>
      ) : null}

      {groupEventLocationConflicts.length > 0 ? (
        <AppCard className="max-w-none border border-[#FECACA] bg-[#FFF1F2] dark:border-[#7F1D1D] dark:bg-[#3F1111]">
          <h3 className="text-lg font-semibold text-[#991B1B] dark:text-[#FECACA]">Detected Location Conflicts</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#991B1B] dark:text-[#FECACA]">
            {groupEventLocationConflicts.map((conflict, index) => (
              <li key={`${conflict.conflicting_id}-${index}`}>
                {conflict.type} {conflict.conflicting_id} conflicts with the selected location on {conflict.day} {conflict.start_time}-{conflict.end_time}
              </li>
            ))}
          </ul>
        </AppCard>
      ) : null}

      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Group Events</h2>
        {!selectedGroupId ? (
          <p className="text-sm text-[#6C757D]">Select a group first.</p>
        ) : groupEvents.length === 0 ? (
          <p className="text-sm text-[#6C757D]">No group events have been created yet.</p>
        ) : (
          <div className="space-y-4">
            {groupEvents.map((event) => (
              <div
                key={event.event_id}
                className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-4 bg-[#F8F9FA] dark:bg-[#121212]/30"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-lg">{event.title}</h3>
                    <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                      {event.date} • {event.start_time}-{event.end_time} • {event.location}
                    </p>
                    <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                      Organizer: {event.organizer_name} ({event.organizer_student_id})
                    </p>
                    <p className="text-sm text-[#495057] dark:text-[#B0B0B0]">
                      Responses: {event.accepted_count} accepted, {event.rejected_count} rejected, {event.pending_count} pending
                    </p>

                    {overridingRespondEventId === event.event_id && overridingRespondConflicts.length > 0 && (
                      <div className="mt-3 p-3 rounded-lg border border-[#FECACA] bg-[#FFF1F2] dark:border-[#7F1D1D] dark:bg-[#3F1111] text-xs text-[#991B1B] dark:text-[#FECACA]">
                        <p className="font-bold mb-1 underline">Conflicts with your schedule:</p>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {overridingRespondConflicts.map((c, i) => (
                            <li key={i}>{c.type} {c.conflicting_id} on {c.day} {c.start_time}-{c.end_time}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 lg:min-w-[220px]">
                    {event.my_response_status === 'pending' ? (
                      <>
                        <div className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 px-3 py-2 text-sm">
                          Your response: <span className="font-semibold capitalize">{event.my_response_status}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            className={`flex-1 px-3 py-2 rounded-lg text-sm transition-colors text-white ${
                              overridingRespondEventId === event.event_id ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                            onClick={() => handleRespondToGroupEvent(event.event_id, 'accepted', overridingRespondEventId === event.event_id)}
                          >
                            {overridingRespondEventId === event.event_id ? 'Accept Anyway (Override)' : 'Accept'}
                          </button>
                          <button
                            type="button"
                            className="flex-1 px-3 py-2 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333] hover:bg-[#F1F3F5] dark:hover:bg-[#2C2C2C] transition-colors"
                            onClick={() => handleRespondToGroupEvent(event.event_id, 'rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      </>
                    ) : (
                      <div
                        className={`rounded-lg px-3 py-2 text-sm font-semibold text-center capitalize ${
                          event.my_response_status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {event.my_response_status}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </AppCard>
    </div>
  );
}
