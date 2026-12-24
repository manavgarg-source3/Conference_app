import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppText as Text } from '../../components/AppText';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  Platform,
  PermissionsAndroid,
  AppState,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Flashlight, Keyboard } from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import { useQueryClient } from '@tanstack/react-query';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import {
  adminAttendanceApi,
  type AttendanceGateType,
  type ScanResult,
} from '../../api/admin-attendance.api';
import { Header, Card, Button, StaffAccessGuard } from '../../components';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface AdminScannerScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminScanner'>;
  route: RouteProp<RootStackParamList, 'AdminScanner'>;
}

export const AdminScannerScreen: React.FC<AdminScannerScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId, sessionId } = route.params;
  const { selectedMembership } = useAuth();
  const requiredPermissions = sessionId
    ? (['attendance.scan', 'attendance.session.mark'] as const)
    : (['attendance.scan'] as const);

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={requiredPermissions}
      requireAll={Boolean(sessionId)}
      screenTitle={sessionId ? 'Session QR Scanner' : 'QR Attendance Scanner'}
      onGoBack={() => navigation.goBack()}
      onSwitchToParticipant={() => {
        if (selectedMembership) {
          navigation.navigate('ConferenceDashboard', {
            membershipId: selectedMembership.id,
            conferenceEditionId: selectedMembership.conferenceEditionId,
          });
        }
      }}
    >
      <AdminScannerContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminScannerContent: React.FC<AdminScannerScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, sessionId, sessionTitle } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, hasAllPermissions, refreshPermissions } = useStaffPermissions();
  const canManualCheckIn = hasPermission('attendance.event.checkin');

  const [isProcessing, setIsProcessing] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [gateType, setGateType] = useState<AttendanceGateType>('ALL');
  const [lastScannedResult, setLastScannedResult] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanErrorKind, setScanErrorKind] = useState<'network' | 'validation' | null>(null);
  const [lastFailedToken, setLastFailedToken] = useState<string | null>(null);
  const [cameraPermission, setCameraPermission] = useState<'checking' | 'granted' | 'denied' | 'blocked'>(
    Platform.OS === 'android' ? 'checking' : 'granted',
  );
  const webViewRef = useRef<any>(null);
  const processingRef = useRef(false);
  const activeContextRef = useRef({ conferenceEditionId, sessionId, gateType });
  const WebViewComponent = WebView as any;

  useEffect(() => {
    activeContextRef.current = { conferenceEditionId, sessionId, gateType };
    processingRef.current = false;
    setIsProcessing(false);
    setLastScannedResult(null);
    setScanError(null);
    setScanErrorKind(null);
    setLastFailedToken(null);
    setTorchOn(false);
  }, [conferenceEditionId, sessionId, gateType]);

  const requestCameraPermission = useCallback(async () => {
    if (Platform.OS !== 'android') {
      setCameraPermission('granted');
      return;
    }
    try {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
        title: 'Allow camera access',
        message: 'Conference staff need camera access to scan attendee check-in QR codes.',
        buttonPositive: 'Allow camera',
        buttonNegative: 'Not now',
      });
      setCameraPermission(
        result === PermissionsAndroid.RESULTS.GRANTED
          ? 'granted'
          : result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
            ? 'blocked'
            : 'denied',
      );
    } catch {
      setCameraPermission('denied');
    }
  }, []);

  useEffect(() => {
    void requestCameraPermission();
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Platform.OS === 'android') {
        PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA)
          .then((granted) => setCameraPermission((current) =>
            granted ? 'granted' : current === 'blocked' ? 'blocked' : 'denied',
          ))
          .catch(() => setCameraPermission('denied'));
      }
    });
    return () => appStateSubscription.remove();
  }, [requestCameraPermission]);

  // HTML5 WebRTC QR Scanner embedded in WebView
  const scannerHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body, html { width: 100%; height: 100%; background: #000; overflow: hidden; display: flex; align-items: center; justify-content: center; font-family: -apple-system, sans-serif; }
    video { width: 100%; height: 100%; object-fit: cover; }
    canvas { display: none; }
    #status { position: absolute; top: 12px; left: 0; width: 100%; text-align: center; color: rgba(255,255,255,0.7); font-size: 13px; z-index: 10; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.8); }
  </style>
</head>
<body>
  <div id="status">INITIALIZING CAMERA...</div>
  <video id="video" playsinline autoplay muted></video>
  <canvas id="canvas"></canvas>

  <script>
    const video = document.getElementById('video');
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const status = document.getElementById('status');
    let streamTrack = null;
    let scanningActive = true;
    let lastScanAt = 0;
    const scanIntervalMs = 120;

    async function startCamera() {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("Camera API unavailable: scanner page is not a secure context.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        video.srcObject = stream;
        streamTrack = stream.getVideoTracks()[0];
        video.setAttribute('playsinline', true);
        video.muted = true;
        await video.play();
        status.innerText = "ALIGN QR CODE IN FRAME";
        requestAnimationFrame(tick);
      } catch (err) {
        status.innerText = "CAMERA ACCESS DENIED OR UNAVAILABLE";
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'CAMERA_ERROR',
          name: err && err.name ? err.name : 'CameraError',
          error: err && err.message ? err.message : String(err)
        }));
      }
    }

    function tick(timestamp) {
      if (!scanningActive) {
        requestAnimationFrame(tick);
        return;
      }
      if (timestamp - lastScanAt < scanIntervalMs) {
        requestAnimationFrame(tick);
        return;
      }
      lastScanAt = timestamp;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        const sourceWidth = video.videoWidth;
        const sourceHeight = video.videoHeight;
        const scale = Math.min(1, 800 / Math.max(sourceWidth, sourceHeight));
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        if (typeof window.jsQR !== 'function') {
          scanningActive = false;
          status.innerText = "QR SCANNER COULD NOT LOAD";
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'SCANNER_ERROR',
            error: 'The QR decoder could not load. Check internet access and retry.'
          }));
          return;
        }
        const code = window.jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert"
        });
        if (code && code.data) {
          scanningActive = false;
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'QR_SCANNED', token: code.data }));
        }
      }
      requestAnimationFrame(tick);
    }

    window.resumeScanning = function() {
      scanningActive = true;
      if (!streamTrack || streamTrack.readyState !== 'live') {
        startCamera();
        return;
      }
      status.innerText = "ALIGN QR CODE IN FRAME";
    };

    window.toggleTorch = function(turnOn) {
      if (streamTrack && streamTrack.applyConstraints) {
        streamTrack.applyConstraints({ advanced: [{ torch: turnOn }] }).catch(() => {});
      }
    };

    startCamera();
  </script>
