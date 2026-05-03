import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { 
  CalendarClock, 
  CalendarDays, 
  LayoutDashboard, 
  ListFilter, 
  Menu, 
  PlusCircle, 
  UserCog, 
  X, 
  ChartSpline, 
  Settings, 
  LogOut, 
  ChevronDown, 
  MessageSquare,
  CalendarPlus
} from 'lucide-react';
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
  { to: '/settings', label: 'Account Settings', icon: Settings },
];

function SidebarNav({ onNavigate }) {
  const { pendingRequests } = useGroupWorkspace();
  const pendingCount = pendingRequests.length;

  return (
    <nav className="flex-1 space-y-1 px-4 py-6 overflow-y-auto sidebar-scrollbar">
      <div className="mb-8 px-4">
        <h1 className="text-xl font-black text-blue-600 dark:text-blue-400 italic uppercase tracking-tighter">Bilkent Plan</h1>
      </div>
      <div className="space-y-1">
        {/* eslint-disable-next-line no-unused-vars */}
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center justify-between px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                  : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#2C2C2C] hover:text-gray-900 dark:hover:text-white'
              }`
            }
          >
            <div className="flex items-center gap-3">
              <Icon size={20} className="shrink-0" />
              <span>{label}</span>
            </div>
            {label === 'Member Management' && pendingCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-black text-white shadow-lg shadow-orange-500/20">
                {pendingCount}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function GroupSidebarLayout({ children }) {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { studentId, selectedGroupId, setSelectedGroupId, groups } = useGroupWorkspace();

  function handleLogout() {
    sessionStorage.removeItem('student_id');
    sessionStorage.removeItem('student_email');
    sessionStorage.removeItem('student_name');
    navigate('/');
  }

  const userInitials = (sessionStorage.getItem('student_name') || studentId || '??').substring(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#121212] flex overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white dark:bg-[#1E1E1E] border-r border-gray-200 dark:border-[#333333] flex-col h-screen sticky top-0 overflow-hidden">
        <div className="flex-1 flex flex-col min-h-0">
          <SidebarNav />
        </div>

        {/* User Info / Group Selector at Bottom */}
        <div className="p-4 border-t border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#161616] space-y-4 shadow-[0_-4px_12px_-4px_rgba(0,0,0,0.05)]">
          <div>
            <div className="flex items-center gap-2 px-1 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-md shadow-blue-600/20">
                {userInitials}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[13px] text-gray-900 dark:text-white truncate leading-tight">
                  {sessionStorage.getItem('student_name') || studentId}
                </div>
                <div className="text-[9px] text-gray-500 dark:text-gray-400 font-mono tracking-tighter uppercase">{studentId}</div>
              </div>
            </div>

            <div className="relative">
              <select
                className="w-full appearance-none bg-white dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#333333] rounded-lg px-3 py-1.5 pr-8 text-[12px] font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all cursor-pointer shadow-sm"
                value={selectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
              >
                <option value="">Group Selector...</option>
                {groups.filter((g) => g.is_member).map((group) => (
                  <option key={group.group_id} value={group.group_id}>
                    {group.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2">
            <Link
              to={selectedGroupId ? `/chat?group_id=${selectedGroupId}` : "/chat"}
              className={`flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all ${
                selectedGroupId 
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm' 
                  : 'bg-gray-200 dark:bg-[#333333] text-gray-400 dark:text-gray-500 cursor-not-allowed'
              }`}
            >
              <MessageSquare size={14} />
              Open Chat
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-[11px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all border border-transparent hover:border-red-100 dark:hover:border-red-900/30"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white dark:bg-[#1E1E1E] border-b border-gray-200 dark:border-[#333333] px-4 flex items-center justify-between z-20">
        <h1 className="text-lg font-bold text-blue-600 dark:text-blue-400 uppercase tracking-tighter italic">Bilkent Plan</h1>
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-2 rounded-lg bg-gray-50 dark:bg-[#2C2C2C]"
        >
          <Menu size={24} />
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-80 bg-white dark:bg-[#1E1E1E] flex flex-col shadow-2xl animate-in slide-in-from-left duration-300">
            <div className="flex justify-end p-4">
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2C2C2C]"
              >
                <X size={20} />
              </button>
            </div>
            <SidebarNav onNavigate={() => setSidebarOpen(false)} />
            
            <div className="p-6 border-t border-gray-200 dark:border-[#333333]">
               <button
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2 w-full py-4 rounded-xl text-sm font-black uppercase tracking-widest bg-red-50 dark:bg-red-900/10 text-red-500 transition-all shadow-sm"
                >
                  <LogOut size={18} />
                  Sign Out
                </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto h-full pt-16 lg:pt-0">
        <div className="max-w-7xl mx-auto px-8 py-10 lg:py-16">
          {children}
        </div>
      </main>
    </div>
  );
}
