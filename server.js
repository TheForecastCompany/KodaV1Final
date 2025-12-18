// Simple Express server for Stripe checkout session creation
// Run with: node server.js
// Make sure to set STRIPE_SECRET_KEY environment variable or create a .env file

require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const cors = require('cors');
const Stripe = require('stripe');
const { createClient } = require('@supabase/supabase-js');
const ApiVideo = require('@api.video/nodejs-client');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize Stripe with secret key from environment variable
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

if (!process.env.STRIPE_SECRET_KEY) {
  console.error('ERROR: STRIPE_SECRET_KEY environment variable is not set!');
  console.error('Please set it before running the server:');
  console.error('  export STRIPE_SECRET_KEY=sk_test_...');
  process.exit(1);
}

// Initialize Supabase client for database queries
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fkaqcauqvsfomkyqumlh.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrYXFjYXVxdnNmb21reXF1bWxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxOTk3MjMsImV4cCI6MjA2ODc3NTcyM30.c7SoQInfQ4nVeJFPPM5nVeHTcbANqMvByLmjDwbExGk';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Initialize api.video client
const API_VIDEO_API_KEY = process.env.API_VIDEO_API_KEY || 'Yc1kn7evsSHdPaGrWJZ35HSIJHUlVesVqmlbQiILOCA';
const apiVideoClient = new ApiVideo({ apiKey: API_VIDEO_API_KEY });

// Configure multer for file uploads (temporary storage)
const upload = multer({ 
  dest: path.join(__dirname, 'uploads'), // Use absolute path
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
  fileFilter: (req, file, cb) => {
    // Accept video files
    if (file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'), false);
    }
  }
});

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log(`Created uploads directory: ${uploadsDir}`);
}

