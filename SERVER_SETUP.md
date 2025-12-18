# Payment Server Setup

The payment functionality requires a backend server to create Stripe checkout sessions securely.

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create a `.env` file** in the `gig-finder-app` directory with your Stripe secret key:
   ```
   STRIPE_SECRET_KEY=sk_test_51S3NlcLLdu8F6YV8Fzzj9mBEOLGz4TC8gN5OHMJCUkbk6p1hdeGthbk0PY44d59YaRibZHHJTrk7q0FsYP5JGEgV009JGhutJU
   ```
   
   **Important:** Make sure `.env` is in your `.gitignore` file to keep your secret key secure!
   
   Alternatively, you can set it as an environment variable:
   ```bash
   export STRIPE_SECRET_KEY=sk_test_51S3NlcLLdu8F6YV8Fzzj9mBEOLGz4TC8gN5OHMJCUkbk6p1hdeGthbk0PY44d59YaRibZHHJTrk7q0FsYP5JGEgV009JGhutJU
   ```

3. **Start the payment server:**
   ```bash
   npm run server
   ```
   
   The server will run on port 3001. You should see:
   ```
   Payment server running on port 3001
   Make sure your React app proxies to http://localhost:3001
   ```

4. **Start the React app (in a separate terminal):**
   ```bash
   npm start
   ```
   
   The React app will proxy `/create-checkout-session` requests to the backend server.

## Important Notes

- The server must be running for payments to work
- Make sure your Stripe secret key is set correctly
- The React app's `package.json` includes a proxy configuration to forward requests to the backend
- For production, you'll need to deploy this server separately or use Supabase Edge Functions

## Alternative: Using Supabase Edge Functions

If you prefer to use Supabase Edge Functions instead of a separate server, you can:
1. Create a Supabase Edge Function
2. Update the fetch URL in `PaymentModal.jsx` to point to your Supabase function URL

Example Supabase function URL format:
```
https://[your-project-ref].supabase.co/functions/v1/create-checkout-session
```




