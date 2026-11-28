// Secrets a deploy may lack; their features stay off without them.

interface CloudflareBindings {
  readonly GOOGLE_CLIENT_ID?: string;
  readonly GOOGLE_CLIENT_SECRET?: string;
}
