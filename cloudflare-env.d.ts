declare namespace Cloudflare {
 interface Env {
  DB?: D1Database;
  BUCKET?: R2Bucket;
  ADMIN_EMAILS?: string;
  RESEND_API_KEY?: string;
  BOOKING_FROM_EMAIL?: string;
  BOOKING_OWNER_EMAIL?: string;
 }
}
