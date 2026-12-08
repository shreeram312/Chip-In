import { formatINR, type Expense } from '@repo/shared';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { AvatarPalette } from '@/components/avatar';
import { Button } from '@/components/button';
import { HeaderButton } from '@/components/header-button';
import { Icon } from '@/components/icon';
import { OfflineBanner } from '@/components/offline-banner';
import { ScreenFooter } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { MaxContentWidth, Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useManualRefresh } from '@/hooks/use-manual-refresh';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth';
import { useBalances, useExpenses, useTrip } from '@/lib/queries';
import { BalancesView } from '@/screens/trip/balances-view';
import { ExpenseRow } from '@/screens/trip/expense-row';
import { WebRefreshButton } from '@/components/web-refresh-button';
import { TripCover } from '@/screens/trip/trip-cover';
import { TripHero } from '@/screens/trip/trip-hero';
import { formatDay } from '@/utils/dates';
import { nameResolver } from '@/utils/people';

type Tab = 'expenses' | 'balances';
type DaySection = { day: string; totalPaise: number; data: Expense[] };

/** Expenses arrive newest first; this keeps that order and groups them by day. */
function groupByDay(expenses: Expense[]): DaySection[] {
  const sections: DaySection[] = [];
  for (const expense of expenses) {
    const current = sections[sections.length - 1];
    if (current && current.day === expense.spentOn) {
      current.data.push(expense);
      current.totalPaise += expense.amountPaise;
    } else {
      sections.push({ day: expense.spentOn, totalPaise: expense.amountPaise, data: [expense] });
    }
  }
  return sections;
}

export function TripScreen({ tripId }: { tripId: string }) {
  const theme = useTheme();
  const router = useRouter();
  const me = useCurrentUser();
  const trip = useTrip(tripId);
  const expenses = useExpenses(tripId);
  const balances = useBalances(tripId);
  const [tab, setTab] = useState<Tab>('expenses');
  const { refreshing, onRefresh } = useManualRefresh(() =>
    Promise.all([trip.refetch(), expenses.refetch(), balances.refetch()]),
  );

  const failed = [trip, expenses, balances].find((query) => query.isError && !query.data);
  if (failed) {
    return (
      <ErrorState
        message={errorMessage(failed.error)}
        onRetry={() => {
          void trip.refetch();
          void expenses.refetch();
          void balances.refetch();
        }}
      />
    );
  }
  if (!trip.data || !expenses.data || !balances.data) return <LoadingState />;

  const members = trip.data.members;
  const nameOf = nameResolver(members, me.id);
  const pending = trip.data.pendingRequests.length;
  const openPeople = () => router.push({ pathname: '/trips/[tripId]/members', params: { tripId } });
  const openExpense = (expense?: Expense) =>
    router.push({
      pathname: '/trips/[tripId]/expense',
      params: expense ? { tripId, expenseId: expense.id } : { tripId },
    });

  const header = (
    <View style={styles.header}>
      <OfflineBanner refreshFailed={trip.isError || expenses.isError || balances.isError} />
      <WebRefreshButton refreshing={refreshing} onRefresh={onRefresh} />
      <TripCover
        tripId={tripId}
        photoUrl={trip.data.photoUrl}
        canEdit={trip.data.myRole === 'owner'}
      />
      {/* With a cover photo, the summary card rises over the photo's faded lower edge. */}
      <View style={trip.data.photoUrl ? styles.overCover : null}>
        <TripHero
          totalPaise={balances.data.totalPaise}
          mine={balances.data.balances.find((b) => b.userId === me.id)}
          members={members}
          onPressPeople={openPeople}
        />
      </View>

      {pending > 0 ? (
        <Pressable
          testID="pending-banner"
          accessibilityRole="button"
          onPress={openPeople}
          style={({ pressed }) => [
            styles.banner,
            { backgroundColor: theme.accentSoft },
            pressed ? styles.pressed : null,
          ]}>
          <Icon name="personAdd" size={20} color={theme.text} />
          <Text style={[Type.bodyStrong, styles.grow, { color: theme.text }]}>
            {pending === 1 ? '1 person wants to join' : `${pending} people want to join`}
          </Text>
          <Icon name="chevronRight" size={18} color={theme.text} />
        </Pressable>
      ) : null}

      {members.length === 1 ? (
        <Pressable
          testID="invite-banner"
          accessibilityRole="button"
          onPress={openPeople}
          style={({ pressed }) => [
            styles.banner,
            { backgroundColor: theme.accentSoft },
            pressed ? styles.pressed : null,
          ]}>
          <Icon name="personAdd" size={20} color={theme.text} />
          <Text style={[Type.body, styles.grow, { color: theme.text }]}>
            It is only you so far. Share the code{' '}
            <Text style={Type.bodyStrong}>{trip.data.code}</Text> to bring friends in.
          </Text>
          <Icon name="chevronRight" size={18} color={theme.text} />
        </Pressable>
      ) : null}

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'expenses', label: `Expenses · ${expenses.data.length}` },
          { value: 'balances', label: 'Who owes whom' },
        ]}
      />
    </View>
  );

  return (
    <AvatarPalette people={members}>
      <View style={{ flex: 1, backgroundColor: theme.canvas }}>
      <Stack.Screen
        options={{
          title: trip.data.name,
          headerRight: () => (
            <HeaderButton testID="open-people" icon="people" label="People" onPress={openPeople} />
          ),
        }}
      />
      <SectionList
        style={styles.fill}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        sections={tab === 'expenses' ? groupByDay(expenses.data) : []}
        keyExtractor={(expense) => expense.id}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>
              {formatDay(section.day)}
            </Text>
            <Text style={[Type.smallStrong, Numeric, { color: theme.textSecondary }]}>
              {formatINR(section.totalPaise)}
            </Text>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <ExpenseRow
            expense={item}
            members={members}
            myId={me.id}
            nameOf={nameOf}
            onPress={openExpense}
            first={index === 0}
            last={index === section.data.length - 1}
          />
        )}
        ItemSeparatorComponent={RowDivider}
        ListHeaderComponent={header}
        ListEmptyComponent={
          tab === 'expenses' ? (
            <EmptyState
              icon="receipt"
              title="Nothing spent yet"
              hint="Whoever pays for something adds it here, and everyone sees it straight away."
            />
          ) : undefined
        }
        ListFooterComponent={
          tab === 'balances' ? (
            <View style={styles.balances}>
              <BalancesView data={balances.data} myId={me.id} />
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.text} />
        }
      />
      <ScreenFooter>
        <View style={styles.grow}>
          <Button testID="add-expense" title="Add expense" icon="plus" onPress={() => openExpense()} />
        </View>
      </ScreenFooter>
      </View>
    </AvatarPalette>
  );
}

/** The hairline between two expenses of the same day, starting after the avatar. */
function RowDivider() {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.surface }}>
      <View style={[styles.divider, { backgroundColor: theme.hairline }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  header: { gap: Spacing.lg },
  // Pulls the card up by most of the photo's faded part, plus the gap between them.
  overCover: { marginTop: -(Spacing.lg + 64) },
  balances: { paddingTop: Spacing.xl },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.group,
    borderCurve: 'continuous',
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 68 },
  grow: { flex: 1 },
  pressed: { opacity: 0.8 },
});
