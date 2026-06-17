import React, { useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../contexts/AuthContext';

const MainLayout: React.FC = () => {
  const { user } = useAuth();
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  const profile = useMemo(() => {
    const raw = (user?.username ?? '').trim();
    // Backend stores email as username field
    const isEmail = raw.includes('@');
    const email = isEmail ? raw : raw.length > 0 ? `${raw}@unilibre.edu.co` : 'admin@unilibre.edu.co';
    const displayName = isEmail ? raw.split('@')[0] : raw || 'Admin';
    return { username: displayName, email };
  }, [user]);

  return (
    <Sidebar
      isDrawerOpen={isDrawerOpen}
      onDrawerToggle={setIsDrawerOpen}
      profile={profile}
    >
      <div className="min-h-full bg-[#F9FAFB] text-secundario">
        <Outlet />
      </div>
    </Sidebar>
  );
};

export default MainLayout;
