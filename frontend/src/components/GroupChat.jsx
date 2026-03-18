import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { TextInput } from './ui';

const SENDER_COLORS_LIGHT = [
  '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#DB2777', '#CA8A04', '#2563EB', '#DC2626', '#0D9488', '#7C3AED',
  '#B45309', '#0E7490', '#BE185D', '#15803D', '#6D28D9', '#C2410C', '#1D4ED8', '#047857', '#7E22CE', '#B91C1C',
  '#0369A1', '#92400E', '#065F46', '#4338CA', '#9D174D',
];


function getSenderColorIndex(senderId) {
  let hash = 0;
  for (let i = 0; i < senderId.length; i += 1) {
    hash = senderId.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0;
  }
  return Math.abs(hash) % SENDER_COLORS_LIGHT.length;
}

export function GroupChat({
  groupName = 'CS353 Project Team',
  memberCount = 5,
  messages: initialMessages = [],
  currentUserId = 'user1',
  onSendMessage,
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSend() {
    if (!inputValue.trim()) {
      return;
    }

    const newMessage = {
      id: Date.now().toString(),
      senderId: currentUserId,
      senderName: 'You',
      text: inputValue,
      timestamp: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      isOwn: true,
    };

    setMessages((current) => [...current, newMessage]);
    setInputValue('');

    if (onSendMessage) {
      onSendMessage(inputValue);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#F8F9FA] dark:bg-[#121212]">
      <div className="flex items-center justify-between px-6 py-4 bg-white dark:bg-[#1E1E1E] border-b border-[#E5E7EB] dark:border-[#333333]">
        <div>
          <h1 className="text-lg text-[#212529] dark:text-white">{groupName}</h1>
          <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{memberCount} members</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.isOwn ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[70%] ${message.isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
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
              >
                <p className="break-words">{message.text}</p>
                <div
                  className={`text-xs mt-1 ${
                    message.isOwn
                      ? 'text-white/70'
                      : 'text-[#6C757D] dark:text-[#A0A0A0]'
                  } text-right`}
                >
                  {message.timestamp}
                </div>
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
      </div>
    </div>
  );
}

