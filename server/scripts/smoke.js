/**
 * Skillswap Automated Smoke Test Suite
 * Tests:
 * 1. Health check & 404 handler
 * 2. Auth: Register (Mia & Raj), duplicate 409, 2 signup hours verification
 * 3. Offer creation, browse (excluding self, filter by category & title q)
 * 4. Journey A: Mia (2 hrs) requests Raj's offer (1 hr). Raj accepts. Mia confirms complete.
 *    Result: Mia 2 -> 1 hr, Raj 2 -> 3 hrs.
 * 5. Journey B: Offer deletion with active request -> 409 refused.
 * 6. Journey C:
 *    - Requesting own offer -> 403
 *    - Requesting with insufficient hours -> 409
 *    - Duplicate active request on same offer -> 409
 *    - Third-party accept -> 403
 *    - Double complete confirmation -> 409
 * 7. Ledger & Dashboard endpoints verification
 */

const BASE_URL = 'http://127.0.0.1:5000/api';

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

const results = [];

function assert(description, condition, actual) {
  if (condition) {
    results.push({ description, status: 'PASS', details: '' });
    console.log(`✅ PASS: ${description}`);
  } else {
    results.push({ description, status: 'FAIL', details: JSON.stringify(actual) });
    console.error(`❌ FAIL: ${description} (Got: ${JSON.stringify(actual)})`);
  }
}

