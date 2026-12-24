import { AppText as Text } from '../../components/AppText';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Badge, Button, Card, Header, OfflineBanner } from '../../components';
import {
  certificateMobileApi,
  type CachedCertificatePdfEntry,
} from '../../api/certificate.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useMyCertificateDetail } from '../../features/certificates/useCertificates';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'CertificateDetail'>;
  route: RouteProp<RootStackParamList, 'CertificateDetail'>;
}

export const CertificateDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId, certificateId } = route.params;
  const { user } = useAuth();

  const { data: cert, isLoading, isError, refetch } = useMyCertificateDetail(
    conferenceEditionId,
    certificateId
  );

  const [cachedPdf, setCachedPdf] = useState<CachedCertificatePdfEntry | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (!user?.id || !certificateId) return;
    certificateMobileApi
      .getCachedCertificatePdf(user.id, certificateId)
      .then((entry) => setCachedPdf(entry))
      .catch(() => setCachedPdf(null));
  }, [user?.id, certificateId]);

  const handleDownloadPdf = async () => {
    if (!cert || !user?.id) return;
    if (cert.status === 'REVOKED') {
      Alert.alert(
        'Certificate Revoked',
        'Revoked certificates cannot be downloaded.'
      );
      return;
    }

    setDownloading(true);
    setProgressPct(0);
    try {
      const entry = await certificateMobileApi.downloadAndCacheMyCertificatePdf({
        userId: user.id,
        conferenceEditionId,
        certificateId: cert.id,
        certificateNumber: cert.certificateNumber,
        expectedByteSize: cert.pdfByteSize,
        expectedSha256: cert.pdfSha256,
        onProgress: setProgressPct,
      });
      setCachedPdf(entry);
      setShowPreview(true);
    } catch (err) {
      Alert.alert(
        'Download Failed',
        err instanceof Error ? err.message : 'Could not download certificate PDF.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    if (!cert) return;
    try {
      await Share.share({
        title: `${cert.certificateTypeName} — ${cert.conferenceName}`,
        message: `Certificate ${cert.certificateNumber} (${cert.certificateTypeName}) issued by ${cert.issuingAuthority || cert.conferenceName}. Verify online: ${cert.verificationUrl}`,
        url: cert.verificationUrl,
      });
    } catch {
      // Share cancelled or unavailable
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Certificate Details" onBack={() => navigation.goBack()} />
      <OfflineBanner />

      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Verifying certificate status...</Text>
        </View>
      ) : isError || !cert ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Certificate Unavailable</Text>
          <Text style={styles.helperText}>
            This certificate could not be loaded or is not associated with your account.
          </Text>
          <Button title="Retry" onPress={() => void refetch()} style={styles.actionSpacing} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <View style={styles.titleCol}>
                <Text style={styles.title}>{cert.certificateTypeName}</Text>
                <Text style={styles.subtitle}>
                  {cert.conferenceName} ({cert.editionCode})
                </Text>
              </View>
              <Badge
                label={cert.status === 'REVOKED' ? 'REVOKED' : cert.status === 'SUPERSEDED' ? 'SUPERSEDED' : 'VALID'}
                variant={
                  cert.status === 'REVOKED'
                    ? 'error'
                    : cert.status === 'SUPERSEDED'
                      ? 'warning'
                      : 'success'
                }
              />
            </View>

            {cert.status === 'REVOKED' ? (
              <View style={styles.revokedBox}>
                <Text style={styles.revokedTitle}>This certificate has been revoked</Text>
                <Text style={styles.revokedText}>
                  {cert.revocationReason || 'Please contact the conference organizer for details.'}
                </Text>
              </View>
            ) : null}

            <View style={styles.detailRows}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Recipient</Text>
                <Text style={styles.detailValue}>{cert.recipientName}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Issuing Authority</Text>
                <Text style={styles.detailValue}>
                  {cert.issuingAuthority || 'Conference Organizer'}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Verification No.</Text>
                <Text style={styles.detailValue}>{cert.certificateNumber}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Issue Date</Text>
                <Text style={styles.detailValue}>
                  {new Date(cert.issuedAt).toLocaleDateString()}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>PDF Integrity</Text>
                <Text style={styles.detailValue}>
                  {Math.round(cert.pdfByteSize / 1024)} KB · SHA {cert.pdfSha256.slice(0, 12)}...
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status Synced</Text>
                <Text style={styles.detailValue}>
                  {new Date(cert.syncedAt).toLocaleString()}
                </Text>
              </View>
            </View>

            <Text style={styles.offlineNotice}>
              Offline cache stores only your account&apos;s verified PDF in private app storage and clears automatically on sign out. Offline devices update revocation state on next online sync.
            </Text>

            <View style={styles.actions}>
              {cert.status !== 'REVOKED' ? (
                <Button
                  title={
                    downloading
                      ? `Downloading (${progressPct}%)...`
                      : cachedPdf
                        ? 'Refresh & Preview PDF'
                        : 'Download & Preview PDF'
                  }
                  disabled={downloading}
                  onPress={() => void handleDownloadPdf()}
                />
              ) : null}

              {cachedPdf && cert.status !== 'REVOKED' ? (
                <Button
                  title={showPreview ? 'Hide Inline Preview' : 'Open Offline Preview'}
                  variant="outline"
                  onPress={() => setShowPreview((p) => !p)}
                />
              ) : null}

              <Button
                title="Open Public Verification"
                variant="outline"
                onPress={() => void Linking.openURL(cert.verificationUrl).catch(() => {})}
              />

              <Button
                title="Share Verification Link"
                variant="outline"
                onPress={() => void handleShare()}
              />
            </View>
          </Card>

          {showPreview && cachedPdf && cert.status !== 'REVOKED' ? (
            <Card style={styles.previewCard}>
              <Text style={styles.previewHeading}>
                Certificate PDF Preview ({cachedPdf.certificateNumber}.pdf)
              </Text>
              <View style={styles.webviewContainer}>
                <WebView
                  originWhitelist={['*']}
                  javaScriptEnabled
                  domStorageEnabled
                  mixedContentMode="always"
                  source={{
                    html: `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0" />
  <style>
    body { margin: 0; padding: 12px; background: #0f172a; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: sans-serif; color: #e2e8f0; }
    canvas { max-width: 100%; height: auto; border-radius: 6px; box-shadow: 0 8px 24px rgba(0,0,0,0.45); background: #fff; }
    #status { font-size: 13px; text-align: center; padding: 16px; }
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
</head>
<body>
  <div id="status">Rendering certificate PDF...</div>
  <div id="pages"></div>
  <script>
    (async function () {
      const statusEl = document.getElementById('status');
      const pagesEl = document.getElementById('pages');
      try {
        if (!window.pdfjsLib) {
          statusEl.textContent = 'PDF downloaded & verified (${Math.round(cachedPdf.pdfByteSize / 1024)} KB). Connect online to render preview.';
          return;
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const b64 = ${JSON.stringify(cachedPdf.base64Pdf)};
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
        statusEl.style.display = 'none';
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const vp = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          pagesEl.appendChild(canvas);
        }
      } catch (e) {
        statusEl.textContent = 'Preview error: ' + (e && e.message ? e.message : 'Unable to render PDF');
      }
    })();
  </script>
</body>
</html>`,
                  }}
                  style={styles.webview}
                />
              </View>
            </Card>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: spacing.md,
      gap: spacing.md,
    },
    card: {
      padding: spacing.md,
      gap: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    titleCol: {
      flex: 1,
    },
    title: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    revokedBox: {
      backgroundColor: colors.errorLight,
      borderWidth: 1,
      borderColor: colors.errorBorder,
      borderRadius: borderRadius.md,
      padding: spacing.sm,
    },
    revokedTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.errorText,
    },
    revokedText: {
      fontSize: 12,
      color: colors.errorText,
      marginTop: 2,
    },
    detailRows: {
      gap: spacing.xs,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingVertical: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    detailLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    detailValue: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textPrimary,
      textAlign: 'right',
      flexShrink: 1,
    },
    offlineNotice: {
      fontSize: 11,
      color: colors.textMuted,
      lineHeight: 16,
    },
    actions: {
      gap: spacing.sm,
    },
    previewCard: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    previewHeading: {
      ...typography.h3,
      fontSize: 16,
      color: colors.textPrimary,
    },
    webviewContainer: {
      height: 360,
      borderRadius: borderRadius.md,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
    },
    webview: {
      flex: 1,
      backgroundColor: colors.brand950,
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
      marginBottom: spacing.xs,
    },
    helperText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actionSpacing: {
      marginTop: spacing.md,
    },
  });