// Create checkout session endpoint
app.post('/create-checkout-session', async (req, res) => {
  const requestId = Date.now().toString(36);
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📥 [${requestId}] Received payment request`);
  console.log(`   Timestamp: ${new Date().toISOString()}`);
  console.log(`   Headers:`, JSON.stringify(req.headers, null, 2));
  console.log(`   Body (raw):`, JSON.stringify(req.body, null, 2));
  console.log(`   Method: ${req.method}`);
  console.log(`   URL: ${req.url}`);
  
  try {
    const { gigId, inquiryId, listingId, sellerId, amount, currency = 'USD' } = req.body;
    
    console.log(`\n🔍 [${requestId}] STEP 1: Extracted parameters from request body:`, {
      gigId: gigId || 'NOT PROVIDED',
      inquiryId: inquiryId || 'NOT PROVIDED',
      listingId: listingId || 'NOT PROVIDED',
      sellerId: sellerId ? `provided (${sellerId})` : 'NOT PROVIDED',
      amount: amount ? `provided (${amount}, type: ${typeof amount})` : 'NOT PROVIDED',
      currency: currency || 'NOT PROVIDED',
      hasInquiryId: !!inquiryId,
      hasGigId: !!gigId
    });

    let finalSellerId = sellerId;
    let finalAmount = amount;
    let finalListingId = listingId;
    let finalCurrency = currency;
    let parsedAmount;

    // If inquiryId is provided, fetch marketplace inquiry details from database
    // Always use inquiry data when inquiryId is provided, regardless of other parameters
    if (inquiryId) {
      console.log(`\n🔍 [${requestId}] STEP 2: Fetching marketplace inquiry details`);
      console.log(`   Inquiry ID: ${inquiryId}`);
      console.log(`   Query: SELECT id, listing_id, price_offering, status, listing(...) FROM marketplace_inquiries WHERE id = '${inquiryId}' AND status = 'offer_accepted'`);
      
      const queryStart = Date.now();
      const { data: inquiry, error: inquiryError } = await supabase
        .from('marketplace_inquiries')
        .select(`
          id,
          listing_id,
          price_offering,
          status,
          listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(
            id,
            seller_id,
            currency,
            title,
            price
          )
        `)
        .eq('id', inquiryId)
        .eq('status', 'offer_accepted')
        .maybeSingle();
      const queryTime = Date.now() - queryStart;

      console.log(`   Query execution time: ${queryTime}ms`);
      console.log(`   Query error:`, inquiryError ? JSON.stringify(inquiryError, null, 2) : 'NONE');
      console.log(`   Query returned data:`, inquiry ? 'YES' : 'NO');

      if (inquiryError) {
        console.error(`\n❌ [${requestId}] STEP 2 ERROR: Database error fetching inquiry:`, {
          message: inquiryError.message,
          code: inquiryError.code,
          details: inquiryError.details,
          hint: inquiryError.hint,
          fullError: JSON.stringify(inquiryError, null, 2)
        });
        return res.status(500).json({
          error: 'Database error',
          message: 'Failed to fetch inquiry details: ' + inquiryError.message,
          debug: { requestId, queryTime, error: inquiryError }
        });
      }

      console.log(`\n📊 [${requestId}] STEP 2 RESULT: Query returned:`, {
        inquiryFound: !!inquiry,
        inquiryId: inquiry?.id || 'N/A',
        inquiryStatus: inquiry?.status || 'N/A',
        price_offering: inquiry?.price_offering ?? 'NULL/UNDEFINED',
        price_offering_type: typeof inquiry?.price_offering,
        listingId: inquiry?.listing_id || 'N/A',
        listingFound: !!inquiry?.listing,
        listingSellerId: inquiry?.listing?.seller_id || 'N/A',
        listingCurrency: inquiry?.listing?.currency || 'N/A',
        listingPrice: inquiry?.listing?.price ?? 'NULL/UNDEFINED',
        fullInquiryData: JSON.stringify(inquiry, null, 2)
      });

      if (!inquiry) {
        console.error(`\n❌ [${requestId}] STEP 2 VALIDATION FAILED: No accepted inquiry found`);
        console.error(`   Searched for inquiryId: ${inquiryId}`);
        console.error(`   Status filter: 'offer_accepted'`);
        
        // Try to find the inquiry with any status to see what's there
        const { data: anyStatusInquiry, error: anyStatusError } = await supabase
          .from('marketplace_inquiries')
          .select('id, status, price_offering, listing_id')
          .eq('id', inquiryId)
          .maybeSingle();
        
        console.error(`   Inquiry with any status:`, anyStatusInquiry ? {
          id: anyStatusInquiry.id,
          status: anyStatusInquiry.status,
          price_offering: anyStatusInquiry.price_offering,
          listing_id: anyStatusInquiry.listing_id
        } : 'NOT FOUND');
        
        return res.status(400).json({
          error: 'No accepted inquiry',
          message: `No accepted inquiry found. The offer must be accepted before payment.${anyStatusInquiry ? ` Current status: ${anyStatusInquiry.status}` : ' Inquiry not found.'}`,
          debug: { 
            requestId, 
            inquiryId, 
            step: 'STEP_2_INQUIRY_NOT_FOUND',
            foundWithAnyStatus: !!anyStatusInquiry, 
            actualStatus: anyStatusInquiry?.status,
            price_offering: anyStatusInquiry?.price_offering,
            listing_id: anyStatusInquiry?.listing_id,
            queryError: anyStatusError
          }
        });
      }

      if (!inquiry.listing) {
        console.error(`\n❌ [${requestId}] STEP 2 VALIDATION FAILED: Inquiry found but listing is missing`);
        console.error(`   Inquiry ID: ${inquiry.id}`);
        console.error(`   Listing ID from inquiry: ${inquiry.listing_id}`);
        return res.status(400).json({
          error: 'Listing not found',
          message: 'The listing associated with this inquiry could not be found.',
          debug: { requestId, inquiryId: inquiry.id, listingId: inquiry.listing_id }
        });
      }

      console.log(`\n✅ [${requestId}] STEP 3: Inquiry data retrieved successfully:`, {
        inquiryId: inquiry.id,
        listingId: inquiry.listing_id,
        sellerId: inquiry.listing.seller_id,
        price_offering_RAW: inquiry.price_offering,
        price_offering_TYPE: typeof inquiry.price_offering,
        price_offering_IS_NULL: inquiry.price_offering === null,
        price_offering_IS_UNDEFINED: inquiry.price_offering === undefined,
        listing_price: inquiry.listing.price,
        listing_price_TYPE: typeof inquiry.listing.price,
        currency: inquiry.listing.currency,
        status: inquiry.status
      });

      // IMPORTANT: Always use price_offering from inquiry, NOT the listing price
      finalSellerId = inquiry.listing.seller_id;
      
      // Parse price_offering immediately (PostgreSQL numeric can come as string)
      const rawPriceOffering = inquiry.price_offering;
      console.log(`\n🔍 [${requestId}] STEP 4: Parsing price_offering:`, {
        rawValue: rawPriceOffering,
        rawType: typeof rawPriceOffering,
        rawStringified: String(rawPriceOffering),
        isNull: rawPriceOffering === null,
        isUndefined: rawPriceOffering === undefined,
        isString: typeof rawPriceOffering === 'string',
        isNumber: typeof rawPriceOffering === 'number'
      });
      
      let parsedPriceOffering;
      if (rawPriceOffering === null || rawPriceOffering === undefined) {
        parsedPriceOffering = NaN;
        console.error(`   ❌ Cannot parse: value is ${rawPriceOffering === null ? 'NULL' : 'UNDEFINED'}`);
      } else if (typeof rawPriceOffering === 'string') {
        parsedPriceOffering = parseFloat(rawPriceOffering);
        console.log(`   📝 Parsed as string using parseFloat: ${parsedPriceOffering}`);
      } else {
        parsedPriceOffering = Number(rawPriceOffering);
        console.log(`   📝 Parsed as ${typeof rawPriceOffering} using Number(): ${parsedPriceOffering}`);
      }
      
      console.log(`\n🔍 [${requestId}] STEP 4 RESULT: Parsing result:`, {
        raw: rawPriceOffering,
        parsed: parsedPriceOffering,
        isNaN: isNaN(parsedPriceOffering),
        isNull: rawPriceOffering === null,
        isUndefined: rawPriceOffering === undefined,
        isZero: parsedPriceOffering === 0,
        isLessThanZero: parsedPriceOffering < 0,
        isGreaterThanZero: parsedPriceOffering > 0,
        comparison: {
          '== 0': parsedPriceOffering == 0,
          '=== 0': parsedPriceOffering === 0,
          '<= 0': parsedPriceOffering <= 0,
          '> 0': parsedPriceOffering > 0
        }
      });

      // Validate price_offering before assigning
      if (rawPriceOffering === null || rawPriceOffering === undefined) {
        console.error(`\n❌ [${requestId}] STEP 4 VALIDATION FAILED: price_offering is null/undefined`);
        return res.status(400).json({
          error: 'Invalid price offering',
          message: `The accepted inquiry has no price offering set (value is ${rawPriceOffering === null ? 'NULL' : 'UNDEFINED'}). Please ensure the inquiry has a valid price_offering value.`,
          debug: { 
            requestId,
            step: 'STEP_4_PRICE_OFFERING_VALIDATION',
            inquiryId: inquiry.id,
            listingId: inquiry.listing_id,
            rawPriceOffering,
            parsedPriceOffering,
            inquiryStatus: inquiry.status,
            listingPrice: inquiry.listing.price,
            fullInquiryData: {
              id: inquiry.id,
              listing_id: inquiry.listing_id,
              price_offering: inquiry.price_offering,
              status: inquiry.status
            }
          }
        });
      }
      
      if (isNaN(parsedPriceOffering)) {
        console.error(`\n❌ [${requestId}] STEP 4 VALIDATION FAILED: price_offering is NaN after parsing`);
        return res.status(400).json({
          error: 'Invalid price offering',
          message: `The accepted inquiry has an invalid price offering that cannot be parsed as a number: ${rawPriceOffering}. Please ensure the inquiry has a valid numeric price_offering value.`,
          debug: { 
            requestId,
            step: 'STEP_4_PRICE_OFFERING_PARSING',
            inquiryId: inquiry.id,
            listingId: inquiry.listing_id,
            rawPriceOffering,
            rawPriceOfferingType: typeof rawPriceOffering,
            parsedPriceOffering,
            fullInquiryData: {
              id: inquiry.id,
              listing_id: inquiry.listing_id,
              price_offering: inquiry.price_offering,
              status: inquiry.status
            }
          }
        });
      }
      
      if (parsedPriceOffering <= 0) {
        console.error(`\n❌ [${requestId}] STEP 4 VALIDATION FAILED: price_offering is zero or negative`);
        return res.status(400).json({
          error: 'Invalid price offering',
          message: `The accepted inquiry has a price offering of ${parsedPriceOffering}, which must be greater than 0. Please ensure the inquiry has a valid price_offering value greater than 0.`,
          debug: { 
            requestId,
            step: 'STEP_4_PRICE_OFFERING_VALUE',
            inquiryId: inquiry.id,
            listingId: inquiry.listing_id,
            rawPriceOffering,
            parsedPriceOffering,
            isZero: parsedPriceOffering === 0,
            isNegative: parsedPriceOffering < 0,
            fullInquiryData: {
              id: inquiry.id,
              listing_id: inquiry.listing_id,
              price_offering: inquiry.price_offering,
              status: inquiry.status
            }
          }
        });
      }

      finalAmount = parsedPriceOffering; // Use parsed value
      finalListingId = inquiry.listing_id;
      finalCurrency = inquiry.listing.currency || currency;

      console.log(`\n✅ [${requestId}] STEP 4 SUCCESS: Using inquiry price_offering: ${finalAmount} (type: ${typeof finalAmount})`);
      console.log(`   Comparison - Listing price: ${inquiry.listing.price || 'N/A'} (NOT USED)`);
    }
    // If gigId is provided, fetch payment details from database (always use database for gigs)
    else if (gigId) {
      console.log(`🔍 [${requestId}] STEP 2: Fetching payment details from database for gig: ${gigId}`);
      console.log(`   Supabase URL: ${SUPABASE_URL}`);
      console.log(`   Query: SELECT id, musician_id, proposed_price, status FROM applications WHERE gig_id = '${gigId}' AND status = 'accepted'`);
      
      const queryStart = Date.now();
      const { data: application, error: appError } = await supabase
        .from('applications')
        .select('id, musician_id, proposed_price, status')
        .eq('gig_id', gigId)
        .eq('status', 'accepted')
        .limit(1)
        .maybeSingle();
      const queryTime = Date.now() - queryStart;

      console.log(`   Query time: ${queryTime}ms`);

      if (appError) {
        console.error(`❌ [${requestId}] Error fetching application:`, {
          message: appError.message,
          code: appError.code,
          details: appError.details,
          hint: appError.hint
        });
        return res.status(500).json({
          error: 'Database error',
          message: 'Failed to fetch application details: ' + appError.message,
          debug: { requestId, queryTime, error: appError }
        });
      }

      console.log(`   Query result:`, {
        found: !!application,
        data: application
      });

      if (!application) {
        console.error(`❌ [${requestId}] No accepted application found for gig: ${gigId}`);
        
        // Check if there are any applications at all
        const { data: allApps, error: checkError } = await supabase
          .from('applications')
          .select('id, status, proposed_price')
          .eq('gig_id', gigId);
        
        console.log(`   All applications for this gig:`, {
          count: allApps?.length || 0,
          apps: allApps
        });
        
        return res.status(400).json({
          error: 'No accepted application',
          message: 'No accepted application found for this gig. Please accept an application first.',
          debug: { requestId, allApplications: allApps }
        });
      }

      console.log(`✅ [${requestId}] STEP 2 RESULT: Found application:`, {
        id: application.id,
        musician_id: application.musician_id,
        proposed_price_RAW: application.proposed_price,
        proposed_price_TYPE: typeof application.proposed_price,
        proposed_price_IS_NULL: application.proposed_price === null,
        proposed_price_IS_UNDEFINED: application.proposed_price === undefined,
        status: application.status
      });

      finalSellerId = application.musician_id;
      
      // Parse proposed_price immediately (PostgreSQL numeric can come as string)
      const rawProposedPrice = application.proposed_price;
      console.log(`\n🔍 [${requestId}] STEP 3: Parsing proposed_price:`, {
        rawValue: rawProposedPrice,
        rawType: typeof rawProposedPrice,
        rawStringified: String(rawProposedPrice),
        isNull: rawProposedPrice === null,
        isUndefined: rawProposedPrice === undefined,
        isString: typeof rawProposedPrice === 'string',
        isNumber: typeof rawProposedPrice === 'number'
      });
      
      let parsedProposedPrice;
      if (rawProposedPrice === null || rawProposedPrice === undefined) {
        parsedProposedPrice = NaN;
        console.error(`   ❌ Cannot parse: value is ${rawProposedPrice === null ? 'NULL' : 'UNDEFINED'}`);
      } else if (typeof rawProposedPrice === 'string') {
        parsedProposedPrice = parseFloat(rawProposedPrice);
        console.log(`   📝 Parsed as string using parseFloat: ${parsedProposedPrice}`);
      } else {
        parsedProposedPrice = Number(rawProposedPrice);
        console.log(`   📝 Parsed as ${typeof rawProposedPrice} using Number(): ${parsedProposedPrice}`);
      }
      
      console.log(`\n🔍 [${requestId}] STEP 3 RESULT: Parsing result:`, {
        raw: rawProposedPrice,
        parsed: parsedProposedPrice,
        isNaN: isNaN(parsedProposedPrice),
        isNull: rawProposedPrice === null,
        isUndefined: rawProposedPrice === undefined,
        isZero: parsedProposedPrice === 0,
        isLessThanZero: parsedProposedPrice < 0,
        isGreaterThanZero: parsedProposedPrice > 0
      });

      // Validate proposed_price before assigning
      if (rawProposedPrice === null || rawProposedPrice === undefined) {
        console.error(`\n❌ [${requestId}] STEP 3 VALIDATION FAILED: proposed_price is null/undefined`);
        return res.status(400).json({
          error: 'No price set',
          message: `The accepted application does not have a proposed price set (value is ${rawProposedPrice === null ? 'NULL' : 'UNDEFINED'}). Please set a price first.`,
          debug: { 
            requestId,
            step: 'STEP_3_PROPOSED_PRICE_VALIDATION',
            applicationId: application.id,
            rawProposedPrice,
            parsedProposedPrice,
            applicationStatus: application.status
          }
        });
      }
      
      if (isNaN(parsedProposedPrice)) {
        console.error(`\n❌ [${requestId}] STEP 3 VALIDATION FAILED: proposed_price is NaN after parsing`);
        return res.status(400).json({
          error: 'Invalid price',
          message: `The accepted application has an invalid proposed price that cannot be parsed as a number: ${rawProposedPrice}. Please ensure the application has a valid numeric proposed_price value.`,
          debug: { 
            requestId,
            step: 'STEP_3_PROPOSED_PRICE_PARSING',
            applicationId: application.id,
            rawProposedPrice,
            rawProposedPriceType: typeof rawProposedPrice,
            parsedProposedPrice
          }
        });
      }
      
      if (parsedProposedPrice <= 0) {
        console.error(`\n❌ [${requestId}] STEP 3 VALIDATION FAILED: proposed_price is zero or negative`);
        return res.status(400).json({
          error: 'Invalid price',
          message: `The accepted application has a proposed price of ${parsedProposedPrice}, which must be greater than 0. Please ensure the application has a valid proposed_price value greater than 0.`,
          debug: { 
            requestId,
            step: 'STEP_3_PROPOSED_PRICE_VALUE',
            applicationId: application.id,
            rawProposedPrice,
            parsedProposedPrice,
            isZero: parsedProposedPrice === 0,
            isNegative: parsedProposedPrice < 0
          }
        });
      }

      finalAmount = parsedProposedPrice; // Use parsed value
      console.log(`\n✅ [${requestId}] STEP 3 SUCCESS: Using application proposed_price: ${finalAmount} (type: ${typeof finalAmount})`);
    }

    // Parse and validate amount (handle string/number from database)
    console.log(`\n🔍 [${requestId}] STEP 5: Final amount parsing and validation:`, {
      finalAmount_BEFORE_PARSE: finalAmount,
      finalAmount_TYPE: typeof finalAmount,
      finalAmount_IS_NULL: finalAmount === null,
      finalAmount_IS_UNDEFINED: finalAmount === undefined
    });
    
    parsedAmount = typeof finalAmount === 'string' ? parseFloat(finalAmount) : Number(finalAmount);
    
    console.log(`\n💰 [${requestId}] STEP 5 RESULT: Amount parsing result:`, {
      original: finalAmount,
      originalType: typeof finalAmount,
      parsed: parsedAmount,
      parsedType: typeof parsedAmount,
      isNaN: isNaN(parsedAmount),
      isNull: finalAmount === null,
      isUndefined: finalAmount === undefined,
      isZero: parsedAmount === 0,
      isLessThanZero: parsedAmount < 0,
      isGreaterThanZero: parsedAmount > 0,
      validationChecks: {
        '!finalAmount': !finalAmount,
        'isNaN(parsedAmount)': isNaN(parsedAmount),
        'parsedAmount <= 0': parsedAmount <= 0,
        'ALL_FAIL': !finalAmount || isNaN(parsedAmount) || parsedAmount <= 0
      }
    });
    
    // Validate required fields
    if (!finalAmount || isNaN(parsedAmount) || parsedAmount <= 0) {
      console.error(`\n❌ [${requestId}] STEP 5 VALIDATION FAILED: Invalid amount detected`);
      console.error(`   Error details:`, {
        '!finalAmount': !finalAmount,
        'isNaN(parsedAmount)': isNaN(parsedAmount),
        'parsedAmount <= 0': parsedAmount <= 0,
        original: finalAmount,
        originalType: typeof finalAmount,
        parsed: parsedAmount,
        parsedType: typeof parsedAmount
      });
      
      // Build comprehensive debug info
      const debugInfo = {
        requestId,
        step: 'STEP_5_FINAL_VALIDATION',
        finalAmount,
        finalAmountType: typeof finalAmount,
        finalAmountIsNull: finalAmount === null,
        finalAmountIsUndefined: finalAmount === undefined,
        parsedAmount,
        parsedAmountType: typeof parsedAmount,
        isNaN: isNaN(parsedAmount),
        isZeroOrLess: parsedAmount <= 0,
        validationChecks: {
          '!finalAmount': !finalAmount,
          'isNaN(parsedAmount)': isNaN(parsedAmount),
          'parsedAmount <= 0': parsedAmount <= 0
        },
        requestParams: {
          gigId,
          inquiryId,
          listingId,
          sellerId,
          amount,
          currency
        }
      };
      
      // If inquiryId was provided, add inquiry-specific debug info
      if (inquiryId) {
        debugInfo.inquiryId = inquiryId;
        debugInfo.note = 'Inquiry was fetched but price_offering may be null/undefined/0';
      }
      
      return res.status(400).json({ 
        error: 'Invalid amount',
        message: 'Amount must be greater than 0',
        debug: debugInfo
      });
    }
    
    // Validate minimum amount based on currency
    const minimumAmounts = {
      'USD': 0.50,
      'EUR': 1.00,
      'GBP': 0.60,
      'AUD': 1.00,
      'CAD': 1.00,
      'JPY': 100,
      'INR': 50,
      'SGD': 1.00,
      'HKD': 8.00,
      'BRL': 4.00,
      'MXN': 20,
      'NZD': 1.00,
      'SEK': 10.5,
      'NOK': 10.6,
      'DKK': 5.00,
      'CHF': 1.00,
      'PLN': 4.00,
      'CZK': 30.00,
      'HUF': 350,
      'THB': 25,
      'MYR': 4,
      'PHP': 50,
      'IDR': 20000,
      'KRW': 1500,
      'ZAR': 20,
      'ILS': 3,
      'AED': 4.00,
      'SAR': 3.00,
      'QAR': 3.00,
      'RUB': 100,
      'TRY': 50,
      'CNY': 5,
      'TWD': 30,
      'VND': 25000,
      'ARS': 1000,
      'CLP': 1000,
      'COP': 4000,
      'PEN': 3,
      'UYU': 50,
      'BOB': 5,
      'PYG': 10000,
      'NPR': 150,
      'LKR': 300,
      'BDT': 100,
      'PKR': 300,
      'EGP': 50,
      'NGN': 2000,
      'KES': 100,
      'TZS': 3000,
      'UGX': 3000,
      'GHS': 10,
      'ZMW': 30,
      'MUR': 50,
      'MAD': 10,
      'DZD': 100,
      'TND': 3,
      'XOF': 500,
      'XAF': 500,
      'MGA': 4000,
      'MZN': 50,
      'ETB': 100,
      'RWF': 1500,
      'BIF': 3000,
      'GNF': 10000,
      'MWK': 2000,
      'SLL': 20,
      'LRD': 200,
      'XPF': 100,
      'FJD': 2,
      'TOP': 2,
      'WST': 2,
      'VUV': 100,
      'SBD': 10,
      'PGK': 4,
      'KWD': 1,
      'BHD': 1,
      'OMR': 1,
      'JOD': 1,
      'LBP': 100000,
      'IQD': 1000,
      'YER': 200,
      'SYP': 500,
      'SDG': 50,
      'SSP': 100,
      'LYD': 1,
      'MRO': 20000,
      'MRU': 200,
      'GMD': 100,
      'SHP': 0.60,
      'FKP': 0.60,
      'GIP': 0.60,
      'IMP': 0.60,
      'JEP': 0.60,
      'KGS': 100,
      'LAK': 20000,
      'LSL': 20,
      'MDL': 20,
      'MNT': 4000,
      'NAD': 20,
      'NIO': 50,
      'PAB': 1,
      'RSD': 100,
      'SCR': 15,
      'SLE': 20,
      'SOS': 750,
      'SRD': 50,
      'SZL': 20,
      'TJS': 15,
      'TMT': 15,
      'TTD': 5,
      'UAH': 50,
      'UZS': 15000,
      'VES': 10,
    };
    
    const currencyUpper = (finalCurrency || 'USD').toUpperCase();
    const minimumAmount = minimumAmounts[currencyUpper] || minimumAmounts['USD']; // Default to USD minimum if currency not found
    
    if (parsedAmount < minimumAmount) {
      console.error(`\n❌ [${requestId}] STEP 5 VALIDATION FAILED: Amount below minimum for ${currencyUpper}`);
      return res.status(400).json({
        error: 'Amount too low',
        message: `Minimum payment amount for ${currencyUpper} is ${currencyUpper === 'USD' ? '$' : ''}${minimumAmount}${currencyUpper !== 'USD' ? ' ' + currencyUpper : ''}. Please increase the amount and try again.`,
        debug: {
          requestId,
          step: 'STEP_5_MINIMUM_AMOUNT_VALIDATION',
          parsedAmount,
          currency: currencyUpper,
          minimumAmount,
          minimumAmounts
        }
      });
    }
    
    console.log(`\n✅ [${requestId}] STEP 5 SUCCESS: Amount validated successfully: ${parsedAmount} ${currencyUpper} (minimum: ${minimumAmount})`);
    
    if (!finalSellerId) {
      console.error('❌ Missing seller ID');
      return res.status(400).json({ 
        error: 'Missing seller ID',
        message: 'sellerId is required' 
      });
    }

    console.log('✅ Payment details validated:', {
      gigId,
      inquiryId,
      listingId: finalListingId || listingId,
      sellerId: finalSellerId,
      amount: parsedAmount,
      currency: finalCurrency
    });

    // Convert amount to cents (Stripe uses smallest currency unit)
    const amountInCents = Math.round(parsedAmount * 100);

    // Calculate platform fee (1% commission)
    const platformFee = Math.round(amountInCents * 0.01);
    const amountAfterFee = amountInCents - platformFee;

    // Fetch seller's Stripe Connect account ID if available
    let sellerStripeAccountId = null;
    if (finalSellerId) {
      try {
        const { data: sellerProfile, error: sellerError } = await supabase
          .from('profiles')
          .select('stripe_connect_account_id, stripe_connect_onboarding_complete')
          .eq('id', finalSellerId)
          .single();

        if (!sellerError && sellerProfile?.stripe_connect_account_id && sellerProfile?.stripe_connect_onboarding_complete) {
          sellerStripeAccountId = sellerProfile.stripe_connect_account_id;
          console.log(`   ✅ Found Stripe Connect account for seller: ${sellerStripeAccountId}`);
        } else {
          console.log(`   ⚠️ Seller ${finalSellerId} does not have a connected Stripe account yet`);
        }
      } catch (err) {
        console.log(`   Note: Could not fetch seller Stripe account: ${err.message}`);
      }
    }

    // Build line items
    const lineItems = [{
      price_data: {
        currency: finalCurrency.toLowerCase(),
        product_data: {
          name: gigId ? 'Gig Payment' : 'Marketplace Purchase',
          description: gigId 
            ? `Payment for gig ${gigId}` 
            : inquiryId 
              ? `Payment for marketplace inquiry ${inquiryId}`
              : `Payment for listing ${finalListingId || listingId}`,
        },
        unit_amount: amountInCents,
      },
      quantity: 1,
    }];

    // Get origin from request headers or use default
    const origin = req.headers.origin || req.headers.referer?.split('/').slice(0, 3).join('/') || 'http://localhost:3000';
    
    // Fetch listing title if this is a marketplace payment (for receipt generation)
    let listingTitle = null;
    if (inquiryId && (finalListingId || listingId)) {
      try {
        const { data: listing } = await supabase
          .from('marketplace_listings')
          .select('title')
          .eq('id', finalListingId || listingId)
          .single();
        listingTitle = listing?.title || null;
      } catch (err) {
        console.log(`   Note: Could not fetch listing title: ${err.message}`);
      }
    }
    
    // Create checkout session
    const sessionConfig = {
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: `${origin}/profile/receipts?payment_success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${gigId ? `/gigs/${gigId}` : finalListingId || listingId ? `/marketplace/${finalListingId || listingId}` : '/'}`,
      metadata: {
        gigId: gigId || '',
        inquiryId: inquiryId || '',
        listingId: finalListingId || listingId || '',
        sellerId: finalSellerId,
        amount: parsedAmount.toString(),
        currency: finalCurrency,
        listingTitle: listingTitle || '',
      },
    };

    // Use Stripe Connect if seller has a connected account
    if (sellerStripeAccountId) {
      console.log(`   💰 Using Stripe Connect - transferring to seller's account: ${sellerStripeAccountId}`);
      sessionConfig.payment_intent_data = {
        metadata: {
          gigId: gigId || '',
          inquiryId: inquiryId || '',
          listingId: finalListingId || listingId || '',
          sellerId: finalSellerId,
        },
        application_fee_amount: platformFee, // Platform takes 1% fee
        transfer_data: {
          destination: sellerStripeAccountId, // Payment goes directly to seller
        },
      };
      console.log(`   ✅ Stripe Connect configured: ${platformFee} cents fee, ${amountAfterFee} cents to seller`);
    } else {
      console.log(`   ⚠️ Stripe Connect not available - payment will go to platform account`);
      console.log(`   Note: Seller needs to complete Stripe Connect onboarding to receive direct payments`);
    }

    console.log(`💳 [${requestId}] Creating Stripe checkout session...`);
    console.log(`   Config:`, JSON.stringify({
      ...sessionConfig,
      line_items: sessionConfig.line_items.map(item => ({
        ...item,
        price_data: {
          ...item.price_data,
          unit_amount: item.price_data.unit_amount
        }
      }))
    }, null, 2));

    const stripeStart = Date.now();
    const session = await stripe.checkout.sessions.create(sessionConfig);
    const stripeTime = Date.now() - stripeStart;

    console.log(`✅ [${requestId}] Stripe session created:`, {
      sessionId: session.id,
      url: session.url,
      time: `${stripeTime}ms`
    });
    console.log(`${'='.repeat(60)}\n`);

    // Return both session ID and URL for compatibility
    res.json({ 
      id: session.id,
      url: session.url 
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Error creating checkout session:`, {
      name: error.name,
      message: error.message,
      type: error.type,
      code: error.code,
      stack: error.stack
    });
    console.log(`${'='.repeat(60)}\n`);
    
    res.status(500).json({ 
      error: 'Failed to create checkout session',
      message: error.message,
      debug: { requestId, errorType: error.name }
    });
  }
});

// Create tip session endpoint
app.post('/create-tip-session', async (req, res) => {
  const requestId = Date.now().toString(36);
  console.log(`\n${'='.repeat(60)}`);
  console.log(`💰 [${requestId}] Received tip request`);
  console.log(`   Headers:`, req.headers);
  console.log(`   Body:`, JSON.stringify(req.body, null, 2));
  console.log(`   Method: ${req.method}`);
  console.log(`   URL: ${req.url}`);
  
  try {
    const { musicianId, amount, comment, currency = 'USD' } = req.body;
    
    console.log(`🔍 [${requestId}] Extracted parameters:`, {
      musicianId,
      amount,
      comment: comment ? 'provided' : 'not provided',
      currency
    });

    // Validate required fields
    if (!musicianId) {
      console.error(`❌ [${requestId}] Missing musician ID`);
      return res.status(400).json({ 
        error: 'Missing musician ID',
        message: 'musicianId is required' 
      });
    }

    // Parse and validate amount
    const parsedAmount = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
    
    console.log('💰 Amount details:', {
      original: amount,
      type: typeof amount,
      parsed: parsedAmount,
      isNaN: isNaN(parsedAmount)
    });
    
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      console.error('❌ Invalid amount:', { 
        original: amount, 
        type: typeof amount, 
        parsed: parsedAmount 
      });
      return res.status(400).json({ 
        error: 'Invalid amount',
        message: 'Amount must be greater than 0' 
      });
    }

    if (parsedAmount < 0.50) {
      console.error('❌ Amount too low:', { parsed: parsedAmount });
      return res.status(400).json({ 
        error: 'Amount too low',
        message: 'Minimum tip amount is $0.50' 
      });
    }

    console.log('✅ Tip details validated:', {
      musicianId,
      amount: parsedAmount,
      currency,
      hasComment: !!comment
    });

    // Convert amount to cents (Stripe uses smallest currency unit)
    const amountInCents = Math.round(parsedAmount * 100);

    // Calculate platform fee (1% commission)
    const platformFee = Math.round(amountInCents * 0.01);
    const amountAfterFee = amountInCents - platformFee;

    // Build line items
    const lineItems = [{
      price_data: {
        currency: currency.toLowerCase(),
        product_data: {
          name: 'Virtual Tip',
          description: comment 
            ? `Tip for musician with message: ${comment.substring(0, 100)}${comment.length > 100 ? '...' : ''}`
            : 'Virtual tip for musician',
        },
        unit_amount: amountInCents,
      },
      quantity: 1,
    }];

    // Get origin from request headers or use default
    const origin = req.headers.origin || req.headers.referer?.split('/').slice(0, 3).join('/') || 'http://localhost:3000';
    
    // Create checkout session
    const sessionConfig = {
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: `${origin}/profile/receipts?payment_success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/musician/${musicianId}`,
      metadata: {
        type: 'tip',
        musicianId: musicianId,
        amount: parsedAmount.toString(),
        currency: currency,
        comment: comment || '',
      },
    };

    console.log(`💳 [${requestId}] Creating Stripe checkout session for tip...`);
    console.log(`   Config:`, JSON.stringify({
      ...sessionConfig,
      line_items: sessionConfig.line_items.map(item => ({
        ...item,
        price_data: {
          ...item.price_data,
          unit_amount: item.price_data.unit_amount
        }
      }))
    }, null, 2));

    const stripeStart = Date.now();
    const session = await stripe.checkout.sessions.create(sessionConfig);
    const stripeTime = Date.now() - stripeStart;

    console.log(`✅ [${requestId}] Stripe tip session created:`, {
      sessionId: session.id,
      url: session.url,
      time: `${stripeTime}ms`
    });
    console.log(`${'='.repeat(60)}\n`);

    // Return both session ID and URL for compatibility
    res.json({ 
      id: session.id,
      url: session.url 
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Error creating tip session:`, {
      name: error.name,
      message: error.message,
      type: error.type,
      code: error.code,
      stack: error.stack
    });
    console.log(`${'='.repeat(60)}\n`);
    
    res.status(500).json({ 
      error: 'Failed to create tip session',
      message: error.message,
      debug: { requestId, errorType: error.name }
    });
  }
});

