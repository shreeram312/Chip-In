import type { TripMember } from '@repo/shared';

/**
 * What to call each member in tight spaces: their first name, or the full name
 * when two people on the trip share a first name.
 */
export function shortNames(members: Pick<TripMember, 'userId' | 'name'>[]): Map<string, string> {
  const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;
  const counts = new Map<string, number>();
  for (const member of members) {
    const first = firstNameOf(member.name);
    counts.set(first, (counts.get(first) ?? 0) + 1);
  }
  return new Map(
    members.map((member) => {
      const first = firstNameOf(member.name);
      return [member.userId, counts.get(first) === 1 ? first : member.name];
    }),
  );
}

/** Looks up what to call a member, calling the person using the app "You". */
export function nameResolver(members: TripMember[], myId: string) {
  const names = shortNames(members);
  return (userId: string) => (userId === myId ? 'You' : (names.get(userId) ?? 'Someone'));
}

/** "everyone", "only Asha" or "Asha, Bala and you". */
export function describeSplit(
  participantIds: string[],
  members: TripMember[],
  nameOf: (userId: string) => string,
): string {
  if (participantIds.length === members.length && members.length > 1) return 'everyone';
  // Mid-sentence, so "you" is not capitalised.
  const names = participantIds.map(nameOf).map((name) => (name === 'You' ? 'you' : name));
  if (names.length === 1) return `only ${names[0]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "You", "Bala and Chetan" or "You, Bala and Chetan": who paid for an expense. */
export function describePayers(
  payments: { userId: string }[],
  nameOf: (userId: string) => string,
): string {
  // "You" keeps its capital only when it starts the phrase.
  const names = payments
    .map((payment) => nameOf(payment.userId))
    .map((name, index) => (index > 0 && name === 'You' ? 'you' : name));
  if (names.length <= 1) return names[0] ?? 'Someone';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
