import { useState, useEffect } from 'react';
import { GroupChat } from './GroupChat';
import { CenteredPage, AppCard } from './ui';

export function GroupChatScreen() {
  const [groupId, setGroupId] = useState(() => new URLSearchParams(window.location.search).get('group_id') || null);
  const [groupName, setGroupName] = useState('');
  const [memberCount, setMemberCount] = useState(0);
  const [messages, setMessages] = useState([]);
  const [userGroups, setUserGroups] = useState([]);
  const [error, setError] = useState(null);
  const [wsClient, setWsClient] = useState(null);

  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const LIMIT = 50;

  const [searchMatches, setSearchMatches] = useState([]);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [chatNotice, setChatNotice] = useState({ type: '', message: '' });
  const [connectionStatus, setConnectionStatus] = useState('connecting');

  const studentId = sessionStorage.getItem('student_id');

  async function parseJson(response) {
    try {
      return await response.json();
    } catch {
      return {};
    }
  }

  async function fetchMessages(gid, currentOffset = null, currentSearch = '', append = false) {
    try {
      const url = new URL(`/api/chat/${gid}/messages`, window.location.origin);
      url.searchParams.set('student_id', studentId);
      url.searchParams.set('limit', LIMIT);
      if (currentSearch) {
        url.searchParams.set('search', currentSearch);
      }
      if (currentOffset !== null) {
        url.searchParams.set('offset', currentOffset);
      }

      const msgRes = await fetch(url.toString());
      const body = await parseJson(msgRes);

      if (!msgRes.ok) {
        throw new Error(body.error || 'Failed to load chat messages.');
      }

      const { messages: newMsgs, matches, new_offset } = body;

      let finalOffset = currentOffset !== null ? currentOffset : (new_offset || 0);

      if (newMsgs.length < LIMIT) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      if (append) {
        setMessages((prev) => [...newMsgs, ...prev]);
      } else {
        setMessages(newMsgs);
      }
      setOffset(finalOffset + LIMIT);
      setChatNotice({ type: '', message: '' });

      // Handle new search
      if (currentOffset === null && matches) {
        setSearchMatches(matches);
        setActiveMatchIndex(0);

        if (matches.length > 0) {
          const jump_to = matches[0].message_id;
          setTimeout(() => {
            const el = document.getElementById(`msg-${jump_to}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('bg-yellow-100', 'dark:bg-yellow-900', 'transition-colors', 'duration-500');
              setTimeout(() => el.classList.remove('bg-yellow-100', 'dark:bg-yellow-900'), 2000);
            }
          }, 100);
        }
      }
    } catch (err) {
      setChatNotice({ type: 'error', message: err.message || 'An error occurred while loading chat messages.' });
    }
  }

  async function fetchUserGroups() {
    const res = await fetch(`/api/chat/user-groups?student_id=${studentId}`);
    const body = await parseJson(res);
    if (!res.ok) {
      throw new Error(body.error || 'Failed to fetch your groups.');
    }
    setUserGroups(body.groups || []);
    return body.groups || [];
  }

  useEffect(() => {
    async function loadData() {
      if (!studentId) {
        setError('Please log in first.');
        return;
      }

      try {
        const groups = await fetchUserGroups();

        let joinedGroup = null;
        if (groupId) {
          joinedGroup = groups.find((g) => g.id === groupId);
        } else if (groups.length > 0) {
          joinedGroup = groups[0];
        }

        if (!joinedGroup) {
          setError('You are not a member of any group. Join or create a group to use the chat.');
          return;
        }

        setGroupId(joinedGroup.id);
        setGroupName(joinedGroup.name);
        setMemberCount(joinedGroup.memberCount);
      } catch (err) {
        setError(err.message || 'An error occurred while loading chat history.');
      }
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  useEffect(() => {
    if (groupId && studentId) {
      setMessages([]);
      setOffset(0);
      setHasMore(true);
      fetchMessages(groupId, 0, '', false);
      
      // Update URL without reloading
      const url = new URL(window.location);
      url.searchParams.set('group_id', groupId);
      window.history.pushState({}, '', url);

      // Find group details for header
      const g = userGroups.find(ug => ug.id === groupId);
      if (g) {
        setGroupName(g.name);
        setMemberCount(g.memberCount);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  useEffect(() => {
    if (!groupId || !studentId) return;

    const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${wsProtocol}://${window.location.hostname}:8000/ws/chat/${groupId}/?student_id=${studentId}`;
    const ws = new WebSocket(wsUrl);
    
    let isCurrent = true;

    setConnectionStatus('connecting');
    setChatNotice({ type: '', message: '' });

    ws.onopen = () => {
      if (!isCurrent) return;
      setConnectionStatus('connected');
      setChatNotice({ type: 'success', message: 'Chat connected.' });
    };

    ws.onmessage = (event) => {
      if (!isCurrent) return;
      const data = JSON.parse(event.data);
      if (data.action === 'new_message') {
        setChatNotice({ type: '', message: '' });
        setMessages((prev) => [
          ...prev,
          {
            id: data.message_id,
            senderId: data.student_id,
            senderName: data.sender_name,
            text: data.message,
            timestamp: data.timestamp,
            rawTimestamp: data.rawTimestamp,
            utcNow: data.utcNow,
            isOwn: data.student_id === studentId,
          },
        ]);

        // Update sidebar
        setUserGroups((prev) => {
          const updated = prev.map((g) => {
            if (g.id === groupId) {
              return {
                ...g,
                lastMessage: data.message,
                lastSender: data.sender_name,
                lastTimestamp: data.rawTimestamp,
              };
            }
            return g;
          });
          // Sort by timestamp
          return [...updated].sort((a, b) => {
            if (!a.lastTimestamp) return 1;
            if (!b.lastTimestamp) return -1;
            return new Date(b.lastTimestamp) - new Date(a.lastTimestamp);
          });
        });
      } else if (data.action === 'message_edited') {
        if (data.group_id === groupId || !data.group_id) {
          setMessages((prev) => prev.map(msg =>
            msg.id === data.message_id ? { ...msg, text: data.content, isEdited: true } : msg
          ));
        }

        // Update sidebar if it's the last message
        setUserGroups((prev) => prev.map((g) => {
          if (g.id === (data.group_id || groupId)) {
             return { ...g, lastMessage: data.content };
          }
          return g;
        }));
      } else if (data.action === 'message_deleted') {
        if (data.group_id === groupId || !data.group_id) {
          setMessages((prev) => prev.filter(msg => msg.id !== data.message_id));
        }
        
        // When a message is deleted, we need to know what the NEW "last message" is.
        // The most reliable way is to just refresh the sidebar group list from the server.
        fetchUserGroups();
      }
    };

    ws.onerror = () => {
      if (!isCurrent) return;
      setConnectionStatus('disconnected');
      setChatNotice({ type: 'error', message: 'Chat connection failed. Message actions are temporarily unavailable.' });
    };

    ws.onclose = () => {
      if (!isCurrent) return;
      setConnectionStatus('disconnected');
      setWsClient(null);
      setChatNotice((current) =>
        current.type === 'error'
          ? current
          : { type: 'error', message: 'Chat disconnected. Refresh or reopen the chat to continue messaging.' }
      );
    };

    setWsClient(ws);

    return () => {
      isCurrent = false;
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, studentId]);

  function handleSendMessage(text) {
    if (!wsClient || wsClient.readyState !== WebSocket.OPEN) {
      setChatNotice({ type: 'error', message: 'Message could not be sent because the chat is disconnected.' });
      return;
    }

    wsClient.send(
      JSON.stringify({
        action: 'send_message',
        message: text,
      })
    );
  }

  function handleEditMessage(messageId, newText) {
    if (!wsClient || wsClient.readyState !== WebSocket.OPEN) {
      setChatNotice({ type: 'error', message: 'Message could not be edited because the chat is disconnected.' });
      return;
    }

    wsClient.send(
      JSON.stringify({
        action: 'edit_message',
        message_id: messageId,
        content: newText,
      })
    );
  }

  function handleDeleteMessage(messageId) {
    if (!wsClient || wsClient.readyState !== WebSocket.OPEN) {
      setChatNotice({ type: 'error', message: 'Message could not be deleted because the chat is disconnected.' });
      return;
    }

    wsClient.send(
      JSON.stringify({
        action: 'delete_message',
        message_id: messageId,
      })
    );
  }

  function handleSearch(query) {
    if (!query) {
      setSearchMatches([]);
      setActiveMatchIndex(0);
      setHasMore(true);
      fetchMessages(groupId, 0, '', false);
      return;
    }
    setHasMore(true);
    // Passing null for offset when performing a new search allows the server to calculate the centered offset.
    fetchMessages(groupId, null, query, false);
  }

  function handleNavigateSearch(direction) {
    if (searchMatches.length === 0) return;

    let nextIndex = activeMatchIndex + direction;
    if (nextIndex < 0) {
      nextIndex = searchMatches.length - 1;
    } else if (nextIndex >= searchMatches.length) {
      nextIndex = 0;
    }

    setActiveMatchIndex(nextIndex);
    const target = searchMatches[nextIndex];

    const targetOffset = Math.max(0, target.row_num - Math.floor(LIMIT / 2));

    fetchSearchTarget(targetOffset, target.message_id);
  }

  async function fetchSearchTarget(targetOffset, targetId) {
    try {
      const msgRes = await fetch(`/api/chat/${groupId}/messages?student_id=${studentId}&offset=${targetOffset}&limit=${LIMIT}`);
      const body = await parseJson(msgRes);
      if (!msgRes.ok) {
        throw new Error(body.error || 'Failed to load the selected search result.');
      }

      const { messages: newMsgs } = body;

      if (newMsgs.length < LIMIT) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      setMessages(newMsgs);
      setOffset(targetOffset + LIMIT);
      setChatNotice({ type: '', message: '' });

      setTimeout(() => {
        const el = document.getElementById(`msg-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('bg-yellow-100', 'dark:bg-yellow-900', 'transition-colors', 'duration-500');
          setTimeout(() => el.classList.remove('bg-yellow-100', 'dark:bg-yellow-900'), 2000);
        }
      }, 100);
    } catch (err) {
      setChatNotice({ type: 'error', message: err.message || 'Failed to navigate to the selected search result.' });
    }
  }

  function handleLoadMore(query) {
    if (hasMore) {
      fetchMessages(groupId, offset, query, true);
    }
  }

  if (error) {
    return (
      <CenteredPage>
        <AppCard>
          <p className="text-center text-red-500">{error}</p>
        </AppCard>
      </CenteredPage>
    );
  }

  if (!groupId && userGroups.length === 0) {
    return (
      <CenteredPage>
        <AppCard>
          <p className="text-center text-[#6C757D] dark:text-[#A0A0A0]">Loading your chat...</p>
        </AppCard>
      </CenteredPage>
    );
  }

  return (
    <GroupChat
      groupName={groupName}
      memberCount={memberCount}
      messages={messages}
      currentUserId={studentId}
      onSendMessage={handleSendMessage}
      onEditMessage={handleEditMessage}
      onDeleteMessage={handleDeleteMessage}
      onSearch={handleSearch}
      onLoadMore={handleLoadMore}
      hasMore={hasMore}
      searchMatchesCount={searchMatches.length}
      activeSearchIndex={searchMatches.length > 0 ? activeMatchIndex : -1}
      onNavigateSearch={handleNavigateSearch}
      userGroups={userGroups}
      onGroupClick={setGroupId}
      activeGroupId={groupId}
      notice={chatNotice}
      connectionStatus={connectionStatus}
    />
  );
}