// Stripe webhook endpoint for payment completion
// Note: For production, you should verify the webhook signature
// For now, we'll accept webhook events (you can add signature verification later)
app.post('/webhook', express.json(), async (req, res) => {
  const requestId = Date.now().toString(36);
  
  // Stripe sends webhook events, but for development we can also accept direct calls
  // In production, use: express.raw({ type: 'application/json' }) and verify signature
  let event = req.body;
  let session = null;
  
  // If it's a direct call (for testing), wrap it in event format
  if (event.type && event.data && event.data.object) {
    // Already in Stripe event format
    session = event.data.object;
  } else if (event.sessionId || event.id) {
    // Direct session ID - retrieve from Stripe
    const sessionId = event.sessionId || event.id;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['payment_intent', 'customer']
      });
      event = {
        type: 'checkout.session.completed',
        data: { object: session }
      };
    } catch (err) {
      console.error(`❌ [${requestId}] Error retrieving session:`, err);
      return res.status(400).json({ error: 'Invalid session', message: err.message });
    }
  } else {
    return res.status(400).json({ error: 'Invalid webhook payload - need sessionId or event' });
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`🔔 [${requestId}] Webhook event received:`, event.type);

  // Handle the event
  if (event.type === 'checkout.session.completed' || session) {
    if (!session) {
      session = event.data.object;
    }
    console.log(`\n✅ [${requestId}] Checkout session completed:`, {
      sessionId: session.id,
      paymentStatus: session.payment_status,
      metadata: session.metadata
    });

    try {
      const metadata = session.metadata || {};
      const { gigId, inquiryId, listingId, sellerId, amount, currency, type } = metadata;
      
      // Get payment intent to get the actual payment details
      let paymentIntentId = null;
      let paymentIntent = null;
      if (session.payment_intent) {
        paymentIntent = typeof session.payment_intent === 'string'
          ? await stripe.paymentIntents.retrieve(session.payment_intent)
          : session.payment_intent;
        paymentIntentId = paymentIntent.id;
        console.log(`   Payment Intent ID: ${paymentIntentId}`);
        if (paymentIntent.transfer_data) {
          console.log(`   ✅ Stripe Connect payment - destination: ${paymentIntent.transfer_data.destination}`);
        }
      }

      const paymentAmount = parseFloat(amount || (session.amount_total ? session.amount_total / 100 : 0));
      const paymentCurrency = currency || (session.currency ? session.currency.toUpperCase() : 'USD');

      // Determine buyer and seller IDs
      let buyerId = null;
      let finalSellerId = sellerId;
      let listingTitle = null;

      // For marketplace payments, fetch buyer from inquiry
      if (inquiryId) {
        console.log(`   🔍 [${requestId}] Fetching inquiry details for: ${inquiryId}`);
        const { data: inquiry, error: inquiryError } = await supabase
          .from('marketplace_inquiries')
          .select(`
            buyer_id,
            listing_id,
            price_offering,
            listing:marketplace_listings!marketplace_inquiries_listing_id_fkey(
              id,
              title,
              seller_id
            )
          `)
          .eq('id', inquiryId)
          .single();

        if (inquiryError) {
          console.error(`❌ [${requestId}] Error fetching inquiry:`, inquiryError);
        } else if (inquiry) {
          buyerId = inquiry.buyer_id;
          finalSellerId = inquiry.listing?.seller_id || sellerId;
          listingTitle = inquiry.listing?.title;
          console.log(`   ✅ [${requestId}] Inquiry found:`, {
            buyerId,
            sellerId: finalSellerId,
            listingTitle
          });
          
          // Update inquiry status to payment_sent
          const { error: updateError } = await supabase
            .from('marketplace_inquiries')
            .update({ status: 'payment_sent' })
            .eq('id', inquiryId);

          if (updateError) {
            console.error(`❌ [${requestId}] Error updating inquiry status:`, updateError);
          } else {
            console.log(`✅ [${requestId}] Inquiry status updated to payment_sent`);
          }
        }
      } else if (gigId) {
        // For gig payments, fetch buyer from gig (venue owner) and seller from accepted application (musician)
        console.log(`   🔍 [${requestId}] Fetching gig details for: ${gigId}`);
        const { data: gig, error: gigError } = await supabase
          .from('gigs')
          .select('venue_id, venues!gigs_venue_id_fkey(owner_id)')
          .eq('id', gigId)
          .single();

        if (gigError) {
          console.error(`❌ [${requestId}] Error fetching gig:`, gigError);
        } else if (gig) {
          buyerId = gig.venues?.owner_id;
          console.log(`   ✅ [${requestId}] Gig found, buyer (venue owner) ID: ${buyerId}`);
          
          // Fetch the accepted application to get the musician (seller)
          console.log(`   🔍 [${requestId}] Fetching accepted application for gig: ${gigId}`);
          const { data: application, error: appError } = await supabase
            .from('applications')
            .select('musician_id, proposed_price')
            .eq('gig_id', gigId)
            .eq('status', 'accepted')
            .limit(1)
            .maybeSingle();

          if (appError) {
            console.error(`❌ [${requestId}] Error fetching application:`, appError);
          } else if (application) {
            finalSellerId = application.musician_id;
            console.log(`   ✅ [${requestId}] Application found, seller (musician) ID: ${finalSellerId}`);
          } else {
            console.error(`❌ [${requestId}] No accepted application found for gig: ${gigId}`);
          }
        }
      } else if (type === 'tip') {
        // For tips, try to get customer email from session and match to user
        if (session.customer_email) {
          console.log(`   🔍 [${requestId}] Tip payment - customer email: ${session.customer_email}`);
          const { data: profile } = await supabase
            .from('profiles')
            .select('id')
            .eq('email', session.customer_email)
            .single();
          if (profile) {
            buyerId = profile.id;
            finalSellerId = metadata.musicianId;
          }
        }
      }

      if (!buyerId || !finalSellerId) {
        console.error(`❌ [${requestId}] Missing buyer or seller ID:`, {
          buyerId,
          sellerId: finalSellerId,
          metadata,
          sessionId: session.id
        });
        return res.json({ received: true, error: 'Missing buyer or seller ID', debug: { buyerId, sellerId: finalSellerId } });
      }

      // Check if this was a Stripe Connect payment (payment went directly to seller)
      // With Stripe Connect destination charges, the transfer happens automatically
      const isStripeConnect = paymentIntent?.transfer_data?.destination ? true : false;
      
      // Create payment record for buyer (payer) - shows as "sent" payment
      const buyerPayment = {
        payer_id: buyerId,
        payee_id: finalSellerId,
        amount: paymentAmount,
        currency: paymentCurrency,
        status: 'completed',
        stripe_payment_intent_id: paymentIntentId,
        gig_id: gigId || null,
        metadata: {
          listingId: listingId || null,
          inquiryId: inquiryId || null,
          listingTitle: listingTitle || null,
          type: type || (gigId ? 'gig' : inquiryId ? 'marketplace' : 'tip'),
          stripeConnect: isStripeConnect,
          transferDestination: paymentIntent?.transfer_data?.destination || null
        }
      };

      console.log(`\n💰 [${requestId}] Creating payment record for buyer:`, buyerPayment);

      const { data: buyerPaymentRecord, error: buyerError } = await supabase
        .from('payments')
        .insert([buyerPayment])
        .select()
        .single();

      if (buyerError) {
        console.error(`❌ [${requestId}] Error creating buyer payment record:`, buyerError);
      } else {
        console.log(`✅ [${requestId}] Buyer payment record created:`, buyerPaymentRecord.id);
      }

      // Create payment record for seller (payee) - shows as "received" payment
      const sellerPayment = {
        payer_id: buyerId,
        payee_id: finalSellerId,
        amount: paymentAmount,
        currency: paymentCurrency,
        status: 'completed',
        stripe_payment_intent_id: paymentIntentId,
        gig_id: gigId || null,
        metadata: {
          listingId: listingId || null,
          inquiryId: inquiryId || null,
          listingTitle: listingTitle || null,
          type: type || (gigId ? 'gig' : inquiryId ? 'marketplace' : 'tip'),
          stripeConnect: isStripeConnect,
          transferDestination: paymentIntent?.transfer_data?.destination || null
        }
      };

      console.log(`\n💰 [${requestId}] Creating payment record for seller:`, sellerPayment);

      const { data: sellerPaymentRecord, error: sellerError } = await supabase
        .from('payments')
        .insert([sellerPayment])
        .select()
        .single();

      if (sellerError) {
        console.error(`❌ [${requestId}] Error creating seller payment record:`, sellerError);
      } else {
        console.log(`✅ [${requestId}] Seller payment record created:`, sellerPaymentRecord.id);
      }

      console.log(`${'='.repeat(60)}\n`);

      res.json({ 
        received: true, 
        buyerPaymentId: buyerPaymentRecord?.id, 
        sellerPaymentId: sellerPaymentRecord?.id 
      });
    } catch (error) {
      console.error(`❌ [${requestId}] Error processing webhook:`, error);
      res.status(500).json({ error: error.message });
    }
  } else {
    console.log(`\n⚠️ [${requestId}] Unhandled event type: ${event.type}`);
    res.json({ received: true });
  }
});

