import { Outlet } from 'react-router-dom';
import { GroupWorkspaceProvider } from './context';
import { GroupSidebarLayout } from './layout';

export function GroupWorkspaceRoot() {
  return (
    <GroupWorkspaceProvider>
      <GroupSidebarLayout>
        <Outlet />
      </GroupSidebarLayout>
    </GroupWorkspaceProvider>
  );
}
