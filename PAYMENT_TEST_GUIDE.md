# Payment Flow Test Guide

## Quick Test

1. **Start the payment server** (Terminal 1):
   ```bash
   npm run server
   ```

2. **Run the test script** (Terminal 2):
   ```bash
   npm run test-payment <gigId>
   ```
   
   Replace `<gigId>` with an actual gig ID from your database.

## What the Test Does

The test script will:
1. ✅ Verify the gig exists
2. ✅ Check for accepted applications
3. ✅ Validate the proposed_price is set
4. ✅ Test amount parsing
5. ✅ Test the server endpoint

## Example Output

```
🧪 Testing Payment Flow
============================================================

📋 Testing gig: abc123-def456-...

Step 1: Checking if gig exists...
✅ Gig found: My Awesome Gig

Step 2: Checking for accepted applications...
✅ Found 1 accepted application(s):

  Application 1:
    ID: xyz789-...
    Musician ID: musician-123
    Proposed Price: 1 (type: number)
    Status: accepted
    Applied At: 2024-01-15T10:30:00Z

Step 3: Testing amount parsing...
  Original value: 1 (number)
  Parsed value: 1 (isNaN: false)
  ✅ Amount is valid!

Step 4: Testing server endpoint...
  Status: 200 OK
  ✅ Success! Session ID: cs_test_...
```

## Common Issues & Solutions

### Issue: "No accepted applications found"
**Solution:** Accept an application first in the UI, or update the status:
```sql
UPDATE applications SET status = 'accepted' WHERE gig_id = '<gigId>' AND musician_id = '<musicianId>';
```

### Issue: "Proposed price is NULL"
**Solution:** Set a proposed price:
```sql
UPDATE applications SET proposed_price = 1 WHERE id = '<applicationId>';
```

### Issue: "Request failed: connect ECONNREFUSED"
**Solution:** Make sure the payment server is running:
```bash
npm run server
```

## Manual Testing

You can also test the endpoint manually with curl:

```bash
curl -X POST http://localhost:3001/create-checkout-session \
     -H "Content-Type: application/json" \
     -d '{"gigId":"your-gig-id-here"}'
```

## Server Logs

When the server receives a request, it will log:
- 📥 Received payment request
- 🔍 Fetching payment details from database (if only gigId provided)
- ✅ Payment details validated
- Any errors with ❌

Check the server terminal for detailed logs.



