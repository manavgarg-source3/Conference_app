import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Badge, Button, Card, Header, OfflineBanner } from '../../components';
import { useMyCertificates } from '../../features/certificates/useCertificates';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import type { ParticipantCertificateSummary } from '../../types/certificate';
import type { RootStackParamList } from '../../types/navigation';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'MyCertificates'>;
  route: RouteProp<RootStackParamList, 'MyCertificates'>;
}

export const MyCertificatesScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;

  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, isRefetching, refetch } = useMyCertificates(
    conferenceEditionId,
    { page, limit: 20, q: searchQuery.trim() || undefined }
  );

  const items = data?.items ?? [];

  const renderStatusBadge = (status: ParticipantCertificateSummary['status']) => {
    if (status === 'REVOKED') return <Badge label="REVOKED" variant="error" />;
    if (status === 'SUPERSEDED') return <Badge label="SUPERSEDED" variant="warning" />;
    return <Badge label="VALID" variant="success" />;
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="My Certificates" onBack={() => navigation.goBack()} />
      <OfflineBanner />

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search certificate type or number..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={(text) => {
            setSearchQuery(text);
            setPage(1);
          }}
          accessibilityLabel="Search certificates"
        />
        {data?.syncedAt ? (
          <Text style={styles.syncMeta}>
            Last synced: {new Date(data.syncedAt).toLocaleString()}
          </Text>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading your certificates...</Text>
        </View>
      ) : isError ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Could Not Load Certificates</Text>
          <Text style={styles.helperText}>
            Please check your connection and try again.
          </Text>
          <Button title="Retry" onPress={() => void refetch()} style={styles.retryBtn} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={items.length === 0 ? styles.emptyListContent : styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>No Certificates Available Yet</Text>
              <Text style={styles.helperText}>
                Issued certificates for your account in this conference edition will appear here automatically.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('CertificateDetail', {
                  conferenceEditionId,
                  certificateId: item.id,
                })
              }
            >
              <Card style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleWrap}>
                    <Text style={styles.certTitle}>{item.certificateTypeName}</Text>
                    <Text style={styles.conferenceText}>
                      {item.conferenceName} ({item.editionCode})
                    </Text>
                  </View>
                  {renderStatusBadge(item.status)}
                </View>

                <View style={styles.metaGrid}>
                  <Text style={styles.metaLine}>Issued to: {item.recipientName}</Text>
                  <Text style={styles.metaLine}>Authority: {item.issuingAuthority || 'Conference Organizer'}</Text>
                  <Text style={styles.metaLine}>
                    Issued Date: {new Date(item.issuedAt).toLocaleDateString()}
                  </Text>
                  <Text style={styles.numberLine}>No: {item.certificateNumber}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          )}
          ListFooterComponent={
            data && data.totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <Button
                  title="Previous"
                  variant="outline"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <Text style={styles.pageIndicator}>
                  Page {page} of {data.totalPages}
                </Text>
                <Button
                  title="Next"
                  variant="outline"
                  disabled={page >= data.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : undefined
          }
        />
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
    searchContainer: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xs,
    },
    searchInput: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      color: colors.textPrimary,
      fontSize: 14,
    },
    syncMeta: {
      marginTop: 6,
      fontSize: 11,
      color: colors.textMuted,
    },
    listContent: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    emptyListContent: {
      flexGrow: 1,
      padding: spacing.md,
      justifyContent: 'center',
    },
    card: {
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    cardTitleWrap: {
      flex: 1,
    },
    certTitle: {
      ...typography.h3,
      fontSize: 16,
      color: colors.textPrimary,
    },
    conferenceText: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    metaGrid: {
      gap: 3,
    },
    metaLine: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    numberLine: {
      marginTop: 4,
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    helperText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    retryBtn: {
      marginTop: spacing.md,
    },
    paginationRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.md,
    },
    pageIndicator: {
      ...typography.caption,
      color: colors.textSecondary,
    },
  });
