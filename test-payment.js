/**
 * Test script to debug payment flow
 * Run with: node test-payment.js [gigId]
 * 
 * This script tests the payment endpoint and helps identify issues
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Use global fetch if available (Node 18+), otherwise skip fetch test
const fetch = globalThis.fetch;

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fkaqcauqvsfomkyqumlh.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrYXFjYXVxdnNmb21reXF1bWxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxOTk3MjMsImV4cCI6MjA2ODc3NTcyM30.c7SoQInfQ4nVeJFPPM5nVeHTcbANqMvByLmjDwbExGk';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function testPaymentFlow(gigId) {
  console.log('🧪 Testing Payment Flow\n');
  console.log('='.repeat(60));
  
  if (!gigId) {
    console.log('❌ Please provide a gigId as argument');
    console.log('Usage: node test-payment.js <gigId>');
    process.exit(1);
  }

  console.log(`\n📋 Testing gig: ${gigId}\n`);

  // Step 1: Check if gig exists
  console.log('Step 1: Checking if gig exists...');
  const { data: gig, error: gigError } = await supabase
    .from('gigs')
    .select('id, title, venue_id')
    .eq('id', gigId)
    .single();

  if (gigError || !gig) {
    console.error('❌ Gig not found:', gigError?.message || 'Gig does not exist');
    return;
  }
  console.log('✅ Gig found:', gig.title);

  // Step 2: Check for accepted applications
  console.log('\nStep 2: Checking for accepted applications...');
  const { data: applications, error: appError } = await supabase
    .from('applications')
    .select('id, musician_id, proposed_price, status, applied_at')
    .eq('gig_id', gigId)
    .eq('status', 'accepted');

  if (appError) {
    console.error('❌ Error fetching applications:', appError.message);
    return;
  }

  if (!applications || applications.length === 0) {
    console.log('⚠️  No accepted applications found');
    console.log('\nChecking all applications...');
    const { data: allApps } = await supabase
      .from('applications')
      .select('id, musician_id, proposed_price, status')
      .eq('gig_id', gigId);
    
    if (allApps && allApps.length > 0) {
      console.log(`Found ${allApps.length} application(s) with statuses:`);
      allApps.forEach(app => {
        console.log(`  - Application ${app.id}: status="${app.status}", price=${app.proposed_price || 'NULL'}`);
      });
    } else {
      console.log('  No applications found for this gig');
    }
    return;
  }

  console.log(`✅ Found ${applications.length} accepted application(s):`);
  applications.forEach((app, index) => {
    console.log(`\n  Application ${index + 1}:`);
    console.log(`    ID: ${app.id}`);
    console.log(`    Musician ID: ${app.musician_id}`);
    console.log(`    Proposed Price: ${app.proposed_price} (type: ${typeof app.proposed_price})`);
    console.log(`    Status: ${app.status}`);
    console.log(`    Applied At: ${app.applied_at}`);
  });

  // Step 3: Test payment amount parsing
  console.log('\nStep 3: Testing amount parsing...');
  const testApp = applications[0];
  const proposedPrice = testApp.proposed_price;
  
  console.log(`  Original value: ${proposedPrice} (${typeof proposedPrice})`);
  
  if (proposedPrice == null || proposedPrice === '') {
    console.error('  ❌ Proposed price is NULL or empty!');
    console.log('\n💡 Solution: The application needs to have a proposed_price set.');
    console.log('   Update the application in the database:');
    console.log(`   UPDATE applications SET proposed_price = 1 WHERE id = '${testApp.id}';`);
    return;
  }

  const parsed = typeof proposedPrice === 'string' ? parseFloat(proposedPrice) : Number(proposedPrice);
  console.log(`  Parsed value: ${parsed} (isNaN: ${isNaN(parsed)})`);

  if (isNaN(parsed) || parsed <= 0) {
    console.error('  ❌ Invalid parsed amount!');
    return;
  }

  console.log('  ✅ Amount is valid!');

  // Step 4: Test server endpoint (if fetch is available)
  console.log('\nStep 4: Testing server endpoint...');
  console.log('  Endpoint: http://localhost:3001/create-checkout-session');
  console.log('  Body:', JSON.stringify({ gigId }, null, 2));

  if (typeof fetch !== 'undefined') {
    try {
      const response = await fetch('http://localhost:3001/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gigId })
      });

      const responseText = await response.text();
      console.log(`  Status: ${response.status} ${response.statusText}`);

      if (response.ok) {
        try {
          const data = JSON.parse(responseText);
          console.log('  ✅ Success! Session ID:', data.id);
        } catch (e) {
          console.log('  Response:', responseText);
        }
      } else {
        console.error('  ❌ Error response:', responseText);
        try {
          const error = JSON.parse(responseText);
          console.error('  Error details:', error);
        } catch (e) {
          // Not JSON
        }
      }
    } catch (error) {
      console.error('  ❌ Request failed:', error.message);
      console.log('\n💡 Make sure the payment server is running:');
      console.log('   npm run server');
    }
  } else {
    console.log('  ⚠️  Fetch not available. Test the endpoint manually with:');
    console.log('   curl -X POST http://localhost:3001/create-checkout-session \\');
    console.log('        -H "Content-Type: application/json" \\');
    console.log(`        -d \'{"gigId":"${gigId}"}\'`);
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Summary:');
  console.log(`  Gig: ${gig.title} (${gig.id})`);
  console.log(`  Accepted Applications: ${applications.length}`);
  if (applications.length > 0) {
    const app = applications[0];
    console.log(`  Musician ID: ${app.musician_id}`);
    console.log(`  Proposed Price: ${app.proposed_price}`);
    console.log(`  Price Valid: ${parsed > 0 ? '✅ Yes' : '❌ No'}`);
  }
  console.log('='.repeat(60));
}

// Get gigId from command line
const gigId = process.argv[2];

testPaymentFlow(gigId)
  .then(() => {
    console.log('\n✅ Test completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  });