</body>
</html>
  `;

  const handleMessage = async (event: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'QR_SCANNED' && !processingRef.current && typeof msg.token === 'string') {
        await processScannedToken(msg.token);
      } else if (msg.type === 'CAMERA_ERROR') {
        const detail = typeof msg.error === 'string' && msg.error.trim() ? ` ${msg.error}` : '';
        setScanErrorKind('validation');
        setScanError(`Camera could not start (${msg.name || 'CameraError'}).${detail}`);
      } else if (msg.type === 'SCANNER_ERROR') {
        setScanErrorKind('validation');
        setScanError(msg.error || 'QR scanner could not start.');
      }
    } catch {
      // Ignore malformed bridge messages
    }
  };

  const processScannedToken = async (rawToken: string) => {
    const token = rawToken.trim();
    if (!token) {
      setScanErrorKind('validation');
      setScanError('Scanned QR code is empty.');
      return;
    }

    if (processingRef.current) {
      return;
    }

    const allowedToExecute = sessionId
      ? hasAllPermissions(['attendance.scan', 'attendance.session.mark'])
      : hasPermission('attendance.scan');
    if (!allowedToExecute) {
      setScanErrorKind('validation');
      setScanError('Your staff permissions do not allow recording this scan.');
      return;
    }

    const requestContext = { conferenceEditionId, sessionId, gateType };
    processingRef.current = true;
    setIsProcessing(true);
    setScanError(null);
    setScanErrorKind(null);
    setLastFailedToken(null);
    try {
      const result = sessionId
        ? await adminAttendanceApi.scanSessionToken(conferenceEditionId, sessionId, token)
        : gateType === 'ALL'
          ? await adminAttendanceApi.scanToken(conferenceEditionId, token)
          : await adminAttendanceApi.scanToken(conferenceEditionId, token, gateType);

      if (
        activeContextRef.current.conferenceEditionId !== requestContext.conferenceEditionId ||
        activeContextRef.current.sessionId !== requestContext.sessionId
      ) {
        return;
      }

      setLastScannedResult(result);
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'attendance', conferenceEditionId],
      });
    } catch (err: any) {
      if (
        activeContextRef.current.conferenceEditionId !== requestContext.conferenceEditionId ||
        activeContextRef.current.sessionId !== requestContext.sessionId
      ) {
        return;
      }

      if (err?.response?.status === 403) {
        void refreshPermissions();
      }

      const isNetworkIssue =
        !err?.response &&
        (err?.code === 'ERR_NETWORK' ||
          err?.message === 'Network Error' ||
          String(err?.message || '').toLowerCase().includes('network'));

      if (isNetworkIssue) {
        setScanErrorKind('network');
        setLastFailedToken(token);
        setScanError(
          'Network unavailable — check-in was not recorded. Reconnect to verify this QR pass with the server.',
        );
      } else {
        setScanErrorKind('validation');
        const errMsg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          'Attendance QR token is invalid, expired, or for another conference.';
        setScanError(errMsg);
      }
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const retryLastScan = () => {
    const tokenToRetry = lastFailedToken;
    if (!tokenToRetry) {
      resumeScanning();
      return;
    }
    void processScannedToken(tokenToRetry);
  };

  const resumeScanning = () => {
    setLastScannedResult(null);
    setScanError(null);
    setScanErrorKind(null);
    setLastFailedToken(null);
    webViewRef.current?.injectJavaScript('window.resumeScanning && window.resumeScanning(); true;');
  };

  const toggleTorch = () => {
    const nextTorch = !torchOn;
    setTorchOn(nextTorch);
    webViewRef.current?.injectJavaScript(
      `window.toggleTorch && window.toggleTorch(${nextTorch}); true;`
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <Header
        title={sessionTitle ? `Scan: ${sessionTitle}` : 'QR Attendance Scanner'}
        subtitle={sessionId ? 'Session QR check-in scanner' : 'Server-validated badge scanner'}
        onBack={() => navigation.goBack()}
        rightAction={
          !sessionId && canManualCheckIn
            ? {
                label: 'Manual',
                onPress: () =>
                  navigation.navigate('AdminManualCheckin', { conferenceEditionId }),
              }
            : undefined
        }
      />

      {/* Camera Viewport with Overlay Frame */}
      <View style={styles.cameraContainer}>
        {cameraPermission === 'granted' ? (
          <>
        <WebViewComponent
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: scannerHtml, baseUrl: 'https://localhost/' }}
          style={styles.webView}
          onMessage={handleMessage}
          onError={(event: { nativeEvent: { description?: string } }) => {
            setScanError(`Scanner WebView failed to load. ${event.nativeEvent.description || ''}`.trim());
          }}
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowsInlineMediaPlayback={true}
          mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        />

        {/* Viewfinder Target Frame */}
        <View style={styles.viewfinderOverlay} pointerEvents="none">
          <View style={styles.overlayTop} />
          <View style={styles.overlayCenterRow}>
            <View style={styles.overlaySide} />
            <View style={styles.targetBox}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
              {isProcessing && (
                <View style={styles.processingOverlay}>
                  <ActivityIndicator size="large" color="#ffffff" />
                  <Text style={styles.processingText}>Verifying with server...</Text>
                </View>
              )}
            </View>
            <View style={styles.overlaySide} />
          </View>
          <View style={styles.overlayBottom} />
        </View>

        {/* Gate Scope Selector for Venue Check-in */}
        {!sessionId && (
          <View style={styles.gateBar}>
            {(
              [
                { value: 'ALL', label: 'All Gates' },
                { value: 'CONFERENCE', label: 'Conference Gate' },
                { value: 'WORKSHOP', label: 'Workshop Gate' },
              ] as const
            ).map((opt) => {
              const active = gateType === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setGateType(opt.value)}
                  style={[styles.gateChip, active && styles.gateChipActive]}
                >
                  <Text style={[styles.gateChipText, active && styles.gateChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Controls Bar */}
        <View style={styles.controlsBar}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={toggleTorch}
            style={[styles.controlBtn, torchOn && styles.controlBtnActive]}
          >
            <Flashlight size={16} color="#ffffff" strokeWidth={2} />
            <Text style={styles.controlBtnText}>
              {torchOn ? 'Torch On' : 'Torch Off'}
            </Text>
          </TouchableOpacity>

          {!sessionId && canManualCheckIn && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('AdminManualCheckin', { conferenceEditionId })
              }
              style={styles.controlBtn}
            >
              <Keyboard size={16} color="#ffffff" strokeWidth={2} />
              <Text style={styles.controlBtnText}>Manual ID</Text>
            </TouchableOpacity>
          )}
        </View>
          </>
        ) : (
          <View style={styles.permissionGate}>
            <View style={styles.permissionIcon}>
              <Camera size={26} color={colors.primaryText} strokeWidth={1.9} />
            </View>
            <Text style={styles.permissionTitle}>
              {cameraPermission === 'checking' ? 'Camera permission needed' : 'Allow camera to scan passes'}
            </Text>
            <Text style={styles.permissionMessage}>
              {cameraPermission === 'checking'
                ? 'Requesting camera access for attendee check-in.'
                : 'Camera access is used only while this QR scanner is open.'}
            </Text>
            {cameraPermission === 'checking' ? (
              <ActivityIndicator size="large" color={colors.primary} />
            ) : (
              <Button
                title={cameraPermission === 'blocked' ? 'Open app settings' : 'Allow camera'}
                onPress={() => {
                  if (cameraPermission === 'blocked') {
                    void Linking.openSettings();
                  } else {
                    void requestCameraPermission();
                  }
                }}
                style={styles.permissionButton}
              />
            )}
          </View>
        )}
      </View>

      {/* Result Confirmation Modal */}
      <Modal
        visible={Boolean(lastScannedResult || scanError)}
        animationType="slide"
        transparent
        onRequestClose={resumeScanning}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.resultSheet}>
            {lastScannedResult ? (
              <View style={styles.resultContent}>
                {/* Result Status Icon */}
                <View
                  style={[
                    styles.resultStatusCircle,
                    lastScannedResult.duplicate
                      ? styles.resultDuplicateCircle
                      : styles.resultSuccessCircle,
                  ]}
                >
                  <Text style={styles.resultStatusIcon}>
                    {lastScannedResult.duplicate ? '⚠️' : '✓'}
                  </Text>
                </View>

                <Text style={styles.resultTitle}>
                  {lastScannedResult.duplicate
                    ? sessionId
                      ? 'Already Marked Present'
                      : 'Already Checked In'
                    : sessionId
                      ? 'Session Attendance Recorded'
                      : 'Check-In Confirmed'}
                </Text>

                <Text style={styles.resultSubtitle}>
                  {lastScannedResult.duplicate
                    ? sessionId
                      ? 'This participant was previously marked present for this session.'
                      : 'This participant was previously checked in for this event.'
                    : sessionId
                      ? 'Attendee pass verified and recorded for this session.'
                      : 'Attendee successfully verified and recorded into conference attendance.'}
                </Text>

                {/* Participant Details Box */}
                <Card style={styles.participantResultCard}>
                  <Text style={styles.participantName}>
                    {lastScannedResult.participant.user.name}
                  </Text>
                  <Text style={styles.participantReg}>
                    Registration ID: {lastScannedResult.participant.registrationId}
                  </Text>
                  <Text style={styles.participantReg}>
                    Pass Type:{' '}
                    {lastScannedResult.participant.passType === 'WORKSHOP_ONLY'
                      ? 'Workshop Only'
                      : lastScannedResult.participant.passType === 'CONFERENCE_ONLY'
                        ? 'Conference Only'
                        : 'Conference + Workshop'}
                  </Text>
                  <Text style={styles.attendanceMethod}>
                    Method: {lastScannedResult.attendance.checkInMethod} •{' '}
                    {new Date(lastScannedResult.attendance.checkInAt).toLocaleTimeString()}
                  </Text>
                </Card>

                <Button
                  title="Scan Next Attendee"
                  variant="primary"
                  onPress={resumeScanning}
                  style={styles.sheetActionBtn}
                />
              </View>
            ) : scanError ? (
              <View style={styles.resultContent}>
                <View style={[styles.resultStatusCircle, styles.resultErrorCircle]}>
                  <Text style={styles.resultStatusIcon}>✕</Text>
                </View>

                <Text style={[styles.resultTitle, { color: colors.error }]}>
                  {scanErrorKind === 'network' ? 'Network Error' : 'Verification Failed'}
                </Text>

                <Text style={styles.resultSubtitle}>{scanError}</Text>

                {scanErrorKind === 'network' && lastFailedToken && (
                  <Button
                    title="Retry Verification"
                    variant="primary"
                    onPress={retryLastScan}
                    isLoading={isProcessing}
                    style={styles.sheetActionBtn}
                  />
                )}

                <Button
                  title={scanErrorKind === 'network' ? 'Resume Scanner' : 'Try Again'}
                  variant="secondary"
                  onPress={resumeScanning}
                  style={styles.sheetActionBtn}
                />
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  _isDark: boolean,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#000000',
    },
    cameraContainer: {
      flex: 1,
      position: 'relative',
    },
    permissionGate: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: colors.background,
    },
    permissionIcon: {
      width: 72,
      height: 72,
      borderRadius: borderRadius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primaryLight,
      marginBottom: spacing.lg,
    },
    permissionIconText: {
      fontSize: 32,
    },
    permissionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    permissionMessage: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    permissionButton: {
      width: '100%',
    },
    webView: {
      flex: 1,
      backgroundColor: '#000000',
    },
    viewfinderOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    overlayTop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
    },
    overlayCenterRow: {
      flexDirection: 'row',
      height: 260,
    },
    overlaySide: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
    },
    targetBox: {
      width: 260,
      height: 260,
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    corner: {
      position: 'absolute',
      width: 28,
      height: 28,
      borderColor: colors.accentSoft,
    },
    cornerTL: {
      top: 0,
      left: 0,
      borderTopWidth: 4,
      borderLeftWidth: 4,
      borderTopLeftRadius: 6,
    },
    cornerTR: {
      top: 0,
      right: 0,
      borderTopWidth: 4,
      borderRightWidth: 4,
      borderTopRightRadius: 6,
    },
    cornerBL: {
      bottom: 0,
      left: 0,
      borderBottomWidth: 4,
      borderLeftWidth: 4,
      borderBottomLeftRadius: 6,
    },
    cornerBR: {
      bottom: 0,
      right: 0,
      borderBottomWidth: 4,
      borderRightWidth: 4,
      borderBottomRightRadius: 6,
    },
    processingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.md,
      borderRadius: borderRadius.md,
    },
    processingText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '700',
      marginTop: spacing.sm,
    },
    overlayBottom: {
      flex: 1.2,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
    },
    gateBar: {
      position: 'absolute',
      top: 44,
      left: 0,
      right: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: spacing.md,
      zIndex: 12,
    },
    gateChip: {
      backgroundColor: 'rgba(15, 23, 42, 0.8)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.25)',
    },
    gateChipActive: {
      backgroundColor: colors.primary,
      borderColor: '#ffffff',
    },
    gateChipText: {
      color: '#e2e8f0',
      fontSize: 12,
      fontWeight: '700',
    },
    gateChipTextActive: {
      color: '#ffffff',
    },
    controlsBar: {
      position: 'absolute',
      bottom: 30,
      left: 0,
      right: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.lg,
      paddingHorizontal: spacing.md,
    },
    controlBtn: {
      backgroundColor: 'rgba(15, 23, 42, 0.85)',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
      borderRadius: borderRadius.full,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    controlBtnActive: {
      backgroundColor: colors.primary,
      borderColor: '#ffffff',
    },
    controlBtnIcon: {
      fontSize: 16,
    },
    controlBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '700',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'flex-end',
    },
    resultSheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
      padding: spacing.xl,
      paddingBottom: spacing.xxl,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.2,
      shadowRadius: 12,
      elevation: 20,
    },
    resultContent: {
      alignItems: 'center',
    },
    resultStatusCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    resultSuccessCircle: {
      backgroundColor: colors.successLight,
      borderWidth: 2,
      borderColor: colors.success,
    },
    resultDuplicateCircle: {
      backgroundColor: colors.warningLight,
      borderWidth: 2,
      borderColor: colors.warning,
    },
    resultErrorCircle: {
      backgroundColor: colors.errorLight,
      borderWidth: 2,
      borderColor: colors.error,
    },
    resultStatusIcon: {
      fontSize: 28,
      fontWeight: '900',
    },
    resultTitle: {
      ...typography.h2,
      fontSize: 20,
      fontWeight: '800',
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    resultSubtitle: {
      ...typography.subtitle,
      fontSize: 13,
      textAlign: 'center',
      marginBottom: spacing.lg,
      color: colors.textSecondary,
    },
    participantResultCard: {
      width: '100%',
      padding: spacing.md,
      marginBottom: spacing.xl,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.lg,
    },
    participantName: {
      ...typography.h3,
      fontSize: 16,
      marginBottom: 3,
    },
    participantReg: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
      marginBottom: 2,
    },
    attendanceMethod: {
      ...typography.caption,
      color: colors.textMuted,
    },
    sheetActionBtn: {
      width: '100%',
    },
  });
