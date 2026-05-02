import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CalendarDays, Clock3, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { PrimaryButton, TextInput } from './ui';
import { apiDelete, apiGet, apiPost } from '../utils/api';

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const selectClassName =
  'w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-2.5 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]';
const eventFormDefaults = {
  title: '',
  kind: 'one-time',
  date: '',
  byDays: ['Tue'],
  startTime: '14:40',
  endTime: '15:30',
  note: '',
};

function toMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function courseKey(courseCode, sectionId) {
  return `${courseCode}::${sectionId}`;
}

function formatEventLabel(event) {
  if (event.kind === 'weekly') {
    const days = (event.by_days || []).join(', ') || 'No day';
    return `Weekly - ${days} - ${event.start_time}-${event.end_time}`;
  }

  const dayText = event.date || 'No date';
  return `${dayText} - ${event.start_time}-${event.end_time}`;
}

function formatConflict(conflict) {
  const typeLabel =
    conflict.type === 'course'
      ? 'Course'
      : conflict.type === 'one_time_event' || conflict.type === 'one-time-event'
        ? 'One-time event'
        : 'Periodic event';

  if (conflict.day && conflict.start_time && conflict.end_time) {
    return `${typeLabel} ${conflict.conflicting_id} on ${conflict.day} (${conflict.start_time}-${conflict.end_time})`;
  }

  return `${typeLabel} ${conflict.conflicting_id}`;
}

function normalizeFeedbackType(type) {
  if (type === 'success') {
    return 'success';
  }

  return 'error';
}

