import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LoginScreen } from './components/LoginScreen';
import { RegistrationScreen } from './components/RegistrationScreen';
import { GroupChatScreen } from './components/GroupChatScreen';
import { ScheduleScreen } from './components/ScheduleScreen';
import { GroupWorkspaceRoot } from './components/groups/GroupWorkspaceRoot';
import { DashboardPage } from './components/groups/DashboardPage';
import { CreateGroupPage } from './components/groups/CreateGroupPage';
import { FindGroupsPage } from './components/groups/FindGroupsPage';
import { MemberManagementPage } from './components/groups/MemberManagementPage';
import { JoinRequestsPage } from './components/groups/JoinRequestsPage';
import { AvailabilityPage } from './components/groups/AvailabilityPage';
import { DetailedReportPage } from './components/groups/DetailedReportPage';
import { AccountSettingsPage } from './components/groups/AccountSettingsPage';
import { GroupEventsPage } from './components/groups/GroupEventsPage';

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
        Component: GroupWorkspaceRoot,
        children: [
          {
            path: 'schedule',
            Component: ScheduleScreen,
          },
          {
            path: 'groups',
            Component: DashboardPage,
          },
          {
            path: 'dashboard',
            Component: DashboardPage,
          },
          {
            path: 'create-group',
            Component: CreateGroupPage,
          },
          {
            path: 'find-groups',
            Component: FindGroupsPage,
          },
          {
            path: 'member-management',
            Component: MemberManagementPage,
          },
          {
            path: 'group-events',
            Component: GroupEventsPage,
          },
          {
            path: 'join-requests',
            Component: JoinRequestsPage,
          },
          {
            path: 'availability',
            Component: AvailabilityPage,
          },
          {
            path: 'detailed-report',
            Component: DetailedReportPage,
          },
          {
            path: 'settings',
            Component: AccountSettingsPage,
          },
        ],
      },
    ],
  },
]);
