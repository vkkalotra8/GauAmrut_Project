import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { notificationsApi } from '../../services/api';
import { markAllNotificationsRead, markNotificationRead } from '../../redux/slices/uiSlice';

export function NotificationBell() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const notifications = useSelector((state) => state.ui.notifications);

  const unreadCount = useMemo(() => {
    return notifications.filter((notification) => !notification.is_read).length;
  }, [notifications]);

  const handleMarkRead = async (notificationId) => {
    dispatch(markNotificationRead(notificationId));
    try {
      await notificationsApi.markRead(notificationId);
    } catch (error) {
      // Ignore API errors for optimistic UI
    }
  };

  const handleMarkAllRead = async () => {
    dispatch(markAllNotificationsRead());
    try {
      await notificationsApi.markAllRead();
    } catch (error) {
      // Ignore API errors for optimistic UI
    }
  };

  return (
    <div className="relative">
      <button
        className="p-2 hover:bg-gray-100 rounded-lg transition relative"
        aria-label={t('header.notifications')}
        onClick={() => setOpen(!open)}
      >
        <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-4 px-1 rounded-full bg-red-500 text-[10px] text-white flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <p className="text-sm font-semibold text-gray-900">{t('header.notifications')}</p>
            <button
              onClick={handleMarkAllRead}
              className="text-xs text-blue-600 hover:text-blue-700"
            >
              {t('header.markAllRead')}
            </button>
          </div>

          <div className="max-h-80 overflow-auto">
            {notifications.length === 0 && (
              <div className="px-4 py-6 text-sm text-gray-500 text-center">
                {t('header.noNotifications')}
              </div>
            )}

            {notifications.map((notification) => (
              <button
                key={notification.id}
                onClick={() => handleMarkRead(notification.id)}
                className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-gray-50 ${
                  notification.is_read ? 'bg-white' : 'bg-blue-50'
                }`}
              >
                <p className="text-sm font-medium text-gray-900">{notification.title}</p>
                <p className="text-xs text-gray-600 mt-1">{notification.message}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