export function ScheduleScreen() {
  const navigate = useNavigate();
  const [studentId] = useState(() => sessionStorage.getItem('student_id') || '');
  const [filters, setFilters] = useState({
    query: '',
    dept: '',
    day: '',
    startAfter: '',
  });
  const [courseResults, setCourseResults] = useState([]);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [personalEvents, setPersonalEvents] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [conflicts, setConflicts] = useState([]);
  const [isScheduleLoading, setIsScheduleLoading] = useState(true);
  const [isCourseSearchLoading, setIsCourseSearchLoading] = useState(true);
  const [courseActionKey, setCourseActionKey] = useState('');
  const [eventActionId, setEventActionId] = useState('');
  const [isEventSubmitting, setIsEventSubmitting] = useState(false);
  const [eventForm, setEventForm] = useState(eventFormDefaults);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const enrolledCourseCodes = useMemo(
    () => new Set(enrolledCourses.map((course) => course.course_code)),
    [enrolledCourses],
  );

  const deptOptions = useMemo(() => {
    const mergedDepartments = [...courseResults, ...enrolledCourses]
      .map((course) => course.dept_code)
      .filter(Boolean)
      .filter((value, index, array) => array.indexOf(value) === index);

    return mergedDepartments.sort((left, right) => left.localeCompare(right));
  }, [courseResults, enrolledCourses]);

  const updateFilter = useCallback((field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
    setCurrentPage(1);
  }, []);

  const updateEventForm = useCallback((field, value) => {
    setEventForm((current) => ({ ...current, [field]: value }));
  }, []);

  const toggleWeeklyDay = useCallback((day) => {
    setEventForm((current) => {
      const exists = current.byDays.includes(day);

      return {
        ...current,
        byDays: exists ? current.byDays.filter((item) => item !== day) : [...current.byDays, day],
      };
    });
  }, []);

  const loadSchedule = useCallback(async () => {
    if (!studentId) {
      setFeedback({ type: 'error', message: 'Missing student session. Please login again.' });
      setIsScheduleLoading(false);
      return;
    }

    setIsScheduleLoading(true);
    try {
      const data = await apiGet('/api/schedule', studentId);
      setEnrolledCourses(data.courses || []);
      setPersonalEvents(data.events || []);
    } catch (error) {
      if (error.status === 404) {
        setFeedback({ type: 'error', message: 'Student not found. Please login again.' });
      } else {
        setFeedback({ type: 'error', message: error.message });
      }
    } finally {
      setIsScheduleLoading(false);
    }
  }, [studentId]);

  const loadCourses = useCallback(async () => {
    if (!studentId) {
      setIsCourseSearchLoading(false);
      return;
    }

    const params = new URLSearchParams();
    params.set('student_id', studentId);
    if (filters.query.trim()) {
      params.set('query', filters.query.trim());
    }
    if (filters.dept) {
      params.set('dept', filters.dept);
    }
    if (filters.day) {
      params.set('day', filters.day);
    }
    if (filters.startAfter) {
      params.set('start_after', filters.startAfter);
    }

    setIsCourseSearchLoading(true);
    try {
      const data = await apiGet(`/api/schedule/courses?${params.toString()}`, studentId);
      setCourseResults(data.courses || []);
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setIsCourseSearchLoading(false);
    }
  }, [filters.day, filters.dept, filters.query, filters.startAfter, studentId]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCourses();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadCourses]);

  async function handleAddCourse(course) {
    const key = courseKey(course.course_code, course.section_id);
    setCourseActionKey(key);
    setConflicts([]);

    try {
      await apiPost('/api/schedule/courses/add', studentId, {
        course_code: course.course_code,
        section_id: course.section_id,
      });

      setFeedback({
        type: 'success',
        message: `${course.course_code}-${course.section_id} added to schedule.`,
      });
      await Promise.all([loadSchedule(), loadCourses()]);
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
      if (Array.isArray(error.body?.conflicts)) {
        setConflicts(error.body.conflicts);
      }
    } finally {
      setCourseActionKey('');
    }
  }

  async function handleRemoveCourse(courseCode, sectionId) {
    const key = courseKey(courseCode, sectionId);
    setCourseActionKey(key);
    setConflicts([]);

    try {
      await apiDelete('/api/schedule/courses/remove', studentId, {
        course_code: courseCode,
        section_id: sectionId,
      });

      setFeedback({ type: 'success', message: `${courseCode}-${sectionId} removed from schedule.` });
      await Promise.all([loadSchedule(), loadCourses()]);
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setCourseActionKey('');
    }
  }

  async function handleAddEvent() {
    setConflicts([]);

    if (!eventForm.title || !eventForm.startTime || !eventForm.endTime) {
      setFeedback({ type: 'error', message: 'Custom event requires title, start time, and end time.' });
      return;
    }

    if (toMinutes(eventForm.startTime) >= toMinutes(eventForm.endTime)) {
      setFeedback({ type: 'error', message: 'Event end time must be later than start time.' });
      return;
    }

    if (eventForm.kind === 'one-time' && !eventForm.date) {
      setFeedback({ type: 'error', message: 'One-time events require a date.' });
      return;
    }

    if (eventForm.kind === 'weekly' && eventForm.byDays.length === 0) {
      setFeedback({ type: 'error', message: 'Weekly events require at least one day.' });
      return;
    }

    const sortedDays = [...eventForm.byDays].sort((left, right) => DAY_ORDER.indexOf(left) - DAY_ORDER.indexOf(right));
    const payload = {
      title: eventForm.title,
      kind: eventForm.kind,
      date: eventForm.kind === 'one-time' ? eventForm.date : undefined,
      by_days: eventForm.kind === 'weekly' ? sortedDays : undefined,
      start_time: eventForm.startTime,
      end_time: eventForm.endTime,
      note: eventForm.note,
    };

    setIsEventSubmitting(true);
    try {
      await apiPost('/api/schedule/events/add', studentId, payload);
      setFeedback({ type: 'success', message: `"${eventForm.title}" added to schedule.` });
      setEventForm(eventFormDefaults);
      await loadSchedule();
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
      if (Array.isArray(error.body?.conflicts)) {
        setConflicts(error.body.conflicts);
      }
    } finally {
      setIsEventSubmitting(false);
    }
  }

  async function handleRemoveEvent(eventId, title) {
    setEventActionId(eventId);
    setConflicts([]);

    try {
      await apiDelete(`/api/schedule/events/${eventId}/remove`, studentId, {});
      setFeedback({ type: 'success', message: `"${title}" removed from schedule.` });
      await loadSchedule();
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setEventActionId('');
    }
  }

  function handleGoBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  }

  return (
    <div className="min-h-screen px-4 py-20 md:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="flex flex-col gap-4 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E] md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-[#212529] dark:text-[#E0E0E0]">Manage Personal Schedule</h1>
            <p className="max-w-2xl text-sm text-[#6C757D] dark:text-[#A0A0A0]">
              Search for courses, add or remove them from your schedule, and manage custom events with overlap checks.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#CED4DA] px-4 py-2 text-sm font-semibold text-[#212529] transition-colors hover:bg-[#F8F9FA] dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]"
          >
            <ArrowLeft size={16} />
            Go Back
          </button>
        </div>

        {feedback.message ? (
          <div
            className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${
              normalizeFeedbackType(feedback.type) === 'success'
                ? 'border border-[#86EFAC] bg-[#F0FDF4] text-[#166534] dark:border-[#166534]/40 dark:bg-[#052E16] dark:text-[#BBF7D0]'
                : 'border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3F1111] dark:text-[#FECACA]'
            }`}
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{feedback.message}</span>
          </div>
        ) : null}

        {conflicts.length > 0 ? (
          <div className="rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-sm text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3F1111] dark:text-[#FECACA]">
            <p className="font-semibold">Detected overlaps</p>
            <ul className="mt-2 space-y-1">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.type}-${conflict.conflicting_id}-${index}`}>{formatConflict(conflict)}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <Search size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Search & Filter Courses</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">Results are fetched from the schedule API.</p>
              </div>
            </div>

            <div className="space-y-4">
              <TextInput
                value={filters.query}
                onChange={(event) => updateFilter('query', event.target.value)}
                placeholder="Search by course code or title"
              />

              <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                <select
                  className={selectClassName}
                  value={filters.dept}
                  onChange={(event) => updateFilter('dept', event.target.value)}
                >
                  <option value="">All departments</option>
                  {deptOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>

                <select
                  className={selectClassName}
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

            {isCourseSearchLoading ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#6C757D] dark:border-[#333333] dark:bg-[#161616] dark:text-[#A0A0A0]">
                <Loader2 size={16} className="animate-spin" />
                Loading course results...
              </div>
            ) : courseResults.length === 0 ? (
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#6C757D] dark:border-[#333333] dark:bg-[#161616] dark:text-[#A0A0A0]">
                No course sections matched these filters.
              </div>
            ) : (
              <div className="space-y-3">
                {courseResults.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((course) => {
                  const key = courseKey(course.course_code, course.section_id);
                  const isEnrolled = enrolledCourseCodes.has(course.course_code) || course.is_enrolled;
                  const isMutating = courseActionKey === key;

                  return (
                    <article
                      key={key}
                      className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 dark:border-[#333333] dark:bg-[#161616]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#DBEAFE] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]">
                              {course.course_code}
                            </span>
                            <span className="text-xs text-[#6C757D] dark:text-[#A0A0A0]">Section {course.section_id}</span>
                            <span className="text-xs text-[#6C757D] dark:text-[#A0A0A0]">Quota {course.quota}</span>
                          </div>
                          <h3 className="font-semibold">{course.course_name}</h3>
                          <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{course.instructor}</p>
                          <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{course.weekly_schedule}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddCourse(course)}
                          disabled={isEnrolled || isMutating || !studentId}
                          className="inline-flex items-center gap-2 rounded-full bg-[#0D6EFD] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
                        >
                          {isMutating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                          {isEnrolled ? 'Enrolled' : isMutating ? 'Adding...' : 'Add'}
                        </button>
                      </div>
                    </article>
                  );
                })}
                {Math.ceil(courseResults.length / itemsPerPage) > 1 && (
                  <div className="mt-4 flex items-center justify-between border-t border-[#CED4DA]/60 pt-4 dark:border-[#333333]">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="rounded-lg border border-[#CED4DA] px-3 py-1.5 text-sm font-medium text-[#212529] transition-colors hover:bg-[#F8F9FA] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                      Page {currentPage} of {Math.ceil(courseResults.length / itemsPerPage)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(Math.ceil(courseResults.length / itemsPerPage), p + 1))}
                      disabled={currentPage === Math.ceil(courseResults.length / itemsPerPage)}
                      className="rounded-lg border border-[#CED4DA] px-3 py-1.5 text-sm font-medium text-[#212529] transition-colors hover:bg-[#F8F9FA] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#333333] dark:text-[#E0E0E0] dark:hover:bg-[#2C2C2C]"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <CalendarDays size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Current Personal Schedule</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                  Courses and personal events are loaded from backend schedule data.
                </p>
              </div>
            </div>

            {isScheduleLoading ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#6C757D] dark:border-[#333333] dark:bg-[#161616] dark:text-[#A0A0A0]">
                <Loader2 size={16} className="animate-spin" />
                Loading schedule...
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6C757D] dark:text-[#A0A0A0]">
                    Enrolled Courses
                  </h3>
                  {enrolledCourses.length === 0 ? (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#6C757D] dark:border-[#333333] dark:bg-[#161616] dark:text-[#A0A0A0]">
                      You have no enrolled courses.
                    </div>
                  ) : (
                    enrolledCourses.map((course) => {
                      const key = courseKey(course.course_code, course.section_id);
                      const isRemoving = courseActionKey === key;

                      return (
                        <article
                          key={key}
                          className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 dark:border-[#333333] dark:bg-[#161616]"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1">
                              <p className="font-semibold">
                                {course.course_code} - {course.section_id}
                              </p>
                              <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{course.course_name}</p>
                              <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{course.weekly_schedule}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveCourse(course.course_code, course.section_id)}
                              disabled={isRemoving}
                              className="inline-flex items-center gap-2 rounded-full border border-[#FCA5A5] px-3 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#3F1111]"
                            >
                              {isRemoving ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                              Remove
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6C757D] dark:text-[#A0A0A0]">
                    Custom Events
                  </h3>
                  {personalEvents.length === 0 ? (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#6C757D] dark:border-[#333333] dark:bg-[#161616] dark:text-[#A0A0A0]">
                      You have no custom events.
                    </div>
                  ) : (
                    personalEvents.map((event) => {
                      const isDeleting = eventActionId === event.event_id;

                      return (
                        <article
                          key={event.event_id}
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
                              onClick={() => handleRemoveEvent(event.event_id, event.title)}
                              disabled={isDeleting}
                              className="inline-flex items-center gap-2 rounded-full border border-[#FCA5A5] px-3 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#3F1111]"
                            >
                              {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                              Delete
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </section>

          <section className="space-y-5 rounded-3xl border border-[#CED4DA]/60 bg-white p-6 shadow-sm dark:border-[#333333] dark:bg-[#1E1E1E]">
            <div className="flex items-center gap-3">
              <Clock3 size={18} className="text-[#0D6EFD] dark:text-[#60A5FA]" />
              <div>
                <h2 className="text-lg font-semibold">Add Custom Event</h2>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                  One-time and weekly event entries are validated and checked for overlaps by the backend.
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
                className={selectClassName}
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
                  {DAY_ORDER.map((day) => {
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
                  value={eventForm.startTime}
                  onChange={(event) => updateEventForm('startTime', event.target.value)}
                />
                <TextInput
                  type="time"
                  value={eventForm.endTime}
                  onChange={(event) => updateEventForm('endTime', event.target.value)}
                />
              </div>

              <textarea
                value={eventForm.note}
                onChange={(event) => updateEventForm('note', event.target.value)}
                placeholder="Optional note"
                className="min-h-28 w-full rounded-lg border border-[#CED4DA] bg-white px-4 py-3 text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]"
              />

              <PrimaryButton type="button" onClick={handleAddEvent} disabled={isEventSubmitting || !studentId}>
                {isEventSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    Adding...
                  </span>
                ) : (
                  'Add Event'
                )}
              </PrimaryButton>
            </div>

            <div className="rounded-2xl border border-dashed border-[#BFDBFE] bg-[#EFF6FF] p-4 text-sm text-[#1D4ED8] dark:border-[#1D4ED8]/50 dark:bg-[#172554] dark:text-[#BFDBFE]">
              When a new course or event overlaps with existing schedule entries, conflict details are shown above with
              exact day and time.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
