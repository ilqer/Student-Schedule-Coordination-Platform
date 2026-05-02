import { Link } from 'react-router-dom';
import { CalendarDays, Users, UserPlus, Clock, Info } from 'lucide-react';
import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function DashboardPage() {
  const { groups, selectedGroup, pendingRequests, members, availabilityRows, adminCount, isSelectedGroupAdmin, handleDemoteSelf, handleLeave } = useGroupWorkspace();

  const memberCount = selectedGroup ? members.length : 0;

  const stats = [
    {
      icon: Users,
      label: "Visible Groups",
      value: groups.length.toString(),
      color: "text-green-600 dark:text-green-400",
      bgColor: "bg-green-50 dark:bg-green-900/20",
    },
    {
      icon: UserPlus,
      label: "Pending Requests",
      value: pendingRequests.length.toString(),
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-50 dark:bg-orange-900/20",
    },
    {
      icon: Users,
      label: "Group Members",
      value: `${memberCount}`,
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-900/20",
    },
    {
      icon: Clock,
      label: "Availability Rows",
      value: availabilityRows.length.toString(),
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-50 dark:bg-indigo-900/20",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400">Overview of your student group activity and schedules.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const content = (
            <div className="flex items-center gap-4">
              <div className={`${stat.bgColor} p-3 rounded-xl shrink-0`}>
                <Icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">{stat.label}</div>
                <div className="text-xl font-bold text-gray-900 dark:text-white mt-0.5 truncate">{stat.value}</div>
              </div>
            </div>
          );

          return stat.to ? (
            <Link 
              key={index}
              to={stat.to}
              className="bg-white dark:bg-[#1E1E1E] rounded-2xl border border-gray-200 dark:border-[#333333] p-5 hover:shadow-lg hover:border-blue-500/50 transition-all group"
            >
              {content}
            </Link>
          ) : (
            <div
              key={index}
              className="bg-white dark:bg-[#1E1E1E] rounded-2xl border border-gray-200 dark:border-[#333333] p-5 transition-shadow shadow-sm"
            >
              {content}
            </div>
          );
        })}
      </div>

      <AppCard className="max-w-none !p-0 overflow-hidden rounded-2xl">
        <div className="p-6 border-b border-gray-100 dark:border-[#333333] flex items-center justify-between bg-gray-50/50 dark:bg-[#252525]/50">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
              <Info className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Current Selection</h2>
          </div>
        </div>
        
        {selectedGroup ? (
          <div className="p-8">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-bold text-2xl text-gray-900 dark:text-white">{selectedGroup.name}</h3>
                    {isSelectedGroupAdmin ? (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-700/50 font-bold uppercase tracking-wider">
                        Administrator
                      </span>
                    ) : (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-700/50 font-bold uppercase tracking-wider">
                        Group Member
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                    <span className="bg-gray-100 dark:bg-[#2C2C2C] px-2 py-0.5 rounded text-sm font-medium">
                      {selectedGroup.category || 'Uncategorized'}
                    </span>
                    <span>•</span>
                    <span className="text-sm font-medium">{selectedGroup.member_count} total members</span>
                  </div>
                </div>
                
                <div className="prose dark:prose-invert max-w-none">
                  <p className="text-gray-600 dark:text-[#B0B0B0] leading-relaxed">
                    {selectedGroup.description || 'No description provided for this group.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-row md:flex-col gap-3 shrink-0">
                {isSelectedGroupAdmin && (
                  <button
                    type="button"
                    className="flex-1 md:w-40 px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-amber-500 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white transition-all shadow-sm"
                    onClick={() => {
                        if (window.confirm("Are you sure you want to demote yourself? You will lose administrative access to this group.")) {
                            handleDemoteSelf();
                        }
                    }}
                  >
                    Demote Self
                  </button>
                )}
                <button
                  type="button"
                  className="flex-1 md:w-40 px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm"
                  onClick={() => {
                      if (window.confirm("Are you sure you want to leave this group entirely?")) {
                          handleLeave(selectedGroup.group_id);
                      }
                  }}
                >
                  Leave Group
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="bg-gray-100 dark:bg-[#2C2C2C] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No Group Selected</h3>
            <p className="text-gray-500 dark:text-gray-400">
              Select a group from the top selector or find one in the <Link to="/find-groups" className="text-blue-600 hover:underline">Find Groups</Link> page.
            </p>
          </div>
        )}
      </AppCard>
    </div>
  );
}
