import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, Clock3, Plus, Search, Trash2 } from 'lucide-react';
import { PrimaryButton, TextInput } from './ui';

const COURSE_CATALOG = [
  {
    id: 'CS353-001',
    courseCode: 'CS 353',
    title: 'Database Systems',
    dept: 'CS',
    instructor: 'S. Acar',
    credits: 4,
    slots: [
      { day: 'Tue', start: '10:40', end: '12:30' },
      { day: 'Thu', start: '10:40', end: '12:30' },
    ],
  },
  {
    id: 'CS342-001',
    courseCode: 'CS 342',
    title: 'Operating Systems',
    dept: 'CS',
    instructor: 'B. Gursoy',
    credits: 4,
    slots: [
      { day: 'Mon', start: '13:40', end: '15:30' },
      { day: 'Wed', start: '13:40', end: '15:30' },
    ],
  },
  {
    id: 'MATH241-002',
    courseCode: 'MATH 241',
    title: 'Discrete Mathematics',
    dept: 'MATH',
    instructor: 'A. Kaplan',
    credits: 3,
    slots: [
      { day: 'Tue', start: '15:40', end: '16:30' },
      { day: 'Thu', start: '15:40', end: '16:30' },
    ],
  },
  {
    id: 'IE306-001',
    courseCode: 'IE 306',
    title: 'Systems Simulation',
    dept: 'IE',
    instructor: 'E. Ucar',
    credits: 3,
    slots: [{ day: 'Fri', start: '09:40', end: '12:30' }],
  },
];

const INITIAL_COURSE_IDS = ['CS342-001'];

const INITIAL_EVENTS = [
  {
    id: 'event-1',
    title: 'Project sync',
    kind: 'one-time',
    date: '2026-03-24',
    start: '15:00',
    end: '16:00',
    note: 'Meet with teammates before demo.',
  },
  {
    id: 'event-2',
    title: 'Gym',
    kind: 'weekly',
    byDays: ['Thu'],
    start: '18:00',
    end: '19:00',
    note: 'Recurring personal event.',
  },
];

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function isTimeOverlap(startA, endA, startB, endB) {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(endA) > toMinutes(startB);
}

function getDayFromDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
}

function getEventDays(event) {
  if (event.kind === 'weekly') {
    return event.byDays;
  }

  return event.date ? [getDayFromDate(event.date)] : [];
}

function formatEventLabel(event) {
  if (event.kind === 'weekly') {
    return `Weekly • ${event.byDays.join(', ')} • ${event.start}-${event.end}`;
  }

  return `${event.date} • ${event.start}-${event.end}`;
}

function formatSlots(slots) {
  return slots.map((slot) => `${slot.day} ${slot.start}-${slot.end}`).join(' • ');
}

function matchesFilters(course, filters) {
  const query = filters.query.trim().toLowerCase();
  const matchesQuery =
    !query ||
    course.courseCode.toLowerCase().includes(query) ||
    course.title.toLowerCase().includes(query) ||
    course.instructor.toLowerCase().includes(query);
  const matchesDept = !filters.dept || course.dept === filters.dept;
  const matchesDay = !filters.day || course.slots.some((slot) => slot.day === filters.day);
  const matchesStartAfter = !filters.startAfter || course.slots.some((slot) => slot.start >= filters.startAfter);

  return matchesQuery && matchesDept && matchesDay && matchesStartAfter;
}

function intersectsOnDay(daysA, daysB) {
  return daysA.filter((day) => daysB.includes(day));
}

