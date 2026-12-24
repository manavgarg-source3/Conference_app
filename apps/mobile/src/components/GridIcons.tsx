import React from 'react';
import {
  Award,
  Bus,
  CalendarDays,
  ClipboardList,
  LifeBuoy,
  MapPin,
  Megaphone,
  QrCode,
  UserCog,
  Users,
} from 'lucide-react-native';

interface IconProps {
  color?: string;
  size?: number;
}

export const ScheduleIcon: React.FC<IconProps> = ({ color = '#142642', size = 22 }) => (
  <CalendarDays size={size} color={color} strokeWidth={1.85} />
);

export const FeedIcon: React.FC<IconProps> = ({ color = '#2c527a', size = 22 }) => (
  <Megaphone size={size} color={color} strokeWidth={1.85} />
);

export const DigitalBadgeIcon: React.FC<IconProps> = ({ color = '#247347', size = 22 }) => (
  <QrCode size={size} color={color} strokeWidth={1.85} />
);

export const CertificateIcon: React.FC<IconProps> = ({ color = '#946200', size = 22 }) => (
  <Award size={size} color={color} strokeWidth={1.85} />
);

export const VenueMapIcon: React.FC<IconProps> = ({ color = '#1f3a5c', size = 22 }) => (
  <MapPin size={size} color={color} strokeWidth={1.85} />
);

export const TransportIcon: React.FC<IconProps> = ({ color = '#946200', size = 22 }) => (
  <Bus size={size} color={color} strokeWidth={1.85} />
);

export const SurveyIcon: React.FC<IconProps> = ({ color = '#2c527a', size = 22 }) => (
  <ClipboardList size={size} color={color} strokeWidth={1.85} />
);

export const PeopleIcon: React.FC<IconProps> = ({ color = '#1f3a5c', size = 22 }) => (
  <Users size={size} color={color} strokeWidth={1.85} />
);

export const InfoDeskIcon: React.FC<IconProps> = ({ color = '#b42332', size = 22 }) => (
  <LifeBuoy size={size} color={color} strokeWidth={1.85} />
);

export const ProfileIcon: React.FC<IconProps> = ({ color = '#526176', size = 22 }) => (
  <UserCog size={size} color={color} strokeWidth={1.85} />
);
