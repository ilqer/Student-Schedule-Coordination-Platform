import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Send, ArrowLeft, Pencil, Trash2, Search, X, ChevronUp, ChevronDown } from 'lucide-react';
import { TextInput } from './ui';
import { GroupSidebar } from './GroupSidebar';

const SENDER_COLORS_LIGHT = [
  '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#DB2777', '#CA8A04', '#2563EB', '#DC2626', '#0D9488', '#7C3AED',
  '#B45309', '#0E7490', '#BE185D', '#15803D', '#6D28D9', '#C2410C', '#1D4ED8', '#047857', '#7E22CE', '#B91C1C',
  '#0369A1', '#92400E', '#065F46', '#4338CA', '#9D174D',
];


function getSenderColorIndex(senderId) {
  const strId = String(senderId || '');
  let hash = 0;
  for (let i = 0; i < strId.length; i += 1) {
    hash = strId.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0;
  }
  return Math.abs(hash) % SENDER_COLORS_LIGHT.length;
}

export function GroupChat({
  groupName = 'CS353 Project Team',
  memberCount = 5,
  messages = [],
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onSearch,
  onLoadMore,
  hasMore,
  searchMatchesCount = 0,
  activeSearchIndex = -1,
  onNavigateSearch,
  userGroups = [],
  onGroupClick,
  activeGroupId,
  notice,
  connectionStatus = 'connecting',
}) {
  const [inputValue, setInputValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  const messagesEndRef = useRef(null);
  const scrollContainerRef = useRef(null);

  function formatLocalTime(rawTimestamp, fallback) {
    if (!rawTimestamp) return fallback;
    try {
      const standardizedRaw = rawTimestamp.endsWith('Z') || rawTimestamp.includes('+') ? rawTimestamp : rawTimestamp + 'Z';
      const date = new Date(standardizedRaw);
      return isNaN(date.getTime()) ? fallback : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
      return fallback;
    }
  }

  function canEditOrDelete(rawTimestamp, serverUtcNow) {
    if (!rawTimestamp) return false;

    // Standardize rawTimestamp to be treated as UTC if it doesn't already have timezone info
    // This fixes Docker (UTC) -> Host (Local) timezone parsing drift
    let standardizedRaw = rawTimestamp.endsWith('Z') || rawTimestamp.includes('+')
       ? rawTimestamp
       : rawTimestamp + 'Z';

    // Instead of strictly failing on clock skew, calculate offset from message's fetched utcNow if provided
    let now = Date.now();
    if (serverUtcNow) {
      let standardizedUtc = serverUtcNow.endsWith('Z') || serverUtcNow.includes('+')
         ? serverUtcNow
         : serverUtcNow + 'Z';
      now = new Date(standardizedUtc).getTime();
    }

    // Attempt parse
    const msgTime = new Date(standardizedRaw).getTime();
    const diffMs = now - msgTime;

    // 10 minutes limit, allow -2 mins drift
    return diffMs < 10 * 60 * 1000 && diffMs > -2 * 60 * 1000;
  }

  useEffect(() => {
    if (!editingId && !searchQuery) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  function handleSend() {
    if (!inputValue.trim()) {
      return;
    }

    if (onSendMessage) {
      onSendMessage(inputValue);
    }

    setInputValue('');
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  }

  function handleScroll(e) {
    if (e.target.scrollTop === 0 && hasMore && onLoadMore) {
      onLoadMore(searchQuery);
    }
  }

  function startEditing(id, currentText) {
    setEditingId(id);
    setEditValue(currentText);
  }

  function commitEdit() {
    if (onEditMessage && editValue.trim()) {
      onEditMessage(editingId, editValue);
    }
    setEditingId(null);
    setEditValue('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditValue('');
  }

  function handleSearchKeyDown(e) {
    if (e.key === 'Enter' && searchQuery.trim()) {
      if (onSearch) {
        onSearch(searchQuery);
      }
    }
  }

  function clearSearch() {
    setSearchQuery('');
    if (onSearch) {
      onSearch('');
    }
  }

  return (
    <div className="flex h-screen bg-[#F8F9FA] dark:bg-[#121212] overflow-hidden">
      <GroupSidebar
        groups={userGroups}
        activeGroupId={activeGroupId}
        onGroupClick={onGroupClick}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 bg-white dark:bg-[#1E1E1E] border-b border-[#E5E7EB] dark:border-[#333333] gap-4">
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#333333] transition-colors text-gray-600 dark:text-gray-300">
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-lg font-semibold text-[#212529] dark:text-white">{groupName}</h1>
              <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{memberCount} members</p>
            </div>
          </div>
          <div className="relative max-w-sm w-full sm:mr-14 flex items-center">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 z-10" size={16} />
            <TextInput
              placeholder="Search chat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="pl-9 pr-24 py-2 w-full text-sm bg-[#F1F3F5] dark:bg-[#2C2C2C] m-0"
            />
            {searchMatchesCount > 0 && (
              <div className="absolute right-8 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-gray-500">
                <span>{activeSearchIndex + 1}/{searchMatchesCount}</span>
                <button
                  onClick={() => onNavigateSearch?.(1)}
                  className="p-1 hover:bg-gray-200 dark:hover:bg-[#444] rounded"
                  title="Previous match (Up)"
                >
                  <ChevronUp size={14} />
                </button>
                <button
                  onClick={() => onNavigateSearch?.(-1)}
                  className="p-1 hover:bg-gray-200 dark:hover:bg-[#444] rounded"
                  title="Next match (Down)"
                >
                  <ChevronDown size={14} />
                </button>
              </div>
            )}
            {searchQuery && (
              <button onClick={clearSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
        >
          {hasMore && (
            <div className="text-center py-2">
              <span className="text-xs text-gray-400">Scroll up to load older messages</span>
            </div>
          )}
          {messages.map((message) => (
            <div key={message.id} id={`msg-${message.id}`} className={`flex ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] ${message.isOwn ? 'items-end' : 'items-start'} flex flex-col group`}>
                {!message.isOwn && (
                  <span
                    className="text-sm mb-1 px-3"
                    style={{
                      color: SENDER_COLORS_LIGHT[getSenderColorIndex(message.senderId)],
                    }}
                  >
                    {message.senderName}
                  </span>
                )}

                <div
                  className={`rounded-2xl px-4 py-2 ${
                    message.isOwn
                      ? 'bg-[#0D6EFD] dark:bg-[#3B82F6] text-white'
                      : 'bg-[#F1F3F5] text-[#212529] dark:bg-[#2C2C2C] dark:text-[#E0E0E0]'
                  }`}
      {notice?.message ? (
        <div
          className={`mx-6 mt-4 rounded-2xl px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border border-[#86EFAC] bg-[#F0FDF4] text-[#166534] dark:border-[#166534]/40 dark:bg-[#052E16] dark:text-[#BBF7D0]'
              : 'border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3F1111] dark:text-[#FECACA]'
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
      >
        {hasMore && (
          <div className="text-center py-2">
            <span className="text-xs text-gray-400">Scroll up to load older messages</span>
          </div>
        )}
        {messages.map((message) => (
          <div key={message.id} id={`msg-${message.id}`} className={`flex ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[70%] ${message.isOwn ? 'items-end' : 'items-start'} flex flex-col group`}>
              {!message.isOwn && (
                <span
                  className="text-sm mb-1 px-3"
                  style={{
                    color: SENDER_COLORS_LIGHT[getSenderColorIndex(message.senderId)],
                  }}
                >
                  {editingId === message.id ? (
                    <div className="flex flex-col gap-2 min-w-[200px]">
                      <TextInput
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitEdit();
                          } else if (e.key === 'Escape') {
                            cancelEdit();
                          }
                        }}
                        className="text-black dark:text-white"
                        autoFocus
                      />
                      <div className="flex gap-2 justify-end">
                        <button onClick={cancelEdit} className="text-xs opacity-70 hover:opacity-100">Cancel</button>
                        <button onClick={commitEdit} className="text-xs font-semibold hover:opacity-80">Save</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap wrap-break-word" style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}>{message.text}</p>
                      <div className="flex items-center justify-between gap-4 mt-1">
                        {message.isOwn && canEditOrDelete(message.rawTimestamp, message.utcNow) && (
                          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => startEditing(message.id, message.text)} className="hover:text-blue-200" title="Edit">
                              <Pencil size={12} />
                            </button>
                            <button onClick={() => onDeleteMessage?.(message.id)} className="hover:text-red-300" title="Delete">
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                        <div
                          className={`text-xs ml-auto flex items-center gap-1 ${
                            message.isOwn
                              ? 'text-white/70'
                              : 'text-[#6C757D] dark:text-[#A0A0A0]'
                          } text-right`}
                        >
                          {message.isEdited && <span className="italic">(edited)</span>}
                          <span>{formatLocalTime(message.rawTimestamp, message.timestamp)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="px-6 py-4 bg-white dark:bg-[#1E1E1E] border-t border-[#E5E7EB] dark:border-[#333333]">
          <div className="flex items-center gap-3">
            <TextInput
              type="text"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="flex-1 py-3 bg-[#F8F9FA] border-[#E5E7EB] dark:bg-[#2C2C2C] dark:border-[#333333]"
            />
            <button
              onClick={handleSend}
              className="p-3 rounded-lg bg-[#0D6EFD] dark:bg-[#3B82F6] text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!inputValue.trim()}
              aria-label="Send message"
            >
              <Send size={20} />
            </button>
          </div>
      <div className="px-6 py-4 bg-white dark:bg-[#1E1E1E] border-t border-[#E5E7EB] dark:border-[#333333]">
        <div className="flex items-center gap-3">
          <TextInput
            type="text"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 py-3 bg-[#F8F9FA] border-[#E5E7EB] dark:bg-[#2C2C2C] dark:border-[#333333]"
            disabled={connectionStatus !== 'connected'}
          />
          <button
            onClick={handleSend}
            className="p-3 rounded-lg bg-[#0D6EFD] dark:bg-[#3B82F6] text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!inputValue.trim() || connectionStatus !== 'connected'}
            aria-label="Send message"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