// Stripe Connect: Create account link for onboarding
app.post('/create-connect-account', async (req, res) => {
  const requestId = Date.now().toString(36);
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🔗 [${requestId}] Creating Stripe Connect account`);
  
  try {
    const { userId, email, returnUrl, refreshUrl } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Check if user already has a connected account
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('stripe_connect_account_id, stripe_connect_onboarding_complete')
      .eq('id', userId)
      .single();

    if (profileError) {
      console.error(`❌ [${requestId}] Error fetching profile:`, profileError);
      return res.status(500).json({ error: 'Database error', message: profileError.message });
    }

    let accountId = profile?.stripe_connect_account_id;

    // Create Stripe Connect account if it doesn't exist
    if (!accountId) {
      console.log(`   Creating new Stripe Connect account for user: ${userId}`);
      
      const account = await stripe.accounts.create({
        type: 'express', // Express accounts are easiest for users
        country: 'US', // You may want to detect this from user profile
        email: email || profile?.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: {
          userId: userId,
        },
      });

      accountId = account.id;
      console.log(`   ✅ Created Stripe Connect account: ${accountId}`);

      // Save account ID to database
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ stripe_connect_account_id: accountId })
        .eq('id', userId);

      if (updateError) {
        console.error(`❌ [${requestId}] Error saving account ID:`, updateError);
        return res.status(500).json({ error: 'Database error', message: updateError.message });
      }
    } else {
      console.log(`   Using existing Stripe Connect account: ${accountId}`);
    }

    // Get origin from request headers or use default
    const origin = req.headers.origin || req.headers.referer?.split('/').slice(0, 3).join('/') || 'http://localhost:3000';
    const defaultReturnUrl = `${origin}/settings?stripe_connect=success`;
    const defaultRefreshUrl = `${origin}/settings?stripe_connect=refresh`;

    // Create account link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: refreshUrl || defaultRefreshUrl,
      return_url: returnUrl || defaultReturnUrl,
      type: 'account_onboarding',
    });

    console.log(`   ✅ Created account link: ${accountLink.url}`);

    // Save onboarding URL to database (optional, for reference)
    await supabase
      .from('profiles')
      .update({ stripe_connect_onboarding_url: accountLink.url })
      .eq('id', userId);

    res.json({
      accountId,
      onboardingUrl: accountLink.url,
      expiresAt: accountLink.expires_at,
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Error creating Connect account:`, error);
    res.status(500).json({
      error: 'Failed to create Connect account',
      message: error.message,
    });
  }
});

