# Starting the Payment System

## Quick Start (3 Terminals)

You need **3 terminals** to run everything:

### Terminal 1: Payment Server (Backend)
```bash
cd gig-finder-app
npm run server
```

**Expected output:**
```
Payment server running on port 3001
Make sure your React app proxies to http://localhost:3001
```

**Keep this terminal open!** The server must stay running.

---

### Terminal 2: React App (Frontend)
```bash
cd gig-finder-app
npm start
```

**Expected output:**
```
Compiled successfully!
You can now view frontend in the browser.
  Local:            http://localhost:3000
```

**Keep this terminal open!** The app will open in your browser.

---

### Terminal 3: Test Script (Optional)
```bash
cd gig-finder-app
npm run test-payment <gigId>
```

Replace `<gigId>` with an actual gig ID from your database.

**Example:**
```bash
npm run test-payment abc123-def456-ghi789
```

---

## Step-by-Step Testing

1. **Start Terminal 1** (Payment Server)
   - Run: `npm run server`
   - Wait for: "Payment server running on port 3001"
   - ✅ Server is ready

2. **Start Terminal 2** (React App)
   - Run: `npm start`
   - Wait for browser to open at `http://localhost:3000`
   - ✅ App is ready

3. **Test in Browser**
   - Log in as a venue
   - Navigate to a gig with an accepted application
   - Click "Send Payment" button
   - The payment modal should open
   - Click "Accept and Proceed to Payment"
   - Should redirect to Stripe checkout

4. **Test with Script** (Terminal 3)
   - Get a gig ID from your database or browser URL
   - Run: `npm run test-payment <gigId>`
   - Review the output to see what's working

---

## Troubleshooting

### "Port 3001 already in use"
**Solution:** Another process is using port 3001. Find and kill it:
```bash
lsof -ti:3001 | xargs kill -9
```

### "Port 3000 already in use"
**Solution:** Another process is using port 3000. Find and kill it:
```bash
lsof -ti:3000 | xargs kill -9
```

### "STRIPE_SECRET_KEY not set"
**Solution:** Make sure `.env` file exists with:
```
STRIPE_SECRET_KEY=sk_test_51S3NlcLLdu8F6YV8Fzzj9mBEOLGz4TC8gN5OHMJCUkbk6p1hdeGthbk0PY44d59YaRibZHHJTrk7q0FsYP5JGEgV009JGhutJU
```

### "Cannot connect to payment server"
**Solution:** 
- Make sure Terminal 1 (payment server) is running
- Check that it says "Payment server running on port 3001"
- Restart the payment server if needed

### "No accepted application found"
**Solution:** 
- Accept an application first in the UI
- Or test with a gig that already has an accepted application

---

## Verifying Everything Works

1. **Check Payment Server:**
   ```bash
   curl http://localhost:3001/health
   ```
   Should return: `{"status":"ok","timestamp":"..."}`

2. **Check React App:**
   - Open browser to `http://localhost:3000`
   - Should see your app

3. **Test Payment Endpoint:**
   ```bash
   curl -X POST http://localhost:3001/create-checkout-session \
        -H "Content-Type: application/json" \
        -d '{"gigId":"test-gig-id"}'
   ```
   (Will fail if gig doesn't exist, but should connect to server)

---

## What to Look For

### In Payment Server Terminal:
- ✅ "Payment server running on port 3001"
- 📥 "Received payment request: { gigId: '...' }"
- 🔍 "Fetching payment details from database for gig: ..."
- ✅ "Payment details validated: { ... }"
- ❌ Any error messages

### In Browser Console (F12):
- Check for any JavaScript errors
- Look for network requests to `/create-checkout-session`
- Check response status (should be 200 OK)

### In Test Script Output:
- ✅ Green checkmarks mean success
- ❌ Red X means failure
- Review the summary at the end



