import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";

export const propertySettings=sqliteTable('property_settings',{
 id:integer('id').primaryKey(),
 weekday:integer('weekday').notNull(),
 weekend:integer('weekend').notNull(),
 cleaning:integer('cleaning').notNull(),
 minimum:integer('minimum').notNull(),
 cityTax:integer('city_tax').notNull().default(0),
 liveEnabled:integer('live_enabled').notNull().default(0),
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
 created:text('created').notNull()
});
export const inventory=sqliteTable('inventory',{
 mode:text('mode').notNull(),
 day:text('day').notNull(),
 kind:text('kind').notNull(),
 reference:text('reference').notNull()
}, t=>[primaryKey({columns:[t.mode,t.day]})]);
export const rates=sqliteTable('rate_overrides',{
 mode:text('mode').notNull(),day:text('day').notNull(),price:integer('price').notNull()
}, t=>[primaryKey({columns:[t.mode,t.day]})]);