// Stripe Connect: Get account status
app.get('/connect-account-status/:userId', async (req, res) => {
  const requestId = Date.now().toString(36);
  const { userId } = req.params;
  
  try {
    // Get account ID from database
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('stripe_connect_account_id, stripe_connect_onboarding_complete')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    if (!profile.stripe_connect_account_id) {
      return res.json({
        connected: false,
        accountId: null,
        onboardingComplete: false,
      });
    }

    // Get account details from Stripe
    const account = await stripe.accounts.retrieve(profile.stripe_connect_account_id);

    // Check if onboarding is complete
    const onboardingComplete = account.details_submitted && account.charges_enabled;

    // Update database if status changed
    if (onboardingComplete !== profile.stripe_connect_onboarding_complete) {
      await supabase
        .from('profiles')
        .update({ stripe_connect_onboarding_complete: onboardingComplete })
        .eq('id', userId);
    }

    res.json({
      connected: true,
      accountId: profile.stripe_connect_account_id,
      onboardingComplete,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      email: account.email,
      country: account.country,
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Error getting account status:`, error);
    res.status(500).json({
      error: 'Failed to get account status',
      message: error.message,
    });
  }
});

// Video upload endpoint for api.video
app.post('/api/videos/upload', upload.single('video'), async (req, res) => {
  const requestId = Date.now().toString(36);
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📥 [${requestId}] Received video upload request`);
  console.log(`   Timestamp: ${new Date().toISOString()}`);
  console.log(`   Method: ${req.method}`);
  console.log(`   URL: ${req.url}`);
  console.log(`   Headers:`, JSON.stringify(req.headers, null, 2));
  console.log(`   Body keys:`, Object.keys(req.body || {}));
  console.log(`   File:`, req.file ? { name: req.file.originalname, size: req.file.size } : 'No file');
  
  try {
    const { title, description, musicianId } = req.body;
    const videoFile = req.file;

    if (!videoFile) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    if (!title || !title.trim()) {
      // Clean up uploaded file
      fs.unlinkSync(videoFile.path);
      return res.status(400).json({ error: 'Video title is required' });
    }

    if (!musicianId) {
      // Clean up uploaded file
      fs.unlinkSync(videoFile.path);
      return res.status(400).json({ error: 'Musician ID is required' });
    }

    console.log(`\n🔍 [${requestId}] STEP 1: Creating video in api.video...`);
    
    // Step 1: Create video object in api.video
    // api.video doesn't accept null for description, so only include it if it has a value
    const videoCreationPayload = {
      title: title.trim(),
    };
    
    // Only add description if it's provided and not empty
    if (description && description.trim()) {
      videoCreationPayload.description = description.trim();
    }

    const video = await apiVideoClient.videos.create(videoCreationPayload);
    console.log(`✅ [${requestId}] Video created in api.video:`, video.videoId);

    console.log(`\n🔍 [${requestId}] STEP 2: Uploading video file to api.video...`);
    console.log(`   File path: ${videoFile.path}`);
    console.log(`   File size: ${videoFile.size} bytes`);
    console.log(`   File mimetype: ${videoFile.mimetype}`);
    
    // Step 2: Upload video file
    // api.video accepts file path directly (not a stream)
    if (!fs.existsSync(videoFile.path)) {
      throw new Error(`Uploaded file not found at path: ${videoFile.path}`);
    }
    
    // Use the file path directly - api.video will handle reading the file
    const uploadResult = await apiVideoClient.videos.upload(video.videoId, videoFile.path);
    console.log(`✅ [${requestId}] Video file uploaded successfully`);

    // Clean up temporary file after successful upload
    try {
      if (fs.existsSync(videoFile.path)) {
        fs.unlinkSync(videoFile.path);
        console.log(`🧹 [${requestId}] Temporary file cleaned up`);
      }
    } catch (cleanupError) {
      console.warn(`⚠️ [${requestId}] Failed to clean up temp file:`, cleanupError.message);
    }

    console.log(`\n🔍 [${requestId}] STEP 3: Storing video metadata in database...`);
    console.log(`   Video object:`, JSON.stringify(video, null, 2));
    console.log(`   Video ID:`, video.videoId);
    
    // Step 3: Store in database
    if (!video.videoId) {
      throw new Error('Video ID is missing from api.video response');
    }
    
    // Set src to api.video streaming URL (optional, but useful for fallback)
    const apiVideoStreamingUrl = `https://vod.api.video/vod/${video.videoId}/mp4/source.mp4`;
    
    const insertData = {
      musician_id: musicianId,
      title: title.trim(),
      src: apiVideoStreamingUrl, // Optional field - api.video streaming URL
      api_video_id: video.videoId,
      thumbnail_url: video.assets?.thumbnail || `https://vod.api.video/vod/${video.videoId}/thumbnail.jpg`,
      duration: video.duration || null,
      metadata: {
        status: video.status,
        publishedAt: video.publishedAt,
      },
    };
    
    // Only add description if it has a value
    if (description && description.trim()) {
      insertData.description = description.trim();
    }

    const { data: dbData, error: dbError } = await supabase
      .from('videos')
      .insert(insertData)
      .select()
      .single();

    if (dbError) {
      console.error(`❌ [${requestId}] Database error:`, dbError);
      throw dbError;
    }

    console.log(`✅ [${requestId}] Video metadata stored in database`);
    console.log(`\n${'='.repeat(60)}`);

    res.json({
      success: true,
      video: {
        id: dbData.id,
        api_video_id: video.videoId,
        title: dbData.title,
        thumbnail_url: dbData.thumbnail_url,
        duration: dbData.duration,
      },
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Error:`, error);
    console.error(`   Error message:`, error.message);
    console.error(`   Error stack:`, error.stack);
    
    // Clean up temporary file if it exists
    if (req.file && req.file.path) {
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log(`🧹 [${requestId}] Cleaned up temp file after error`);
        }
      } catch (unlinkError) {
        console.error(`   Failed to clean up temp file:`, unlinkError.message);
      }
    }

    // Always return JSON, never HTML
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload video',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Catch-all for undefined routes - return JSON error instead of HTML
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Endpoint not found', 
    path: req.path,
    method: req.method 
  });
});

app.listen(PORT, () => {
  console.log(`Payment server running on port ${PORT}`);
  console.log(`Make sure your React app proxies to http://localhost:${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/webhook`);
  console.log(`Stripe Connect endpoints:`);
  console.log(`  POST /create-connect-account - Create/onboard Connect account`);
  console.log(`  GET /connect-account-status/:userId - Get account status`);
  console.log(`Video upload endpoint:`);
  console.log(`  POST /api/videos/upload - Upload video to api.video`);
});




