import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LoginScreen } from './components/LoginScreen';
import { RegistrationScreen } from './components/RegistrationScreen';
import { GroupChatScreen } from './components/GroupChatScreen';
import { ScheduleScreen } from './components/ScheduleScreen';
import { GroupDynamicsScreen } from './components/GroupDynamicsScreen';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [
      {
        index: true,
        Component: LoginScreen,
      },
      {
        path: 'register',
        Component: RegistrationScreen,
      },
      {
        path: 'chat',
        Component: GroupChatScreen,
      },
      {
        path: 'schedule',
        Component: ScheduleScreen,
      },
      {
        path: 'groups',
        Component: GroupDynamicsScreen,
      },
    ],
  },
]);