export function ScheduleScreen() {
  const [filters, setFilters] = useState({
    query: '',
    dept: '',
    day: '',
    startAfter: '',
  });
  const [selectedCourseIds, setSelectedCourseIds] = useState(INITIAL_COURSE_IDS);
  const [personalEvents, setPersonalEvents] = useState(INITIAL_EVENTS);
  const [feedback, setFeedback] = useState('');
  const [eventForm, setEventForm] = useState({
    title: '',
    kind: 'one-time',
    date: '2026-03-26',
    byDays: ['Tue'],
    start: '14:40',
    end: '15:30',
    note: '',
  });

  const selectedCourses = COURSE_CATALOG.filter((course) => selectedCourseIds.includes(course.id));
  const filteredCourses = COURSE_CATALOG.filter((course) => matchesFilters(course, filters));

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function updateEventForm(field, value) {
    setEventForm((current) => ({ ...current, [field]: value }));
  }

  function toggleWeeklyDay(day) {
    setEventForm((current) => {
      const exists = current.byDays.includes(day);
      return {
        ...current,
        byDays: exists ? current.byDays.filter((item) => item !== day) : [...current.byDays, day],
      };
    });
  }

  function getCourseConflicts(candidateCourse) {
    const conflicts = [];

    for (const enrolledCourse of selectedCourses) {
      if (enrolledCourse.id === candidateCourse.id) {
        continue;
      }

      for (const candidateSlot of candidateCourse.slots) {
        for (const enrolledSlot of enrolledCourse.slots) {
          if (
            candidateSlot.day === enrolledSlot.day &&
            isTimeOverlap(candidateSlot.start, candidateSlot.end, enrolledSlot.start, enrolledSlot.end)
          ) {
            conflicts.push(
              `${candidateCourse.courseCode} conflicts with ${enrolledCourse.courseCode} on ${candidateSlot.day} (${candidateSlot.start}-${candidateSlot.end}).`,
            );
          }
        }
      }
    }

    for (const event of personalEvents) {
      const eventDays = getEventDays(event);

      for (const candidateSlot of candidateCourse.slots) {
        if (
          eventDays.includes(candidateSlot.day) &&
          isTimeOverlap(candidateSlot.start, candidateSlot.end, event.start, event.end)
        ) {
          conflicts.push(
            `${candidateCourse.courseCode} conflicts with personal event "${event.title}" on ${candidateSlot.day} (${event.start}-${event.end}).`,
          );
        }
      }
    }

    return conflicts;
  }

  function getEventConflicts(candidateEvent, excludedEventId = null) {
    const conflicts = [];
    const candidateDays = getEventDays(candidateEvent);

    for (const enrolledCourse of selectedCourses) {
      for (const slot of enrolledCourse.slots) {
        if (
          candidateDays.includes(slot.day) &&
          isTimeOverlap(candidateEvent.start, candidateEvent.end, slot.start, slot.end)
        ) {
          conflicts.push(
            `"${candidateEvent.title}" conflicts with ${enrolledCourse.courseCode} on ${slot.day} (${slot.start}-${slot.end}).`,
          );
        }
      }
    }

    for (const event of personalEvents) {
      if (event.id === excludedEventId) {
        continue;
      }

      const sharedDays = intersectsOnDay(candidateDays, getEventDays(event));
      const sameDate =
        candidateEvent.kind === 'one-time' &&
        event.kind === 'one-time' &&
        candidateEvent.date &&
        event.date &&
        candidateEvent.date === event.date;
      const canConflict = event.kind === 'weekly' || candidateEvent.kind === 'weekly' || sameDate;

      if (sharedDays.length > 0 && canConflict && isTimeOverlap(candidateEvent.start, candidateEvent.end, event.start, event.end)) {
        conflicts.push(`"${candidateEvent.title}" conflicts with personal event "${event.title}" on ${sharedDays.join(', ')}.`);
      }
    }

    return conflicts;
  }

  function handleAddCourse(course) {
    if (selectedCourseIds.includes(course.id)) {
      setFeedback(`${course.courseCode} is already in the schedule.`);
      return;
    }

    const conflicts = getCourseConflicts(course);

    if (conflicts.length > 0) {
      setFeedback(conflicts[0]);
      return;
    }

    setSelectedCourseIds((current) => [...current, course.id]);
    setFeedback(`${course.courseCode} added to the personal schedule mockup.`);
  }

  function handleRemoveCourse(courseId) {
    const removedCourse = COURSE_CATALOG.find((course) => course.id === courseId);
    setSelectedCourseIds((current) => current.filter((id) => id !== courseId));
    setFeedback(`${removedCourse.courseCode} removed from the personal schedule mockup.`);
  }

  function handleAddEvent() {
    if (!eventForm.title || !eventForm.start || !eventForm.end) {
      setFeedback('Custom event form requires title, start time, and end time.');
      return;
    }

    if (toMinutes(eventForm.start) >= toMinutes(eventForm.end)) {
      setFeedback('Event end time must be later than start time.');
      return;
    }

    if (eventForm.kind === 'one-time' && !eventForm.date) {
      setFeedback('One-time events require a date.');
      return;
    }

    if (eventForm.kind === 'weekly' && eventForm.byDays.length === 0) {
      setFeedback('Weekly events require at least one day.');
      return;
    }

    const candidateEvent = {
      id: `event-${Date.now()}`,
      ...eventForm,
      byDays: [...eventForm.byDays].sort((left, right) => DAY_ORDER.indexOf(left) - DAY_ORDER.indexOf(right)),
    };

    const conflicts = getEventConflicts(candidateEvent);

    if (conflicts.length > 0) {
      setFeedback(conflicts[0]);
      return;
    }

    setPersonalEvents((current) => [...current, candidateEvent]);
    setEventForm({
      title: '',
      kind: 'one-time',
      date: '2026-03-26',
      byDays: ['Tue'],
      start: '14:40',
      end: '15:30',
      note: '',
    });
    setFeedback(`"${candidateEvent.title}" added to the schedule mockup.`);
  }

  function handleRemoveEvent(eventId) {
    const removedEvent = personalEvents.find((event) => event.id === eventId);
    setPersonalEvents((current) => current.filter((event) => event.id !== eventId));
    setFeedback(`"${removedEvent.title}" removed from the schedule mockup.`);
  }

  return (
    <div className="min-h-screen px-4 py-20 md:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="flex flex-col gap-4 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E] md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#0D6EFD] dark:text-[#60A5FA]">
              Section 2.3-B
            </p>
            <h1 className="text-3xl font-bold text-[#212529] dark:text-[#E0E0E0]">Manage Personal Schedule</h1>
            <p className="max-w-2xl text-sm text-[#6C757D] dark:text-[#A0A0A0]">
              This mock screen covers course search/filtering, add/remove course flow, custom event entry, and overlap
              feedback before a change is accepted.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            <Link
              to="/"
              className="rounded-full border border-[#CED4DA] px-4 py-2 text-[#212529] transition-colors hover:bg-[#F8F9FA] dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]"
            >
              Login Mockup
            </Link>
            <Link
              to="/chat"
              className="rounded-full border border-[#CED4DA] px-4 py-2 text-[#212529] transition-colors hover:bg-[#F8F9FA] dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]"
            >
              Group Chat Mockup
            </Link>
          </div>
        </div>

        {feedback ? (
          <div className="flex items-start gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1D4ED8] dark:border-[#1D4ED8]/50 dark:bg-[#172554] dark:text-[#BFDBFE]">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{feedback}</span>
          </div>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1.1fr_1.3fr_1fr]">
          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <Search size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Search & Filter Courses</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">UI sketch for the course discovery flow.</p>
              </div>
            </div>

            <div className="space-y-4">
              <TextInput
                value={filters.query}
                onChange={(event) => updateFilter('query', event.target.value)}
                placeholder="Search by course code, title, or instructor"
              />

              <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                <select
                  className="w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-2.5 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]"
                  value={filters.dept}
                  onChange={(event) => updateFilter('dept', event.target.value)}
                >
                  <option value="">All departments</option>
                  <option value="CS">CS</option>
                  <option value="IE">IE</option>
                  <option value="MATH">MATH</option>
                </select>

                <select
                  className="w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-2.5 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]"
                  value={filters.day}
                  onChange={(event) => updateFilter('day', event.target.value)}
                >
                  <option value="">Any day</option>
                  {DAY_ORDER.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>

                <TextInput
                  type="time"
                  value={filters.startAfter}
                  onChange={(event) => updateFilter('startAfter', event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3">
              {filteredCourses.map((course) => {
                const conflicts = getCourseConflicts(course);
                const isSelected = selectedCourseIds.includes(course.id);

                return (
                  <article
                    key={course.id}
                    className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 dark:border-[#333333] dark:bg-[#161616]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#DBEAFE] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]">
                            {course.courseCode}
                          </span>
                          <span className="text-xs text-[#6C757D] dark:text-[#A0A0A0]">{course.credits} credits</span>
                        </div>
                        <h3 className="font-semibold">{course.title}</h3>
                        <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                          {course.instructor} • {formatSlots(course.slots)}
                        </p>
                        {conflicts.length > 0 && !isSelected ? (
                          <p className="text-xs text-[#DC2626]">{conflicts[0]}</p>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddCourse(course)}
                        disabled={isSelected}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0D6EFD] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
                      >
                        <Plus size={16} />
                        {isSelected ? 'Added' : 'Add'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <CalendarDays size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Current Personal Schedule</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                  Courses and personal events shown together for overlap visibility.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6C757D] dark:text-[#A0A0A0]">
                Enrolled Courses
              </h3>
              {selectedCourses.map((course) => (
                <article
                  key={course.id}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 dark:border-[#333333] dark:bg-[#161616]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-semibold">{course.courseCode}</p>
                      <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{course.title}</p>
                      <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{formatSlots(course.slots)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCourse(course.id)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#FCA5A5] px-3 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#3F1111]"
                    >
                      <Trash2 size={16} />
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6C757D] dark:text-[#A0A0A0]">
                Custom Events
              </h3>
              {personalEvents.map((event) => (
                <article
                  key={event.id}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 dark:border-[#333333] dark:bg-[#161616]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-semibold">{event.title}</p>
                      <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{formatEventLabel(event)}</p>
                      {event.note ? <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{event.note}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveEvent(event.id)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#FCA5A5] px-3 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#3F1111]"
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <Clock3 size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Add Custom Event</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                  One-time and weekly event inputs share the same overlap guard.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <TextInput
                value={eventForm.title}
                onChange={(event) => updateEventForm('title', event.target.value)}
                placeholder="Event title"
              />

              <select
                className="w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-2.5 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]"
                value={eventForm.kind}
                onChange={(event) => updateEventForm('kind', event.target.value)}
              >
                <option value="one-time">One-time event</option>
                <option value="weekly">Weekly event</option>
              </select>

              {eventForm.kind === 'one-time' ? (
                <TextInput
                  type="date"
                  value={eventForm.date}
                  onChange={(event) => updateEventForm('date', event.target.value)}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {DAY_ORDER.slice(0, 5).map((day) => {
                    const active = eventForm.byDays.includes(day);

                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWeeklyDay(day)}
                        className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-[#0D6EFD] text-white'
                            : 'border border-[#CED4DA] text-[#212529] hover:bg-[#F8F9FA] dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <TextInput
                  type="time"
                  value={eventForm.start}
                  onChange={(event) => updateEventForm('start', event.target.value)}
                />
                <TextInput
                  type="time"
                  value={eventForm.end}
                  onChange={(event) => updateEventForm('end', event.target.value)}
                />
              </div>

              <textarea
                value={eventForm.note}
                onChange={(event) => updateEventForm('note', event.target.value)}
                placeholder="Optional note"
                className="min-h-28 w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-3 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]"
              />

              <PrimaryButton type="button" onClick={handleAddEvent}>
                Add Event
              </PrimaryButton>
            </div>

            <div className="rounded-2xl border border-dashed border-[#BFDBFE] bg-[#EFF6FF] p-4 text-sm text-[#1D4ED8] dark:border-[#1D4ED8]/50 dark:bg-[#172554] dark:text-[#BFDBFE]">
              Suggested interaction for the report: when a new course or event collides with existing items, keep the
              user on this screen and display the exact conflicting day and time instead of failing silently.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
