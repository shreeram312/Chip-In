// Shapes sent over the wire between the API and the app.
// All money is in paise (integer) so there is never any float rounding.

/** Which kind of face a person's avatar is drawn as. */
export type AvatarLook = "man" | "woman";

export type User = {
  id: string;
  name: string;
  email: string;
  /**
   * Decides which avatar is drawn for this person. Random at sign-up, and
   * replaced when they shuffle to a new one.
   */
  avatarSeed: string;
  avatarLook: AvatarLook;
};

export type AuthResponse = {
  token: string;
  user: User;
};

export type MemberStatus = "pending" | "approved" | "rejected";
export type MemberRole = "owner" | "member";

/** A trip as it appears in "my trips". */
export type TripSummary = {
  id: string;
  name: string;
  /** Join code. Only sent to approved members. */
  code: string | null;
  ownerId: string;
  ownerName: string;
  /** The trip's cover photo, if it has one. Only sent to approved members. */
  photoUrl: string | null;
  myStatus: MemberStatus;
  myRole: MemberRole;
  memberCount: number;
  /** Total spent on the trip. 0 until you are approved. */
  totalPaise: number;
  /** Join requests waiting for approval. Only non-zero for the owner. */
  pendingCount: number;
  createdAt: string;
};

export type TripMember = {
  userId: string;
  name: string;
  /** Decides which avatar is drawn for this person. */
  avatarSeed: string;
  avatarLook: AvatarLook;
  role: MemberRole;
  status: MemberStatus;
};

export type TripDetail = {
  id: string;
  name: string;
  code: string;
  ownerId: string;
  /** The trip's cover photo, if it has one. */
  photoUrl: string | null;
  myRole: MemberRole;
  createdAt: string;
  /** Approved members. */
  members: TripMember[];
  /** People waiting for approval. Empty unless you are the owner. */
  pendingRequests: TripMember[];
};

export type ExpenseShare = {
  userId: string;
  sharePaise: number;
};

/** What one person put towards an expense. */
export type ExpensePayment = {
  userId: string;
  amountPaise: number;
};

export type Expense = {
  id: string;
  tripId: string;
  description: string;
  amountPaise: number;
  /**
   * Who paid, largest amount first. Usually one person; several when people
   * chipped in for the same bill. The amounts add up to `amountPaise`.
   */
  payments: ExpensePayment[];
  /** YYYY-MM-DD */
  spentOn: string;
  createdById: string;
  createdAt: string;
  /** Who the expense is split between, with each person's share. */
  shares: ExpenseShare[];
};

export type Balance = {
  userId: string;
  name: string;
  /** What this person paid out of pocket. */
  paidPaise: number;
  /** What this person's share of all expenses comes to. */
  sharePaise: number;
  /** paid − share. Positive: gets money back. Negative: owes money. */
  netPaise: number;
};

export type Settlement = {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amountPaise: number;
};

export type TripBalances = {
  totalPaise: number;
  balances: Balance[];
  /** Fewest payments that settle everyone up. */
  settlements: Settlement[];
};

export type JoinResponse = {
  tripId: string;
  tripName: string;
  status: MemberStatus;
};

export type ApiError = {
  error: string;
};

/**
 * What rides along with a push notification, so that tapping it can open the
 * right screen.
 */
export type PushData =
  /** Someone on the trip added an expense. */
  | { type: "expense-added"; tripId: string; expenseId: string }
  /** Someone asked to join a trip you created. */
  | { type: "join-request"; tripId: string }
  /** The trip's creator let you in. */
  | { type: "join-approved"; tripId: string };
