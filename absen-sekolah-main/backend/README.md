<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Database setup

Copy `.env.example` to `.env`, replace the placeholder password with a strong
local password, and use that same password in `DATABASE_URL` and
`POSTGRES_PASSWORD`. Set `JWT_SECRET` to a separate random secret of at least
32 characters.

```bash
# Install dependencies
$ npm install

# First-time setup: start PostgreSQL, apply migrations, then create an admin
$ npm run db:up
$ npm run db:migrate
$ npm run create-admin

# Start the API (also starts PostgreSQL and applies pending migrations)
$ npm run start:local
```

`start:local` requires Docker Desktop to be running. It starts PostgreSQL with
Docker Compose, waits for the database health check to pass, applies pending
migrations, and starts the API. For later runs, `start:local` can be used
directly. The `npm_run_startdev.bat` helper runs the same workflow on Windows.
The `start:dev` and `start:debug` scripts regenerate Prisma Client from the
current schema before starting Nest watch mode. To regenerate it manually, run
`npm run db:generate` from `backend`.
The API reads `DATABASE_URL` from `backend/.env`. Keep `.env` private; only the
placeholder file is committed. In production, provide `DATABASE_URL` through
the hosting platform's environment settings.

## Google Drive backups

The admin-only **Backup Otomatis** page stores a daily or weekly schedule and
backup history in PostgreSQL. The backend runs `pg_dump`, encrypts its custom
format output with AES-256-GCM, then streams the encrypted file to a folder it
creates in Google Drive. Expired backup files are deleted according to the
configured retention period. The scheduler uses WITA (`Asia/Makassar`) and
requires the backend process to remain running.

1. In Google Cloud Console, create or select a project, enable the Google Drive
   API, and configure an OAuth consent screen.
2. Create an OAuth client with redirect URI
   `http://localhost:53682/oauth2callback`. Put its client ID and secret in
   `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET` in `backend/.env`.
3. Generate an encryption key and add it to `.env`:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

   Store the result as `BACKUP_ENCRYPTION_KEY` in a secure password manager as
   well. Losing this key makes existing backups unrecoverable; changing it
   prevents decrypting backups created with the old key.
4. From `backend`, run `npm run backup:google-auth` and approve access in the
   opened URL (or copy the URL into a browser). Save the printed refresh token
   as `GOOGLE_DRIVE_REFRESH_TOKEN`. Never commit or share the client secret,
   refresh token, encryption key, or `.env`.
5. Install PostgreSQL client tools on the backend host so `pg_dump` is on
   `PATH`. If it is elsewhere, set `PG_DUMP_PATH` to its absolute path. Apply
   database migrations with `npm run db:migrate`, restart the backend, then
   sign into the app as an admin and configure the schedule.

Do not leave an external OAuth consent screen in **Testing** for production:
Google may expire refresh tokens for testing projects after seven days. The
consent-screen publishing/verification requirements depend on the Google
account and deployment.

To restore a downloaded encrypted backup, use the same encryption key and
decrypt it first:

```bash
npm run backup:decrypt -- /path/to/e-absensi-backup.dump.enc /path/to/database.dump
PG_RESTORE_DATABASE_URL="$(node --env-file=.env -e "const url = new URL(process.env.DATABASE_URL); url.searchParams.delete('schema'); process.stdout.write(url.href)")"
pg_restore --no-owner --no-acl --dbname="$PG_RESTORE_DATABASE_URL" /path/to/database.dump
```

Run those commands from `backend`. The Prisma-only `schema` query parameter is
removed for `pg_restore`, which uses libpq connection strings. Test restores
against a separate database before replacing production data. The decryption
command refuses to overwrite an existing output file.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
