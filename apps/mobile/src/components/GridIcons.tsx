import React from 'react';
import { View, StyleSheet } from 'react-native';

interface IconProps {
  color?: string;
  size?: number;
}

/**
 * Programme & Schedule / Agenda (Calendar with bookmark ribbon)
 */
export const ScheduleIcon: React.FC<IconProps> = ({ color = '#4f46e5', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.calBody, { width: size * 0.9, height: size * 0.88, borderColor: color }]}>
      <View style={[styles.calHeader, { backgroundColor: color }]}>
        <View style={styles.calRingRow}>
          <View style={styles.calRing} />
          <View style={styles.calRing} />
        </View>
      </View>
      <View style={styles.calGrid}>
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
      </View>
    </View>
  </View>
);

/**
 * Announcements / Feed (Megaphone / broadcast feed)
 */
export const FeedIcon: React.FC<IconProps> = ({ color = '#0284c7', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={styles.feedLayout}>
      <View style={[styles.feedMainCol, { borderColor: color, width: size * 0.42, height: size * 0.85 }]}>
        <View style={[styles.feedLine, { backgroundColor: color, width: '60%' }]} />
        <View style={[styles.feedLine, { backgroundColor: color, width: '80%' }]} />
        <View style={[styles.feedLine, { backgroundColor: color, width: '40%' }]} />
      </View>
      <View style={styles.feedSideCol}>
        <View style={[styles.feedCard, { borderColor: color, width: size * 0.44, height: size * 0.38 }]}>
          <View style={[styles.feedDot, { backgroundColor: color }]} />
        </View>
        <View style={[styles.feedCard, { borderColor: color, width: size * 0.44, height: size * 0.38 }]}>
          <View style={[styles.feedDot, { backgroundColor: color }]} />
        </View>
      </View>
    </View>
  </View>
);

/**
 * Digital Pass / QR Badge (ID badge card with QR matrix)
 */
export const DigitalBadgeIcon: React.FC<IconProps> = ({ color = '#059669', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.badgeFrame, { width: size * 0.88, height: size * 0.92, borderColor: color }]}>
      <View style={[styles.badgeHanger, { borderColor: color }]} />
      <View style={styles.badgeQrMatrix}>
        <View style={[styles.badgeQrCorner, { borderColor: color }]} />
        <View style={[styles.badgeQrCorner, { borderColor: color }]} />
      </View>
      <View style={[styles.badgeBar, { backgroundColor: color }]} />
    </View>
  </View>
);

/**
 * Venue Map (3D isometric map fold with pin)
 */
export const VenueMapIcon: React.FC<IconProps> = ({ color = '#2563eb', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.mapFoldWrapper, { width: size * 0.95, height: size * 0.82, borderColor: color }]}>
      <View style={[styles.mapFoldSide, { borderRightColor: color, borderRightWidth: 1.5 }]}>
        <View style={[styles.mapPinHead, { backgroundColor: color }]} />
      </View>
      <View style={styles.mapFoldCenter} />
      <View style={[styles.mapFoldSide, { borderLeftColor: color, borderLeftWidth: 1.5 }]} />
    </View>
  </View>
);

/**
 * Transport & Shuttles (Modern shuttle bus / transit)
 */
export const TransportIcon: React.FC<IconProps> = ({ color = '#d97706', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.transitBody, { width: size * 0.9, height: size * 0.82, borderColor: color }]}>
      <View style={[styles.transitWindshield, { borderColor: color }]}>
        <View style={[styles.transitDivider, { backgroundColor: color }]} />
      </View>
      <View style={styles.transitLights}>
        <View style={[styles.transitLight, { backgroundColor: color }]} />
        <View style={[styles.transitLight, { backgroundColor: color }]} />
      </View>
      <View style={styles.transitWheels}>
        <View style={[styles.transitWheel, { backgroundColor: color }]} />
        <View style={[styles.transitWheel, { backgroundColor: color }]} />
      </View>
    </View>
  </View>
);

/**
 * Feedback & Surveys (Clipboard with checkmark)
 */
export const SurveyIcon: React.FC<IconProps> = ({ color = '#7c3aed', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.surveyBoard, { width: size * 0.84, height: size * 0.92, borderColor: color }]}>
      <View style={[styles.surveyClip, { backgroundColor: color }]} />
      <View style={styles.surveyLines}>
        <View style={[styles.surveyCheckRow]}>
          <View style={[styles.surveyBullet, { backgroundColor: color }]} />
          <View style={[styles.surveyTextLine, { backgroundColor: color, width: '65%' }]} />
        </View>
        <View style={[styles.surveyCheckRow]}>
          <View style={[styles.surveyBullet, { backgroundColor: color }]} />
          <View style={[styles.surveyTextLine, { backgroundColor: color, width: '45%' }]} />
        </View>
      </View>
    </View>
  </View>
);

/**
 * Speakers & People (Dual speaker / keynote silhouettes)
 */
