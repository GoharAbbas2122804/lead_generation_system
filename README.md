This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
bun dev
# or
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploying to Vercel

1. Push your repository to GitHub / GitLab / Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Vercel will automatically detect **Next.js** and **Bun** (via `bun.lock`).
4. Configure your environment variables in **Project Settings -> Environment Variables**:
   - `DATABASE_URL` (Supabase PostgreSQL connection string)
   - `DIRECT_URL` (Direct Supabase connection string)
   - `NVIDIA_API_KEY` (NVIDIA NIM key)
   - `RESEND_API_KEY` (Resend email key)
   - `NEXT_PUBLIC_APP_URL` (Production app URL)
   - `PLAYWRIGHT_HEADLESS="true"`
5. Click **Deploy**. Vercel will automatically run `bun install`, `prisma generate`, and `next build`.
