'use client';

import { NavLink } from '@/lib/router';
import { useUser } from '../../contexts/UserContext.jsx';
import { useTranslation } from 'react-i18next';
import {
  FaArrowRightFromBracket,
  FaHouseChimney,
  FaHouseChimneyUser,
  FaPlus,
  FaUserGroup,
  FaEnvelope,
  FaChartBar,
  FaInfo,
  FaBarsStaggered,
  FaNewspaper,
  FaCertificate,
  FaClipboardCheck,
  FaBell,
} from 'react-icons/fa6';
import { RiCommunityFill } from 'react-icons/ri';
import { useState } from 'react';
import NotificationCenter from '../notification/NotificationCenter';

const Navigation = () => {
  const { logout, user } = useUser();
  // New organisations, applications and newsletters are for super admins
  // only.
  const isSuperAdmin = user?.role === 'superAdmin';
  const { t } = useTranslation();
  const [isChecked, setIsChecked] = useState(false);
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);

  const drawerHandler = () => {
    setIsChecked(!isChecked);
  };

  return (
    <nav className="drawer max-w-screen-xl">
      <input
        id="dashboard-drawer"
        checked={isChecked}
        onChange={drawerHandler}
        type="checkbox"
        className="drawer-toggle"
      />
      <div className="drawer-content flex justify-end items-center m-4 gap-2">
        {/* Notification Bell */}
        <button
          onClick={() => setNotificationCenterOpen(true)}
          className="btn btn-ghost btn-circle relative"
          title="Notifications"
        >
          <FaBell className="text-xl" />
          {/* Notification Badge - would be dynamic based on unread count */}
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
            2
          </span>
        </button>

        <label
          htmlFor="dashboard-drawer"
          className="btn btn-ghost drawer-button lg:hidden"
        >
          <FaBarsStaggered className="text-2xl" />{' '}
        </label>
      </div>
      <div className="drawer-side">
        <label
          htmlFor="dashboard-drawer"
          aria-label="close sidebar"
          className="drawer-overlay"
        ></label>
        <ul className="menu gap-4 w-64 bg-base-100 text-base-content min-h-full sm:w-80 p-4 relative">
          <div className="absolute h-[98%] w-[92%] right-2 top-2 border-r-2 border-t-2 border-gray-300"></div>
          <li className="self-center">
            <NavLink to="/" onClick={drawerHandler}>
              <img
                src="/logo/grow.png"
                alt="grow"
                className="h-10 sm:h-16 w-auto mb-5"
              />
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/dashboard/home"
              onClick={drawerHandler}
              className={({ isActive }) => (isActive ? 'text-primary' : '')}
            >
              <span className="text-2xl">
                <FaHouseChimneyUser />
              </span>{' '}
              {t('admin.dashboard')}{' '}
            </NavLink>
          </li>
          <li>
            <details>
              <summary>
                <span className="text-2xl">
                  <RiCommunityFill />
                </span>{' '}
                {t('admin.navigation.organizations')}
              </summary>
              <ul className="flex flex-col gap-4 mt-4">
                <li>
                  <NavLink
                    to="/dashboard/organizations"
                    onClick={drawerHandler}
                    className={({ isActive }) =>
                      isActive ? 'text-primary' : ''
                    }
                  >
                    <span className="text-2xl">
                      <FaChartBar />
                    </span>{' '}
                    {t('admin.navigation.overview')}{' '}
                  </NavLink>
                </li>
                {isSuperAdmin && (
                  <li>
                    <NavLink
                      to="/dashboard/organization-applications"
                      onClick={drawerHandler}
                      className={({ isActive }) =>
                        isActive ? 'text-primary' : ''
                      }
                    >
                      <span className="text-2xl">
                        <FaClipboardCheck />
                      </span>{' '}
                      {t('admin.navigation.applications')}{' '}
                    </NavLink>
                  </li>
                )}
                {isSuperAdmin && (
                  <li>
                    <NavLink
                      to="/dashboard/new-organization"
                      onClick={drawerHandler}
                      className={({ isActive }) =>
                        isActive ? 'text-primary' : ''
                      }
                    >
                      <span className="text-2xl">
                        <FaPlus />
                      </span>{' '}
                      {t('admin.navigation.newOrganization')}{' '}
                    </NavLink>
                  </li>
                )}
              </ul>
            </details>
          </li>
          <li>
            <details>
              <summary>
                <span className="text-2xl">
                  <FaCertificate />
                </span>{' '}
                {t('admin.navigation.certificates')}
              </summary>
              <ul className="flex flex-col gap-4 mt-4">
                <li>
                  <NavLink
                    to="/dashboard/certificates"
                    onClick={drawerHandler}
                    className={({ isActive }) =>
                      isActive ? 'text-primary' : ''
                    }
                  >
                    <span className="text-2xl">
                      <FaChartBar />
                    </span>{' '}
                    {t('admin.navigation.overview')}{' '}
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/dashboard/new-certificate"
                    onClick={drawerHandler}
                    className={({ isActive }) =>
                      isActive ? 'text-primary' : ''
                    }
                  >
                    <span className="text-2xl">
                      <FaPlus />
                    </span>{' '}
                    {t('admin.navigation.createCertificate')}{' '}
                  </NavLink>
                </li>
              </ul>
            </details>
          </li>
          {/* Newsletters are written and sent by grow only. */}
          {isSuperAdmin && (
            <li>
              <details>
                <summary>
                  <span className="text-2xl">
                    <FaNewspaper />
                  </span>{' '}
                  {t('admin.navigation.newsletter')}
                </summary>
                <ul className="flex flex-col gap-4 mt-4">
                  <li>
                    <NavLink
                      to="/dashboard/newsletter"
                      onClick={drawerHandler}
                      className={({ isActive }) =>
                        isActive ? 'text-primary' : ''
                      }
                    >
                      <span className="text-2xl">
                        <FaChartBar />
                      </span>{' '}
                      {t('admin.navigation.overview')}{' '}
                    </NavLink>
                  </li>
                  <li>
                    <NavLink
                      to="/dashboard/new-newsletter"
                      onClick={drawerHandler}
                      className={({ isActive }) =>
                        isActive ? 'text-primary' : ''
                      }
                    >
                      <span className="text-2xl">
                        <FaPlus />
                      </span>{' '}
                      {t('admin.navigation.newNewsletter')}{' '}
                    </NavLink>
                  </li>
                  <li>
                    <NavLink
                      to="/dashboard/subscribers"
                      onClick={drawerHandler}
                      className={({ isActive }) =>
                        isActive ? 'text-primary' : ''
                      }
                    >
                      <span className="text-2xl">
                        <FaEnvelope />
                      </span>{' '}
                      {t('admin.navigation.subscribers')}
                    </NavLink>
                  </li>
                </ul>
              </details>
            </li>
          )}
          <li>
            <NavLink
              to="/dashboard/users"
              onClick={drawerHandler}
              className={({ isActive }) => (isActive ? 'text-primary' : '')}
            >
              <span className="text-2xl">
                <FaUserGroup />
              </span>{' '}
              {t('admin.navigation.users')}{' '}
            </NavLink>
          </li>
          <div className="divider"></div>
          <li>
            <NavLink
              to="/dashboard/help"
              onClick={drawerHandler}
              className={({ isActive }) => (isActive ? 'text-primary' : '')}
            >
              <span className="text-2xl">
                <FaInfo />
              </span>{' '}
              {t('admin.navigation.help')}{' '}
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/"
              onClick={drawerHandler}
              className={({ isActive }) => (isActive ? 'text-primary' : '')}
            >
              <span className="text-2xl">
                <FaHouseChimney />
              </span>{' '}
              {t('admin.navigation.homepage')}{' '}
            </NavLink>
          </li>
          <li>
            <button onClick={logout}>
              <span className="text-2xl">
                <FaArrowRightFromBracket />
              </span>{' '}
              {t('admin.navigation.logout')}
            </button>
          </li>
        </ul>
      </div>

      {/* Notification Center Modal */}
      <NotificationCenter
        isOpen={notificationCenterOpen}
        onClose={() => setNotificationCenterOpen(false)}
      />
    </nav>
  );
};

export default Navigation;
