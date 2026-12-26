# TaskFlow — Personal To-Do Manager

A responsive React + Vite task manager. Tasks are saved in the browser using `localStorage`.

## Features
- Create, edit, complete, and delete tasks
- High, Medium, and Low priorities
- Optional due dates and overdue indicators
- Filter by All tasks, Pending, Completed, and Due today
- Search task titles and descriptions
- Summary cards and responsive layout
- Data persists in the same browser on the same device

## Run locally

Requirements: Node.js 18 or newer and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Production build

```bash
npm run build
npm run preview
```

The deployable static site is generated in `dist/`.

## Deploy

### Azure Static Web Apps
1. Push this project to a GitHub repository.
2. In Azure Portal, create a **Static Web App** and connect the repository.
3. Choose React (or Custom) as the build preset.
4. Set **App location** to `/`, **API location** to blank, and **Output location** to `dist`.
5. Create the resource. Azure creates a GitHub Actions workflow that builds and deploys the app on pushes.

### AWS Amplify Hosting
1. Push this project to GitHub.
2. In AWS Amplify, choose **Host web app** and connect the repository and branch.
3. Use the following build settings (Amplify can often detect Vite automatically):

```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: dist
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
```

4. Save and deploy. Amplify will rebuild on subsequent pushes.

### Other static hosting
Any static host that can serve the contents of `dist/` will work, including Cloudflare Pages, Netlify, and an Azure Storage static website. Build command: `npm run build`. Publish directory: `dist`.

## Important data note
This starter version stores tasks in browser `localStorage`. That means tasks are local to each browser/device and are not shared between users or synced across devices. Clearing browser site data can remove saved tasks. For multi-device or multi-user use, add an authenticated backend and database (for example, an API with Azure Functions + Azure SQL/Cosmos DB, or AWS Lambda + API Gateway + DynamoDB).
