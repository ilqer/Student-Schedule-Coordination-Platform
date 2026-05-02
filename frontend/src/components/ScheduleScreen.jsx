import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarDays, Clock3, Loader2, Plus, Search, Trash2, Info, BookOpen } from 'lucide-react';
import { TextInput } from './ui';
import { apiDelete, apiGet, apiPost } from '../utils/api';

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const selectClassName =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-white transition-all';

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
    return `Weekly • ${days} • ${event.start_time}-${event.end_time}`;
  }

  const dayText = event.date || 'No date';
  return `${dayText} • ${event.start_time}-${event.end_time}`;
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

export function ScheduleScreen() {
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
  const [_isScheduleLoading, setIsScheduleLoading] = useState(true);
  const [isCourseSearchLoading, setIsCourseSearchLoading] = useState(true);
  const [courseActionKey, setCourseActionKey] = useState('');
  const [_eventActionId, setEventActionId] = useState('');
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
      setFeedback({ type: 'error', message: error.message });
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Personal Schedule</h1>
        <p className="text-gray-500 dark:text-gray-400">
          Search for courses, add or remove them from your schedule, and manage custom events with overlap checks.
        </p>
      </div>

      {feedback.message && (
        <div className={`flex items-start gap-3 rounded-2xl p-4 text-sm font-medium animate-in fade-in slide-in-from-top-2 duration-300 ${
          feedback.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30'
            : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-900/30'
        }`}>
          <AlertCircle size={18} className="shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="rounded-2xl border-2 border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/10 p-5 text-sm">
          <div className="flex items-center gap-2 text-red-800 dark:text-red-400 font-bold mb-3">
            <AlertCircle size={18} />
            <span>Schedule Conflict Detected</span>
          </div>
          <ul className="space-y-2 text-red-700 dark:text-red-300/80">
            {conflicts.map((conflict, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                {formatConflict(conflict)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Search & Filter */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                <Search size={20} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Search & Filter Courses</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Results are fetched from the Bilkent Course database.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={filters.query}
                  onChange={(e) => updateFilter('query', e.target.value)}
                  placeholder="Search by code or title..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  className={selectClassName}
                  value={filters.dept}
                  onChange={(e) => updateFilter('dept', e.target.value)}
                >
                  <option value="">All Depts</option>
                  {deptOptions.map((dept) => <option key={dept} value={dept}>{dept}</option>)}
                </select>
                <select
                  className={selectClassName}
                  value={filters.day}
                  onChange={(e) => updateFilter('day', e.target.value)}
                >
                  <option value="">Any Day</option>
                  {DAY_ORDER.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-4 min-h-[400px]">
              {isCourseSearchLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
                  <Loader2 size={32} className="animate-spin text-blue-500" />
                  <p className="font-medium">Fetching courses...</p>
                </div>
              ) : courseResults.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3 bg-gray-50 dark:bg-[#161616] rounded-2xl border border-dashed border-gray-200 dark:border-[#333333]">
                   <BookOpen size={40} className="opacity-20" />
                   <p className="font-medium text-sm">No courses found matching your criteria.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {courseResults.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((course) => {
                    const key = courseKey(course.course_code, course.section_id);
                    const isEnrolled = enrolledCourseCodes.has(course.course_code) || course.is_enrolled;
                    const isMutating = courseActionKey === key;

                    return (
                      <div key={key} className="bg-white dark:bg-[#252525] rounded-2xl border border-gray-100 dark:border-[#333333] p-5 hover:shadow-md transition-all group">
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-3">
                              <span className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-tight">
                                {course.course_code}
                              </span>
                              <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Section {course.section_id}</span>
                            </div>
                            <h3 className="font-bold text-lg text-gray-900 dark:text-white">{course.course_name}</h3>
                            <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                               <p className="font-medium">{course.instructor}</p>
                               <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                               <p>{course.weekly_schedule}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleAddCourse(course)}
                            disabled={isEnrolled || isMutating || !studentId}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                               isEnrolled 
                               ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30' 
                               : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 disabled:bg-gray-200 dark:disabled:bg-[#333333] disabled:text-gray-400 dark:disabled:text-gray-500 disabled:shadow-none'
                            }`}
                          >
                            {isMutating ? <Loader2 size={16} className="animate-spin" /> : isEnrolled ? null : <Plus size={16} />}
                            {isEnrolled ? 'Enrolled' : isMutating ? 'Adding...' : 'Add Course'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  
                  {/* Pagination */}
                  <div className="flex items-center justify-between pt-6 border-t border-gray-100 dark:border-[#333333]">
                    <p className="text-sm font-medium text-gray-500">
                       Page <span className="text-gray-900 dark:text-white font-bold">{currentPage}</span> of {Math.ceil(courseResults.length / itemsPerPage)}
                    </p>
                    <div className="flex gap-2">
                       <button
                         onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                         disabled={currentPage === 1}
                         className="px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] text-sm font-bold disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-[#2C2C2C] transition-colors"
                       >
                         Previous
                       </button>
                       <button
                         onClick={() => setCurrentPage(p => Math.min(Math.ceil(courseResults.length / itemsPerPage), p + 1))}
                         disabled={currentPage === Math.ceil(courseResults.length / itemsPerPage)}
                         className="px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] text-sm font-bold disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-[#2C2C2C] transition-colors"
                       >
                         Next
                       </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Active Schedule & Add Event */}
        <div className="space-y-6">
          {/* Current Schedule Summary */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-xl">
                <CalendarDays size={20} className="text-purple-600 dark:text-purple-400" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Active Schedule</h2>
            </div>

            <div className="space-y-6">
               <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest px-1">Courses</h3>
                  {enrolledCourses.length === 0 ? (
                    <p className="text-sm text-gray-500 italic px-1">No courses enrolled yet.</p>
                  ) : (
                    enrolledCourses.map(course => (
                      <div key={courseKey(course.course_code, course.section_id)} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#2C2C2C] border border-gray-100 dark:border-[#333333]">
                         <div className="min-w-0">
                           <p className="text-sm font-bold truncate text-gray-900 dark:text-white">{course.course_code}-{course.section_id}</p>
                           <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{course.course_name}</p>
                         </div>
                         <button 
                           onClick={() => handleRemoveCourse(course.course_code, course.section_id)}
                           className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                         >
                           <Trash2 size={16} />
                         </button>
                      </div>
                    ))
                  )}
               </div>

               <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest px-1">Custom Events</h3>
                  {personalEvents.length === 0 ? (
                    <p className="text-sm text-gray-500 italic px-1">No custom events added.</p>
                  ) : (
                    personalEvents.map(event => (
                      <div key={event.event_id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#2C2C2C] border border-gray-100 dark:border-[#333333]">
                         <div className="min-w-0">
                           <p className="text-sm font-bold truncate text-gray-900 dark:text-white">{event.title}</p>
                           <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{formatEventLabel(event)}</p>
                         </div>
                         <button 
                           onClick={() => handleRemoveEvent(event.event_id, event.title)}
                           className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                         >
                           <Trash2 size={16} />
                         </button>
                      </div>
                    ))
                  )}
               </div>
            </div>
          </div>

          {/* Add Custom Event Form */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-orange-50 dark:bg-orange-900/20 rounded-xl">
                <Clock3 size={20} className="text-orange-600 dark:text-orange-400" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Add Custom Event</h2>
            </div>

            <div className="space-y-4">
              <div>
                 <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Event Title</label>
                 <TextInput
                  value={eventForm.title}
                  onChange={(e) => updateEventForm('title', e.target.value)}
                  placeholder="e.g. Study Session"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                 <div>
                    <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Kind</label>
                    <select
                      className={selectClassName}
                      value={eventForm.kind}
                      onChange={(e) => updateEventForm('kind', e.target.value)}
                    >
                      <option value="one-time">One-time</option>
                      <option value="weekly">Weekly</option>
                    </select>
                 </div>
                 {eventForm.kind === 'one-time' && (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Date</label>
                      <TextInput
                        type="date"
                        value={eventForm.date}
                        onChange={(e) => updateEventForm('date', e.target.value)}
                      />
                    </div>
                 )}
              </div>

              {eventForm.kind === 'weekly' && (
                <div>
                   <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Repeat On</label>
                   <div className="flex flex-wrap gap-2">
                    {DAY_ORDER.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWeeklyDay(day)}
                        className={`w-10 h-10 rounded-xl text-xs font-bold transition-all ${
                          eventForm.byDays.includes(day)
                            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                            : 'bg-gray-100 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 hover:bg-gray-200'
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Start Time</label>
                  <TextInput
                    type="time"
                    value={eventForm.startTime}
                    onChange={(e) => updateEventForm('startTime', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">End Time</label>
                  <TextInput
                    type="time"
                    value={eventForm.endTime}
                    onChange={(e) => updateEventForm('endTime', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Notes (Optional)</label>
                <textarea
                  value={eventForm.note}
                  onChange={(e) => updateEventForm('note', e.target.value)}
                  placeholder="Details about the event..."
                  className="min-h-24 w-full rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] px-4 py-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>

              <button 
                onClick={handleAddEvent}
                disabled={isEventSubmitting || !studentId}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
              >
                {isEventSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    Processing...
                  </span>
                ) : (
                  'Save Custom Event'
                )}
              </button>
            </div>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-100 dark:border-yellow-900/30 rounded-2xl p-4 flex items-start gap-3">
             <Info className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />
             <p className="text-xs text-yellow-800 dark:text-yellow-500 leading-relaxed font-medium">
               The system automatically checks for conflicts. You cannot add a course or event that overlaps with your current commitments.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
