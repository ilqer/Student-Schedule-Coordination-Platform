import { GroupChat } from './GroupChat';

const mockMessages = [
  {
    id: '1',
    senderId: 'user2',
    senderName: 'Sarah Chen',
    text: 'Hey everyone! Has anyone started working on the database schema yet?',
    timestamp: '09:15',
    isOwn: false,
  },
  {
    id: '2',
    senderId: 'user3',
    senderName: 'Michael Johnson',
    text: 'I just finished the ERD. I can share it in our next meeting.',
    timestamp: '09:18',
    isOwn: false,
  },
  {
    id: '3',
    senderId: 'user1',
    senderName: 'You',
    text: "That sounds great! I've been working on the frontend mockups.",
    timestamp: '09:20',
    isOwn: true,
  },
  {
    id: '4',
    senderId: 'user4',
    senderName: 'Emma Davis',
    text: 'Perfect! We should sync up before the deadline on Friday.',
    timestamp: '09:22',
    isOwn: false,
  },
  {
    id: '5',
    senderId: 'user1',
    senderName: 'You',
    text: 'Agreed. How about tomorrow at 2 PM?',
    timestamp: '09:25',
    isOwn: true,
  },
  {
    id: '6',
    senderId: 'user5',
    senderName: 'David Lee',
    text: "Works for me! I'll prepare the presentation slides.",
    timestamp: '09:30',
    isOwn: false,
  },
  {
    id: '7',
    senderId: 'user2',
    senderName: 'Sarah Chen',
    text: '2 PM tomorrow is perfect. See you all then!',
    timestamp: '09:32',
    isOwn: false,
  },
];

export function GroupChatScreen() {
  function handleSendMessage(text) {
    // Placeholder for backend message insert integration.
    console.log('Message to send to backend:', text);
  }

  return (
    <GroupChat
      groupName="CS353 Project Team"
      memberCount={5}
      messages={mockMessages}
      currentUserId="user1"
      onSendMessage={handleSendMessage}
    />
  );
}