export const PeopleIcon: React.FC<IconProps> = ({ color = '#0891b2', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={styles.peopleLayout}>
      <View style={styles.leadPerson}>
        <View style={[styles.avatarHead, { borderColor: color, width: size * 0.36, height: size * 0.36 }]} />
        <View style={[styles.avatarBody, { borderColor: color, width: size * 0.55, height: size * 0.32 }]} />
      </View>
      <View style={styles.secondaryPerson}>
        <View style={[styles.avatarHeadSmall, { borderColor: color, width: size * 0.28, height: size * 0.28 }]} />
        <View style={[styles.avatarBodySmall, { borderColor: color, width: size * 0.42, height: size * 0.24 }]} />
      </View>
    </View>
  </View>
);

/**
 * Help & Support / Helpdesk (Concierge / Info headset)
 */
export const InfoDeskIcon: React.FC<IconProps> = ({ color = '#e11d48', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.helpCircle, { width: size * 0.9, height: size * 0.9, borderColor: color }]}>
      <View style={[styles.helpDot, { backgroundColor: color }]} />
      <View style={[styles.helpStem, { backgroundColor: color }]} />
    </View>
  </View>
);

/**
 * Profile & Settings (User badge with gear/shield)
 */
export const ProfileIcon: React.FC<IconProps> = ({ color = '#475569', size = 26 }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View style={[styles.profileRing, { width: size * 0.9, height: size * 0.9, borderColor: color }]}>
      <View style={[styles.profileHead, { backgroundColor: color }]} />
      <View style={[styles.profileTorso, { backgroundColor: color }]} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  calBody: {
    borderWidth: 1.8,
    borderRadius: 6,
    overflow: 'hidden',
  },
  calHeader: {
    height: 7,
    width: '100%',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  calRingRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  calRing: {
    width: 2.5,
    height: 2,
    backgroundColor: '#ffffff',
    borderRadius: 1,
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
  },
  calDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1,
  },
  feedLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  feedMainCol: {
    borderWidth: 1.8,
    borderRadius: 4,
    padding: 3,
    justifyContent: 'space-around',
  },
  feedLine: {
    height: 1.8,
    borderRadius: 1,
  },
  feedSideCol: {
    gap: 4,
  },
  feedCard: {
    borderWidth: 1.5,
    borderRadius: 3,
    padding: 2,
  },
  feedDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  badgeFrame: {
    borderWidth: 1.8,
    borderRadius: 5,
    alignItems: 'center',
    paddingTop: 3,
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  badgeHanger: {
    width: 6,
    height: 2.5,
    borderWidth: 1.2,
    borderRadius: 1.5,
  },
  badgeQrMatrix: {
    flexDirection: 'row',
    gap: 4,
    marginVertical: 2,
  },
  badgeQrCorner: {
    width: 6,
    height: 6,
    borderWidth: 1.5,
  },
  badgeBar: {
    width: '70%',
    height: 1.8,
    borderRadius: 1,
  },
  mapFoldWrapper: {
    borderWidth: 1.8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  mapFoldSide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapFoldCenter: {
    flex: 1.1,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  mapPinHead: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  transitBody: {
    borderWidth: 1.8,
    borderRadius: 5,
    padding: 2,
    justifyContent: 'space-between',
  },
  transitWindshield: {
    height: 8,
    width: '100%',
    borderWidth: 1.2,
    borderRadius: 2,
    alignItems: 'center',
  },
  transitDivider: {
    width: 1,
    height: '100%',
  },
  transitLights: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  transitLight: {
    width: 3,
    height: 2,
    borderRadius: 1,
  },
  transitWheels: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  transitWheel: {
    width: 4,
    height: 3,
    borderRadius: 1,
  },
  surveyBoard: {
    borderWidth: 1.8,
    borderRadius: 4,
    alignItems: 'center',
    paddingTop: 4,
  },
  surveyClip: {
    width: 8,
    height: 3,
    borderRadius: 1,
    position: 'absolute',
    top: -2,
  },
  surveyLines: {
    width: '100%',
    paddingHorizontal: 3,
    gap: 4,
    marginTop: 2,
  },
  surveyCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  surveyBullet: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  surveyTextLine: {
    height: 1.8,
    borderRadius: 1,
  },
  peopleLayout: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  leadPerson: {
    alignItems: 'center',
    zIndex: 2,
  },
  secondaryPerson: {
    alignItems: 'center',
    marginLeft: -6,
    opacity: 0.7,
  },
  avatarHead: {
    borderWidth: 1.6,
    borderRadius: 99,
    marginBottom: 1,
  },
  avatarBody: {
    borderWidth: 1.6,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  avatarHeadSmall: {
    borderWidth: 1.4,
    borderRadius: 99,
    marginBottom: 1,
  },
  avatarBodySmall: {
    borderWidth: 1.4,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  helpCircle: {
    borderWidth: 1.8,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  helpDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  helpStem: {
    width: 2.2,
    height: 8,
    borderRadius: 1,
  },
  profileRing: {
    borderWidth: 1.8,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginBottom: 2,
  },
  profileTorso: {
    width: 14,
    height: 6,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
});
