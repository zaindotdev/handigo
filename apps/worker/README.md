# Handigo worker

The worker consumes durable BullMQ jobs for domain events, persisted
notifications, transactional email, and Cloudinary uploads. Redis stores the
queues and PostgreSQL stores notifications.

Required environment variables:

- `DATABASE_URL`
- `REDIS_URL`
- `RESEND_API_KEY`
- `FROM_EMAIL`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Run locally with `bun run dev` or build with `bun run build`.
