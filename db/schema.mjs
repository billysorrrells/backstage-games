import { boolean, pgTable, text, timestamp, uuid, primaryKey, index, unique, jsonb } from 'drizzle-orm/pg-core';

const time = name => timestamp(name, { withTimezone: true });
const audit = () => ({
  createdAt: time('created_at').notNull().defaultNow(),
  updatedAt: time('updated_at').notNull().defaultNow()
});

export const user = pgTable('game_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  keyboard: jsonb('keyboard'),
  ...audit()
});

const owner = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' });

export const session = pgTable('game_session', {
  id: text('id').primaryKey(),
  userId: owner(),
  token: text('token').notNull().unique(),
  expiresAt: time('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  ...audit()
}, table => [index('game_session_user_idx').on(table.userId)]);

export const account = pgTable('game_account', {
  id: text('id').primaryKey(),
  userId: owner(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  password: text('password'),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: time('access_token_expires_at'),
  refreshTokenExpiresAt: time('refresh_token_expires_at'),
  scope: text('scope'),
  ...audit()
}, table => [
  index('game_account_user_idx').on(table.userId),
  unique('game_account_provider_id').on(table.providerId, table.accountId)
]);

export const verification = pgTable('game_verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: time('expires_at').notNull(),
  ...audit()
}, table => [index('game_verification_identifier_idx').on(table.identifier)]);

export const win = pgTable('game_win', {
  id: uuid('match_id').notNull(),
  userId: owner(),
  fighter: text('fighter').notNull(),
  wonAt: time('won_at').notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.id, table.userId] }),
  index('game_win_period_idx').on(table.wonAt, table.userId)
]);
