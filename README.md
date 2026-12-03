# Tales

Tales is a minimal, real-time story pointing app for agile teams. Everyone joins a room, takes a seat at a round table, and votes in secret. On reveal the cards turn over and the average appears in the middle.

![App Preview](client/public/images/tales.png)

---

## Features

- Real-time rooms over WebSockets
- Join a room with a 4 to 6 character code (or paste the invite link), or generate one
- Exit a room to go back to the start; your seat and vote leave with you
- Seats appear as people enter their name, so you can see who hasn't voted
- Story points (Fibonacci) or T-shirt sizes, plus a coffee-break card
- Votes stay hidden until someone reveals them, then the average (or most common size) shows in the middle
- Reset clears the votes and keeps everyone seated
- Respects the system "reduce motion" setting

## Tech stack

- **Client:** React, Vite, Tailwind CSS, Motion, lucide-react
- **Server:** TypeScript room logic shared by an AWS Lambda handler and a local `ws` dev server
- **Hosting:** S3 + CloudFront for the site, API Gateway WebSockets + Lambda + DynamoDB for rooms, all in AWS CDK

```
Browser --HTTPS--> CloudFront --> S3 (site + config.json)
Browser --WSS----> API Gateway WebSocket API --> Lambda --> DynamoDB
```

## Project structure

```
client/   React app
server/   Room logic, Lambda handler, local dev server
shared/   Message types and validation used by client and server
cdk/      AWS CDK app (TalesStack)
```

---

## Run locally

Requires Node.js 22 or later.

```bash
git clone https://github.com/mimura-arieljr/tales.git
cd tales
npm run setup
npm run dev
```

Open http://localhost:5173. The client talks to the local WebSocket server on `ws://localhost:3001`.

Run all tests:

```bash
npm test
```

---

## Deploy to AWS

Tales deploys as one CloudFormation stack, `TalesStack`, in `ap-southeast-2` using the `chock-master` AWS profile. For one team that meets weekly, it costs a few cents a month at most.

### One-time setup

1. Check you are in the right account:
   ```bash
   aws sts get-caller-identity --profile chock-master
   ```
2. Bootstrap CDK in the region (skip if `CDKToolkit` already exists there):
   ```bash
   cd cdk && npx cdk bootstrap aws://<account-id>/ap-southeast-2 --profile chock-master
   ```

### Deploy

```bash
npm run deploy -- -c alertEmail=you@example.com
```

- The email receives the monthly budget alerts. It is passed at deploy time and never committed.
- The outputs print `SiteUrl` (share this with the team) and `WebSocketUrl`.

### After the first deploy

- Confirm the AWS Budgets subscription email.
- Activate the `app` cost allocation tag in the Billing console (Billing > Cost allocation tags). The `$1/month` budget filters on `app=tales`, and activation can take up to 24 hours.

### Cost guards

- API Gateway stage throttling: 5 requests/second, burst 20.
- At most 25 connections per room.
- Rooms expire 24 hours after their last activity.
- A $1/month budget emails you at 80% actual and 100% forecast spend.

### Stopping it

There is no automatic shut-off. If the budget alert fires:

- **Pause:** in the API Gateway console, open the WebSocket API, stage `prod`, and set default route throttling to 0.
- **Remove everything** (build the client first, CDK checks the asset path even on destroy):
  ```bash
  npm run build:client
  cd cdk && npx cdk destroy --profile chock-master -c alertEmail=you@example.com
  ```
