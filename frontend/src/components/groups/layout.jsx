import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarClock, CalendarDays, LayoutDashboard, ListFilter, Menu, PlusCircle, UserCog, X, ChartSpline, CalendarPlus } from 'lucide-react';
import { AppCard, FormField, TextInput } from '../ui';
import { useGroupWorkspace } from './context';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/create-group', label: 'Create Group', icon: PlusCircle },
  { to: '/find-groups', label: 'Find Groups', icon: ListFilter },
  { to: '/member-management', label: 'Member Management', icon: UserCog },
  { to: '/group-events', label: 'Group Events', icon: CalendarPlus },
  { to: '/availability', label: 'Collective Availability', icon: CalendarClock },
  { to: '/schedule', label: 'Personal Schedule', icon: CalendarDays },
  { to: '/detailed-report', label: 'Detailed Report', icon: ChartSpline },
];

function SidebarNav({ onNavigate }) {
  const { pendingRequests } = useGroupWorkspace();
  const pendingCount = pendingRequests.length;

  return (
    <nav className="space-y-1.5">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `w-full h-12 flex items-center justify-between px-3 rounded-lg text-sm transition-colors ${
              isActive
                ? 'bg-[#0D6EFD] text-white dark:bg-[#3B82F6]'
                : 'hover:bg-[#F1F3F5] dark:hover:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0]'
            }`
          }
        >
          <div className="flex items-center gap-2.5">
            <Icon size={16} />
            <span>{label}</span>
          </div>
          {label === 'Member Management' && pendingCount > 0 && (
            <span className="relative flex h-5 w-5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex items-center justify-center rounded-full h-5 w-5 bg-emerald-500 text-[10px] font-bold text-white">
                {pendingCount}
              </span>
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function GroupSidebarLayout({ children }) {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { studentId, setStudentId, selectedGroupId, setSelectedGroupId, groups, message } = useGroupWorkspace();

  function handleLogout() {
    sessionStorage.removeItem('student_id');
    sessionStorage.removeItem('student_email');
    sessionStorage.removeItem('student_name');
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#121212] py-10 px-6">
      <div className="mx-auto max-w-[1600px] space-y-6 text-left">
        <AppCard className="max-w-none">
          <div className="flex flex-col lg:flex-row lg:items-end gap-4">
            <button
              type="button"
              className="lg:hidden inline-flex w-fit items-center gap-2 px-3 py-2 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={16} />
              Menu
            </button>

            <FormField label="Current User" htmlFor="student-id">
              <TextInput
                id="student-id"
                value={sessionStorage.getItem('student_name') || studentId}
                disabled
                className="bg-[#F1F3F5] text-[#6C757D] dark:bg-[#333333] dark:text-[#A0A0A0] cursor-not-allowed"
                readOnly
              />
            </FormField>

            <FormField label="Selected Group" htmlFor="global-selected-group">
              <select
                id="global-selected-group"
                className="w-full px-4 py-2.5 rounded-lg border border-[#CED4DA] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:focus:ring-[#3B82F6] transition-colors"
                value={selectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
              >
                <option value="">Select a group</option>
                {groups.map((group) => (
                  <option key={group.group_id} value={group.group_id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
              You are securely logged into your student session.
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

        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <AppCard className="hidden lg:block max-w-none p-4">
            <SidebarNav />
          </AppCard>

          {sidebarOpen ? (
            <div className="fixed inset-0 z-30 lg:hidden" role="dialog" aria-modal="true">
              <div className="absolute inset-0 bg-black/35" onClick={() => setSidebarOpen(false)} />
              <div className="absolute left-0 top-0 h-full w-72 p-4">
                <AppCard className="max-w-none h-full p-4">
                  <div className="flex justify-end mb-2">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-2 py-1 text-sm rounded border border-[#CED4DA] dark:border-[#333333]"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <X size={14} />
                      Close
                    </button>
                  </div>
                  <SidebarNav onNavigate={() => setSidebarOpen(false)} />
                </AppCard>
              </div>
            </div>
          ) : null}

          <div className="space-y-6">
            {children}

            <AppCard className="max-w-none">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-sm text-[#495057] dark:text-[#B0B0B0]">{message || ''}</p>
                <div className="flex gap-3 text-sm">
                  <Link to={selectedGroupId ? `/chat?group_id=${selectedGroupId}` : "/chat"} className="text-[#0D6EFD] dark:text-[#3B82F6] hover:underline">Chat</Link>
                </div>
              </div>
            </AppCard>
          </div>
        </div>
      </div>
    </div>
  );
}
