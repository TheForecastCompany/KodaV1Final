# Quick Start - Payment Server

## The Error You're Seeing
"Payment service not found" means the backend payment server is not running.

## Solution: Start the Payment Server

You need **TWO terminals** running:

### Terminal 1: Payment Server
```bash
cd gig-finder-app
npm run server
```

You should see:
```
Payment server running on port 3001
Make sure your React app proxies to http://localhost:3001
```

**Keep this terminal open!** The server must stay running.

### Terminal 2: React App
```bash
cd gig-finder-app
npm start
```

The React app will start on port 3000 and automatically proxy payment requests to the server on port 3001.

## Verify It's Working

1. Both terminals should be running
2. Open your browser to `http://localhost:3000`
3. Try making a payment - it should work now!

## Troubleshooting

**If you get "Cannot connect to payment server":**
- Make sure Terminal 1 (server) is still running
- Check that port 3001 is not blocked
- Restart both terminals

**If you get "STRIPE_SECRET_KEY not set":**
- Make sure `.env` file exists in `gig-finder-app/` directory
- Check that it contains: `STRIPE_SECRET_KEY=sk_test_...`

**If npm run server fails:**
- Run `npm install` first to install dependencies
- Make sure you're in the `gig-finder-app` directory




