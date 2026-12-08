import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NotificationsScreen } from '../../src/screens/notifications/NotificationsScreen';
import * as NotificationsHookModule from '../../src/features/notifications/hooks/useNotifications';
import { NotificationNavigationService } from '../../src/features/notifications/notification-navigation.service';
import type { NotificationRecord } from '../../src/types/notification';

const mockNotifications: NotificationRecord[] = [
  {
    id: 'notif-1',
    conferenceEditionId: 'conf-1',
    type: 'ANNOUNCEMENT',
    title: 'Keynote Relocation',
    body: 'The opening keynote will start in Hall B instead of Main Auditorium.',
    priority: 'URGENT',
    data: { announcementId: 'ann-1' },
    isRead: false,
    readAt: null,
    createdAt: '2026-11-23T10:00:00Z',
    conference: { id: 'conf-1', name: 'Global Tech Con 2026' },
  },
  {
    id: 'notif-2',
    conferenceEditionId: 'conf-1',
    type: 'SUPPORT_TICKET',
    title: 'Support Ticket Resolved',
    body: 'Your ticket regarding WiFi access has been resolved by staff.',
    priority: 'NORMAL',
    data: { ticketId: 'tkt-1', ticketNumber: 'TKT-1001' },
    isRead: true,
    readAt: '2026-11-23T09:30:00Z',
    createdAt: '2026-11-23T09:00:00Z',
    conference: { id: 'conf-1', name: 'Global Tech Con 2026' },
  },
];

describe('NotificationsScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as any;

  const mockRoute = {
    key: 'notif-screen',
    name: 'Notifications',
    params: { conferenceEditionId: 'conf-1' },
  } as any;

  const mockMarkAsRead = jest.fn();
  const mockMarkAllAsRead = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    jest.spyOn(NotificationsHookModule, 'useMarkNotificationAsRead').mockReturnValue({
      mutate: mockMarkAsRead,
    } as any);

    jest.spyOn(NotificationsHookModule, 'useMarkAllNotificationsAsRead').mockReturnValue({
      mutate: mockMarkAllAsRead,
    } as any);
  });

  it('renders notifications list with titles, body and badges', () => {
    jest.spyOn(NotificationsHookModule, 'useNotificationsList').mockReturnValue({
      data: {
        notifications: mockNotifications,
        total: 2,
        unreadCount: 1,
      },
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as any);

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <NotificationsScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Keynote Relocation' })).toBeTruthy();
    expect(root.findByProps({ children: 'Support Ticket Resolved' })).toBeTruthy();
    expect(root.findByProps({ children: '⚠️ URGENT' })).toBeTruthy();
  });

  it('marks unread notification as read and triggers navigation on tap', () => {
    jest.spyOn(NotificationsHookModule, 'useNotificationsList').mockReturnValue({
      data: {
        notifications: mockNotifications,
        total: 2,
        unreadCount: 1,
      },
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as any);

    const navSpy = jest.spyOn(NotificationNavigationService, 'handleNotificationNavigation').mockImplementation(jest.fn());

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <NotificationsScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const firstCard = root.findAllByProps({
      accessibilityLabel: 'Keynote Relocation, unread',
    })[0];
    expect(firstCard).toBeTruthy();

    ReactTestRenderer.act(() => {
      firstCard.props.onPress();
    });

    expect(mockMarkAsRead).toHaveBeenCalledWith('notif-1');
    expect(navSpy).toHaveBeenCalledWith(mockNotifications[0]);
  });

  it('renders empty state when no notifications exist', () => {
    jest.spyOn(NotificationsHookModule, 'useNotificationsList').mockReturnValue({
      data: {
        notifications: [],
        total: 0,
        unreadCount: 0,
      },
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as any);

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <NotificationsScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'No notifications yet' })).toBeTruthy();
  });
});
