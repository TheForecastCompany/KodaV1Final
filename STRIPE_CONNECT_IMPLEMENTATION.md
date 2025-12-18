# Stripe Connect Implementation

This document describes the Stripe Connect implementation that enables direct payments between users (musicians, venues, sellers).

## Overview

Stripe Connect allows payments to go directly to users' connected Stripe accounts, with the platform taking a 1% application fee automatically. This eliminates the need for manual transfers and provides faster payouts to users.

## Database Changes

Run the SQL migration file to add Stripe Connect fields to the `profiles` table:

```sql
-- See: ADD_STRIPE_CONNECT.sql
```

This adds:
- `stripe_connect_account_id` - Stores the Stripe Connect account ID (acct_xxx)
- `stripe_connect_onboarding_complete` - Tracks if user completed onboarding
- `stripe_connect_onboarding_url` - Temporary onboarding link (optional)

## Server Endpoints

### 1. Create/Onboard Stripe Connect Account
**POST** `/create-connect-account`

Creates a new Stripe Connect Express account or returns existing account link for onboarding.

**Request:**
```json
{
  "userId": "user-uuid",
  "email": "user@example.com",
  "returnUrl": "https://yoursite.com/settings?stripe_connect=success",
  "refreshUrl": "https://yoursite.com/settings?stripe_connect=refresh"
}
```

**Response:**
```json
{
  "accountId": "acct_xxx",
  "onboardingUrl": "https://connect.stripe.com/setup/...",
  "expiresAt": 1234567890
}
```

### 2. Get Account Status
**GET** `/connect-account-status/:userId`

Returns the current status of a user's Stripe Connect account.

**Response:**
```json
{
  "connected": true,
  "accountId": "acct_xxx",
  "onboardingComplete": true,
  "chargesEnabled": true,
  "payoutsEnabled": true,
  "detailsSubmitted": true,
  "email": "user@example.com",
  "country": "US"
}
```

## Payment Flow

### With Stripe Connect (Seller has connected account):
1. Buyer initiates payment
2. Server checks if seller has a connected Stripe account
3. If yes, creates checkout session with `payment_intent_data.transfer_data.destination`
4. Payment goes **directly** to seller's Stripe account
5. Platform fee (1%) is automatically deducted
6. Webhook creates payment records for both parties

### Without Stripe Connect (Fallback):
1. Buyer initiates payment
2. Server checks if seller has a connected Stripe account
3. If no, creates regular checkout session
4. Payment goes to **platform's** Stripe account
5. Manual transfer would be needed (not currently implemented)

## UI Components

### StripeConnectOnboarding Component
Located at: `src/components/payment/StripeConnectOnboarding.jsx`

This component:
- Shows connection status
- Provides "Connect Stripe Account" button
- Redirects to Stripe onboarding
- Displays success/error messages
- Auto-refreshes status after onboarding

### Settings Integration
Added a new "Payments" tab in Settings that displays the StripeConnectOnboarding component.

## How It Works

1. **User Onboarding:**
   - User goes to Settings → Payments tab
   - Clicks "Connect Stripe Account"
   - Redirected to Stripe's hosted onboarding page
   - Completes business information (takes ~5 minutes)
   - Returns to site with account connected

2. **Payment Processing:**
   - When a payment is initiated, server checks if seller has connected account
   - If yes: Payment goes directly to seller (Stripe Connect)
   - If no: Payment goes to platform (fallback mode)
   - Platform fee is automatically deducted in both cases

3. **Payment Records:**
   - Webhook creates payment records for both buyer and seller
   - Records include metadata indicating if it was a Stripe Connect payment
   - Both parties can see the transaction in their receipts

## Benefits

✅ **No manual bank info collection** - Stripe handles it  
✅ **Automatic transfers** - No manual intervention needed  
✅ **Faster payouts** - Users receive funds in 2-7 business days  
✅ **Better UX** - Users manage their own Stripe accounts  
✅ **Compliance handled** - Stripe manages KYC/AML requirements  
✅ **Lower operational overhead** - No manual transfer process  

## Testing

1. **Test Onboarding:**
   - Go to Settings → Payments
   - Click "Connect Stripe Account"
   - Complete Stripe onboarding (use test mode)
   - Verify status updates to "Connected"

2. **Test Payment with Connected Account:**
   - Create a payment where seller has connected account
   - Verify payment goes directly to seller
   - Check payment records show `stripeConnect: true` in metadata

3. **Test Payment without Connected Account:**
   - Create a payment where seller hasn't connected
   - Verify payment goes to platform account
   - Check payment records show `stripeConnect: false`

## Environment Variables

No additional environment variables needed. Uses existing Stripe credentials configuration.

## Notes

- Stripe Connect uses **Express accounts** (easiest for users)
- Users can manage their account through Stripe Dashboard
- Platform fee is automatically calculated and deducted
- If seller doesn't have connected account, payment falls back to platform account
- Webhook automatically detects if payment used Stripe Connect

## Next Steps (Optional)

1. Add notification when seller completes onboarding
2. Add dashboard showing Stripe Connect payment statistics
3. Add ability to disconnect/reconnect Stripe account
4. Add payout schedule information to UI
5. Implement manual transfer fallback for non-connected accounts