async function runTests() {
  console.log('--- Starting Skillswap Smoke Tests ---');

  // 1. Health check
  const health = await request('/health');
  assert('Health check returns 200', health.status === 200, health);

  // 2. Auth & Signup
  const uniqueId = Date.now();
  const miaEmail = `mia_${uniqueId}@example.com`;
  const rajEmail = `raj_${uniqueId}@example.com`;
  const bobEmail = `bob_${uniqueId}@example.com`;

  // Register Mia
  const regMia = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Mia Jenkins', email: miaEmail, password: 'password123', bio: 'Spanish learner' },
  });
  assert('Register Mia returns 201 with token', regMia.status === 201 && !!regMia.data.token, regMia);
  const miaToken = regMia.data?.token;

  // Duplicate email returns 409
  const dupMia = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Mia Jenkins', email: miaEmail, password: 'password123' },
  });
  assert('Duplicate email registration returns 409', dupMia.status === 409, dupMia);

  // Register Raj
  const regRaj = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Raj Patel', email: rajEmail, password: 'password123', bio: 'Guitar instructor' },
  });
  assert('Register Raj returns 201 with token', regRaj.status === 201 && !!regRaj.data.token, regRaj);
  const rajToken = regRaj.data?.token;

  // Register Bob (third user)
  const regBob = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Bob Smith', email: bobEmail, password: 'password123' },
  });
  const bobToken = regBob.data?.token;

  // Check Mia initial balance (must be 2 hours from signup entry)
  const miaMe = await request('/auth/me', { headers: { Authorization: `Bearer ${miaToken}` } });
  assert('Mia initial balance is 2 hours', miaMe.status === 200 && miaMe.data.balance === 2, miaMe);

  // 3. Offers
  // Raj creates an offer
  const rajOffer = await request('/offers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${rajToken}` },
    body: {
      title: 'Acoustic Guitar Lessons',
      description: 'Learn chord transitions and fingerpicking',
      category: 'Music',
    },
  });
  assert('Raj creates offer returns 201', rajOffer.status === 201 && !!rajOffer.data._id, rajOffer);
  const offerId = rajOffer.data?._id;

  // Mia creates an offer
  const miaOffer = await request('/offers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
    body: {
      title: 'Conversational French',
      description: 'Practice everyday conversational French',
      category: 'Languages',
    },
  });
  const miaOfferId = miaOffer.data?._id;

  // GET /offers for Mia (should exclude Mia's offer, include Raj's)
  const browseForMia = await request('/offers', { headers: { Authorization: `Bearer ${miaToken}` } });
  const hasOwn = browseForMia.data?.some((o) => o._id === miaOfferId);
  const hasRaj = browseForMia.data?.some((o) => o._id === offerId);
  assert('Browse offers excludes own offers and includes others', !hasOwn && hasRaj, browseForMia);

  // Filter category
  const filterMusic = await request('/offers?category=Music', { headers: { Authorization: `Bearer ${miaToken}` } });
  assert('Category filter returns Music offers', filterMusic.data?.length > 0 && filterMusic.data.every((o) => o.category === 'Music'), filterMusic);

  // Search ?q=
  const searchAcoustic = await request('/offers?q=acoustic', { headers: { Authorization: `Bearer ${miaToken}` } });
  assert('Search ?q= returns case-insensitive match', searchAcoustic.data?.length > 0 && searchAcoustic.data[0].title.includes('Acoustic'), searchAcoustic);

  // 4. Journey C: Edge cases & security
  // Own offer request -> 403
  const ownReq = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${rajToken}` },
    body: { offerId, hours: 1, message: 'Learning from myself' },
  });
  assert('Requesting own offer returns 403', ownReq.status === 403, ownReq);

  // Insufficient hours check
  // Temporarily test asking for 4 hours (validation rejects >3 with 400)
  const invalidHours = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
    body: { offerId, hours: 5, message: 'Too many hours' },
  });
  assert('Hours > 3 rejected by validator with 400', invalidHours.status === 400, invalidHours);

  // 5. Journey A: Mia requests Raj's offer (1 hour)
  const req1 = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
    body: { offerId, hours: 1, message: 'Hi Raj, looking forward to guitar lessons!' },
  });
  assert('Mia requests 1 hr session on Raj offer returns 201', req1.status === 201 && !!req1.data._id, req1);
  const reqId = req1.data?._id;

  // Duplicate active request on same offer -> 409 (FR-10)
  const dupReq = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
    body: { offerId, hours: 1, message: 'Second request' },
  });
  assert('Duplicate active request on same offer returns 409', dupReq.status === 409, dupReq);

  // Journey C: Third user (Bob) tries to accept -> 403
  const bobAccept = await request(`/requests/${reqId}/accept`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${bobToken}` },
  });
  assert('Third user accepting request returns 403', bobAccept.status === 403, bobAccept);

  // Raj accepts request -> 200
  const rajAccept = await request(`/requests/${reqId}/accept`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${rajToken}` },
  });
  assert('Raj accepts request returns 200 status accepted', rajAccept.status === 200 && rajAccept.data.status === 'accepted', rajAccept);

  // Journey B: Trying to delete offer with accepted request -> 409
  const delOffer = await request(`/offers/${offerId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${rajToken}` },
  });
  assert('Deleting offer with active request returns 409', delOffer.status === 409, delOffer);

  // Provider (Raj) tries to complete -> 403 (Requester only)
  const rajComplete = await request(`/requests/${reqId}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${rajToken}` },
  });
  assert('Provider calling complete returns 403 (requester only)', rajComplete.status === 403, rajComplete);

  // Mia confirms complete -> 200
  const miaComplete = await request(`/requests/${reqId}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
  });
  assert('Mia confirms complete returns 200 status completed', miaComplete.status === 200 && miaComplete.data.status === 'completed', miaComplete);

  // Double complete confirm -> 409 (Journey C)
  const doubleComplete = await request(`/requests/${reqId}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
  });
  assert('Double complete confirm returns 409', doubleComplete.status === 409, doubleComplete);

  // Verify Journey A balances: Mia: 2 -> 1, Raj: 2 -> 3
  const miaAfter = await request('/auth/me', { headers: { Authorization: `Bearer ${miaToken}` } });
  const rajAfter = await request('/auth/me', { headers: { Authorization: `Bearer ${rajToken}` } });
  assert('Journey A: Mia balance is now 1 hour (2 - 1 = 1)', miaAfter.data?.balance === 1, miaAfter.data);
  assert('Journey A: Raj balance is now 3 hours (2 + 1 = 3)', rajAfter.data?.balance === 3, rajAfter.data);

  // Check Mia ledger
  const miaLedger = await request('/me/ledger', { headers: { Authorization: `Bearer ${miaToken}` } });
  assert('Mia ledger has 2 entries (signup + spent)', miaLedger.data?.length === 2 && miaLedger.data[0].label === 'spent', miaLedger.data);

  // Check Raj dashboard
  const rajDash = await request('/me/dashboard', { headers: { Authorization: `Bearer ${rajToken}` } });
  assert('Raj dashboard totalEarned is 1', rajDash.data?.totalEarned === 1 && rajDash.data.balance === 3, rajDash.data);

  // Insufficient balance test (Mia now has 1 hour, try to request a 2-hour session)
  // Raj creates another offer
  const rajOffer2 = await request('/offers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${rajToken}` },
    body: { title: 'Advanced Guitar', description: 'Advanced solos', category: 'Music' },
  });
  const insufficientReq = await request('/requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${miaToken}` },
    body: { offerId: rajOffer2.data._id, hours: 2, message: 'Need 2 hours' },
  });
  assert('Journey C: Requesting session when balance < hours returns 409', insufficientReq.status === 409, insufficientReq);

  console.log('\n--- Test Summary ---');
  console.table(results);

  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    console.error(`\n${failed.length} test(s) failed.`);
    process.exit(1);
  } else {
    console.log(`\nAll ${results.length} tests passed successfully!`);
  }
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
