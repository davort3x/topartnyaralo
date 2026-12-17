import { sqliteTable, text, integer, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";

export const propertySettings=sqliteTable('property_settings',{
 id:integer('id').primaryKey(),
 weekday:integer('weekday').notNull(),
 weekend:integer('weekend').notNull(),
 cleaning:integer('cleaning').notNull(),
 minimum:integer('minimum').notNull(),
 cityTax:integer('city_tax').notNull().default(0),
 liveEnabled:integer('live_enabled').notNull().default(0),
 bookingFlow:text('booking_flow').notNull().default('instant'),
 termsHu:text('terms_hu').notNull().default(''),
 termsEn:text('terms_en').notNull().default(''),
 privacyHu:text('privacy_hu').notNull().default(''),
 privacyEn:text('privacy_en').notNull().default(''),
});
export const bookings=sqliteTable('bookings',{
 reference:text('reference').primaryKey(),
 mode:text('mode').notNull(),
 arrival:text('arrival').notNull(),
 departure:text('departure').notNull(),
 guests:integer('guests').notNull(),
 name:text('name').notNull(),
 email:text('email').notNull(),
 phone:text('phone').notNull().default(''),
 notes:text('notes').notNull().default(''),
 nights:integer('nights').notNull(),
 total:integer('total').notNull(),
 state:text('state').notNull(),
 created:text('created').notNull(),
 language:text('language').notNull().default('hu'),
 source:text('source').notNull().default('website'),
 requestKey:text('request_key'),
 quoteJson:text('quote_json'),
 policyHash:text('policy_hash'),
}, t=>[uniqueIndex('bookings_request_key_unique').on(t.requestKey)]);
export const inventory=sqliteTable('inventory',{
 mode:text('mode').notNull(),
 day:text('day').notNull(),
 kind:text('kind').notNull(),
 reference:text('reference').notNull()
}, t=>[primaryKey({columns:[t.mode,t.day]})]);
export const rates=sqliteTable('rate_overrides',{
 mode:text('mode').notNull(),day:text('day').notNull(),price:integer('price').notNull()
}, t=>[primaryKey({columns:[t.mode,t.day]})]);

export const bookingNotifications=sqliteTable('booking_notifications',{
 id:text('id').primaryKey(),reference:text('reference').notNull(),event:text('event').notNull(),audience:text('audience').notNull(),
 state:text('state').notNull().default('pending'),attempts:integer('attempts').notNull().default(0),
 firstAttempt:text('first_attempt'),updated:text('updated').notNull(),providerId:text('provider_id'),error:text('error'),
 payload:text('payload')
});
export const bookingLimits=sqliteTable('booking_limits',{
 key:text('key').primaryKey(),count:integer('count').notNull(),expires:text('expires').notNull()
});

export const telegramConnection=sqliteTable('telegram_connection',{
 id:integer('id').primaryKey(),chatId:text('chat_id'),tokenHash:text('token_hash'),pairHash:text('pair_hash'),
 pairTokenHash:text('pair_token_hash'),pairExpires:integer('pair_expires'),username:text('username'),lastStatus:text('last_status'),lastSent:text('last_sent')
});
export const telegramBookingLog=sqliteTable('telegram_booking_log',{
 reference:text('reference').primaryKey(),status:text('status').notNull(),updated:text('updated').notNull()
});
