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

export const ScheduleIcon: React.FC<IconProps> = ({ color = '#4f46e5', size = 24 }) => (
  <CalendarDays size={size} color={color} strokeWidth={1.9} />
);

export const FeedIcon: React.FC<IconProps> = ({ color = '#0284c7', size = 24 }) => (
  <Megaphone size={size} color={color} strokeWidth={1.9} />
);

export const DigitalBadgeIcon: React.FC<IconProps> = ({ color = '#059669', size = 24 }) => (
  <QrCode size={size} color={color} strokeWidth={1.9} />
);

export const CertificateIcon: React.FC<IconProps> = ({ color = '#4f46e5', size = 24 }) => (
  <Award size={size} color={color} strokeWidth={1.9} />
);

export const VenueMapIcon: React.FC<IconProps> = ({ color = '#2563eb', size = 24 }) => (
  <MapPin size={size} color={color} strokeWidth={1.9} />
);

export const TransportIcon: React.FC<IconProps> = ({ color = '#d97706', size = 24 }) => (
  <Bus size={size} color={color} strokeWidth={1.9} />
);

export const SurveyIcon: React.FC<IconProps> = ({ color = '#7c3aed', size = 24 }) => (
  <ClipboardList size={size} color={color} strokeWidth={1.9} />
);

export const PeopleIcon: React.FC<IconProps> = ({ color = '#0891b2', size = 24 }) => (
  <Users size={size} color={color} strokeWidth={1.9} />
);

export const InfoDeskIcon: React.FC<IconProps> = ({ color = '#e11d48', size = 24 }) => (
  <LifeBuoy size={size} color={color} strokeWidth={1.9} />
);

export const ProfileIcon: React.FC<IconProps> = ({ color = '#475569', size = 24 }) => (
  <UserCog size={size} color={color} strokeWidth={1.9} />
);
