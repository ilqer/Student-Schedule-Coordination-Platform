import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function GroupSidebar({ groups, activeGroupId, onGroupClick }) {
  function formatLastTimestamp(ts) {
    if (!ts) return '';
    const standardizedTs = ts.endsWith('Z') || ts.includes('+') ? ts : ts + 'Z';
    const date = new Date(standardizedTs);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  return (
    <div className="w-80 border-r border-[#E5E7EB] dark:border-[#333333] flex flex-col bg-white dark:bg-[#1E1E1E] h-full">
      <div className="p-4 border-b border-[#E5E7EB] dark:border-[#333333] flex items-center gap-3">
        <Link to="/dashboard" className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#333333] transition-colors text-gray-600 dark:text-gray-300">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="text-xl font-bold dark:text-white">Chats</h2>
      </div>
      <div className="flex-1 overflow-y-auto sidebar-scrollbar">
        {groups.map((group) => (
          <button
            key={group.id}
            onClick={() => onGroupClick(group.id)}
            className={`w-full flex items-start gap-3 p-4 hover:bg-gray-100 dark:hover:bg-[#2C2C2C] transition-colors border-b border-[#E5E7EB]/50 dark:border-[#333333]/50 ${
              activeGroupId === group.id ? 'bg-blue-50 dark:bg-[#3B82F6]/10' : ''
            }`}
          >
            <div className="flex-1 min-w-0 text-left">
              <div className="flex justify-between items-baseline mb-0.5">
                <h3 className="font-semibold text-[#212529] dark:text-white truncate pr-2">
                  {group.name}
                </h3>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
                  {formatLastTimestamp(group.lastTimestamp)}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                {group.lastMessage ? (
                  <>
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      {group.lastSender}:{' '}
                    </span>
                    {group.lastMessage}
                  </>
                ) : (
                  <span className="italic text-gray-400">No messages yet</span>
                )}
              </p>
            </div>
          </button>
        ))}
        {groups.length === 0 && (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            <p>You haven't joined any groups yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
