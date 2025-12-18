# Quick Test Instructions

## ✅ Payment Server Status
The payment server should now be running in the background.

## Next Steps:

### 1. Start the React App
Open a **new terminal** and run:
```bash
cd /Users/henrycowan/Koda/KodaWebsite/gig-finder-app
npm start
```

This will:
- Start the React app on http://localhost:3000
- Automatically open your browser
- Proxy payment requests to the backend server

### 2. Test the Payment Modal

**In the browser:**
1. Log in as a **venue** user
2. Navigate to a gig that has an **accepted application**
3. Click the **"Send Payment"** button
4. The payment modal should open
5. Click **"Accept and Proceed to Payment"**
6. You should be redirected to Stripe checkout

### 3. Test with Script (Optional)

To test a specific gig, get its ID from the browser URL (e.g., `/gigs/abc123-def456-...`)

Then in a terminal:
```bash
cd /Users/henrycowan/Koda/KodaWebsite/gig-finder-app
npm run test-payment abc123-def456-ghi789
```

Replace `abc123-def456-ghi789` with your actual gig ID.

## What to Check:

### Payment Server Logs
Look for messages like:
- ✅ `Payment server running on port 3001`
- 📥 `Received payment request: { gigId: '...' }`
- 🔍 `Fetching payment details from database...`
- ✅ `Payment details validated`

### Browser Console (F12)
- Check for any errors
- Look for network requests to `/create-checkout-session`
- Should see status 200 OK

### Common Issues:

**"Payment service not found"**
→ Payment server isn't running. Check Terminal 1.

**"No accepted application found"**
→ The gig needs an accepted application with a proposed_price set.

**"Amount must be greater than 0"**
→ The accepted application's proposed_price is NULL or 0.

## Quick Commands:

**Check if payment server is running:**
```bash
curl http://localhost:3001/health
```

**Stop payment server:**
```bash
lsof -ti:3001 | xargs kill -9
```

**Stop React app:**
Press `Ctrl+C` in the terminal running `npm start`



