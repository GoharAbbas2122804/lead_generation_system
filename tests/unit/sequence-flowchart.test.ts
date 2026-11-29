// tests/unit/sequence-flowchart.test.ts — Unit Tests for Sequence Flowchart Graph, Store CRUD & Persistent Suppression
import { NextRequest } from 'next/server';
import {
  SequenceBranchCondition,
  SequenceBranchEdge,
  SequenceGraph,
  SequenceNode,
  validateSequenceGraph,
  normalizeStepsForCampaign,
  serializeSequenceSteps,
  parseSequenceSteps,
} from '../../lib/email/sequence-types';
import { signAccessToken } from '../../lib/auth/jwt';
import {
  createLead,
  getLeadById,
  getSequenceById,
  getSequences,
  upsertSequence,
  deleteSequence,
} from '../../lib/store';
import {
  suppressEmail,
  isEmailSuppressed,
  isEmailSuppressedAsync,
  loadSuppressedEmails,
} from '../../lib/email/suppression';
import { GET as sequencesGet, POST as sequencesPost } from '../../app/api/sequences/route';
import {
  GET as sequenceByIdGet,
  PATCH as sequenceByIdPatch,
  DELETE as sequenceByIdDelete,
} from '../../app/api/sequences/[id]/route';

export async function runSequenceFlowchartTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(cond: boolean, name: string, detail?: string) {
    if (cond) {
      console.log(`    ✓ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${name}${detail ? ` (${detail})` : ''}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Sequence Flowchart Graph, Serialization & Persistence...');

  // 1. validateSequenceGraph rejects empty steps
  const emptyValidation = validateSequenceGraph({ name: 'Empty', steps: [] });
  assert(
    emptyValidation.valid === false && emptyValidation.errors.length > 0,
    'validateSequenceGraph rejects empty steps array'
  );

  // 2. validateSequenceGraph accepts Trigger -> Email -> Delay -> Conditional Branch graph
  const validNodes: SequenceNode[] = [
    {
      id: 'trigger_1',
      type: 'trigger',
      label: 'Target Audience List',
      nextNodeId: 'email_1',
    },
    {
      id: 'email_1',
      type: 'email',
      stepNumber: 1,
      label: 'Initial Outreach',
      subject: '{Quick question|Idea} for {{businessName}}',
      body: 'Hi {{businessName}}, noticed your site in {{city}}.',
      delayDays: 0,
      nextNodeId: 'delay_1',
    },
    {
      id: 'delay_1',
      type: 'delay',
      label: 'Wait 3 Days',
      delayDays: 3,
      nextNodeId: 'branch_1',
    },
    {
      id: 'branch_1',
      type: 'branch',
      label: 'Engagement Split',
      branches: [
        {
          id: 'edge_replied',
          condition: 'if_replied' as SequenceBranchCondition,
          label: 'If Replied',
          targetNodeId: 'action_closer',
          action: 'route_ghost_closer',
        },
        {
          id: 'edge_opened',
          condition: 'if_opened' as SequenceBranchCondition,
          label: 'If Opened >= 2x',
          minOpenCount: 2,
          targetNodeId: 'email_2',
          action: 'follow_up',
        },
        {
          id: 'edge_bounced',
          condition: 'if_bounced' as SequenceBranchCondition,
          label: 'If Bounced',
          targetNodeId: 'action_suppress',
          action: 'global_suppress',
        },
      ],
    },
    {
      id: 'action_closer',
      type: 'action',
      label: 'Route to Ghost Closer',
      action: 'route_ghost_closer',
    },
    {
      id: 'email_2',
      type: 'email',
      stepNumber: 2,
      label: 'Follow-up Angle',
      subject: 'Re: {{businessName}} audit',
      body: 'Following up with a quick Loom breakdown.',
      delayDays: 2,
    },
    {
      id: 'action_suppress',
      type: 'action',
      label: 'Global Suppress',
      action: 'global_suppress',
    },
  ];

  const validGraph: SequenceGraph = {
    name: 'Lemlist Multi-Branch Flow',
    steps: validNodes,
  };

  const graphCheck = validateSequenceGraph(validGraph);
  assert(
    graphCheck.valid === true && graphCheck.errors.length === 0,
    'validateSequenceGraph accepts Trigger -> Email -> Delay -> Conditional Branch graph',
    graphCheck.errors.join('; ')
  );

  // 3. validateSequenceGraph catches dangling edge and missing email content
  const brokenGraphCheck = validateSequenceGraph({
    steps: [
      {
        id: 'email_bad',
        type: 'email',
        subject: '   ',
        body: '',
        nextNodeId: 'missing_node_id',
      },
    ],
  });
  assert(
    brokenGraphCheck.valid === false && brokenGraphCheck.errors.length >= 2,
    'validateSequenceGraph catches blank subject/body and dangling nextNodeId',
    `errors=${JSON.stringify(brokenGraphCheck.errors)}`
  );

  // 4. normalizeStepsForCampaign converts single-step legacy subject/body into valid 1-step SequenceNode[]
  const legacyNormalized = normalizeStepsForCampaign({
    subject: 'Quick audit for {{businessName}}',
    body: 'Hello {{businessName}}, wanted to share a quick note.',
  });
  assert(
    Array.isArray(legacyNormalized) &&
      legacyNormalized.length === 1 &&
      legacyNormalized[0].type === 'email' &&
      legacyNormalized[0].subject === 'Quick audit for {{businessName}}' &&
      legacyNormalized[0].body === 'Hello {{businessName}}, wanted to share a quick note.' &&
      validateSequenceGraph({ steps: legacyNormalized }).valid === true,
    'normalizeStepsForCampaign converts legacy subject/body into valid 1-step SequenceNode[]'
  );

  const alreadyNormalized = normalizeStepsForCampaign(validNodes);
  assert(
    alreadyNormalized.length === validNodes.length &&
      alreadyNormalized.some((n) => n.type === 'branch' && (n.branches?.length ?? 0) === 3),
    'normalizeStepsForCampaign preserves existing SequenceNode[] graph'
  );

  // 5. serializeSequenceSteps / parseSequenceSteps round-trip cleanly without losing branch edges
  const serialized = serializeSequenceSteps(validNodes);
  const parsed = parseSequenceSteps(serialized);
  const parsedBranch = parsed.find((n) => n.id === 'branch_1');
  assert(
    typeof serialized === 'string' &&
      parsed.length === validNodes.length &&
      parsedBranch?.branches?.length === 3 &&
      parsedBranch.branches[0].condition === 'if_replied' &&
      parsedBranch.branches[0].targetNodeId === 'action_closer' &&
      parsedBranch.branches[1].condition === 'if_opened' &&
      parsedBranch.branches[1].minOpenCount === 2 &&
      parsedBranch.branches[2].condition === 'if_bounced' &&
      parsedBranch.branches[2].action === 'global_suppress',
    'serializeSequenceSteps / parseSequenceSteps round-trips branch edges cleanly'
  );

  assert(
    parseSequenceSteps('{invalid json').length === 0,
    'parseSequenceSteps returns empty array safely on malformed JSON'
  );

  // 6. Store CRUD for Sequence (with memory fallback when DB offline)
  const testUserId = `user_seq_${Date.now()}`;
  const createdSeq = await upsertSequence({
    userId: testUserId,
    name: 'Test Outbound Flow',
    steps: validNodes,
    status: 'active',
  });
  assert(
    Boolean(createdSeq.id) && createdSeq.name === 'Test Outbound Flow' && createdSeq.steps.length === validNodes.length,
    'upsertSequence creates sequence record cleanly'
  );

  const userSeqs = await getSequences(testUserId);
  assert(
    userSeqs.some((s) => s.id === createdSeq.id),
    'getSequences retrieves persisted user sequence'
  );

  // 7. Authenticated /api/sequences & /api/sequences/[id] endpoints
  const unauthRes = await sequencesGet(new NextRequest('http://localhost/api/sequences'));
  assert(unauthRes.status === 401, 'GET /api/sequences rejects unauthenticated requests with 401');

  const token = await signAccessToken({
    sub: testUserId,
    email: 'seq-tester@example.com',
    name: 'Seq Tester',
    role: 'user',
    plan: 'pro',
  });
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const postRes = await sequencesPost(
    new NextRequest('http://localhost/api/sequences', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'API Flowchart Sequence',
        steps: validNodes,
      }),
    })
  );
  const postJson = await postRes.json();
  assert(
    postRes.ok && postJson.success === true && Boolean(postJson.sequence?.id),
    'POST /api/sequences creates authenticated sequence'
  );

  const apiSeqId = postJson.sequence.id as string;

  const getOneRes = await sequenceByIdGet(
    new NextRequest(`http://localhost/api/sequences/${apiSeqId}`, { headers: authHeaders }),
    { params: Promise.resolve({ id: apiSeqId }) }
  );
  const getOneJson = await getOneRes.json();
  assert(
    getOneRes.ok && getOneJson.sequence?.id === apiSeqId && getOneJson.sequence?.steps?.length === validNodes.length,
    'GET /api/sequences/[id] returns owned sequence'
  );

  const patchRes = await sequenceByIdPatch(
    new NextRequest(`http://localhost/api/sequences/${apiSeqId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ name: 'API Flowchart Sequence v2', status: 'paused' }),
    }),
    { params: Promise.resolve({ id: apiSeqId }) }
  );
  const patchJson = await patchRes.json();
  assert(
    patchRes.ok && patchJson.sequence?.name === 'API Flowchart Sequence v2' && patchJson.sequence?.status === 'paused',
    'PATCH /api/sequences/[id] updates owned sequence'
  );

  // Cross-tenant isolation check
  const otherToken = await signAccessToken({
    sub: `other_${testUserId}`,
    email: 'other@example.com',
    name: 'Other User',
    role: 'user',
    plan: 'free',
  });
  const crossDeleteRes = await sequenceByIdDelete(
    new NextRequest(`http://localhost/api/sequences/${apiSeqId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${otherToken}` },
    }),
    { params: Promise.resolve({ id: apiSeqId }) }
  );
  assert(
    crossDeleteRes.status === 404,
    'DELETE /api/sequences/[id] blocks deleting another user sequence'
  );

  const deleteRes = await sequenceByIdDelete(
    new NextRequest(`http://localhost/api/sequences/${apiSeqId}`, {
      method: 'DELETE',
      headers: authHeaders,
    }),
    { params: Promise.resolve({ id: apiSeqId }) }
  );
  assert(deleteRes.ok, 'DELETE /api/sequences/[id] deletes owned sequence');

  await deleteSequence(createdSeq.id, testUserId);

  // 8. Persistent suppression bounce flywheel & offline DB resilience
  const bounceEmail = `bounced_${Date.now()}@invalid-domain.example`;
  const testLead = await createLead({
    businessName: 'Bounce Test Co',
    email: bounceEmail,
    isEmailVerified: true,
    tags: ['Cold'],
  });

  const bounceRecord = await suppressEmail(bounceEmail, 'bounce', testLead.id);
  const updatedLead = await getLeadById(testLead.id);
  assert(
    bounceRecord.reason === 'bounce' &&
      isEmailSuppressed(bounceEmail) === true &&
      (await isEmailSuppressedAsync(bounceEmail)) === true,
    'suppressEmail marks bounced email suppressed synchronously and asynchronously'
  );
  assert(
    updatedLead?.isEmailVerified === false && updatedLead.tags.includes('bounced'),
    'suppressEmail sets isEmailVerified=false and adds bounced tag on bounce',
    `verified=${updatedLead?.isEmailVerified}, tags=${JSON.stringify(updatedLead?.tags)}`
  );

  const loaded = await loadSuppressedEmails();
  assert(
    Array.isArray(loaded) && loaded.some((r) => r.email === bounceEmail.toLowerCase()),
    'loadSuppressedEmails resolves cleanly without crashing when DB is offline'
  );

  // 9. Regression guards: unsupported node type coercion, null branch entry, and userId: null ownership
  const unsupportedNormalized = normalizeStepsForCampaign([
    { id: 'bad_sms', type: 'sms' } as unknown as SequenceNode,
  ]);
  const unsupportedValidation = validateSequenceGraph({ steps: unsupportedNormalized });
  assert(
    unsupportedNormalized[0]?.type === ('sms' as unknown as SequenceNode['type']) &&
      unsupportedValidation.valid === false,
    'normalizeStepsForCampaign preserves unknown type so validateSequenceGraph rejects unsupported node types'
  );

  const badTypeApiRes = await sequencesPost(
    new NextRequest('http://localhost/api/sequences', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Bad Type Flow',
        steps: [{ id: 'bad_sms', type: 'sms' }],
      }),
    })
  );
  assert(
    badTypeApiRes.status === 400,
    'POST /api/sequences returns 400 for unsupported node type instead of coercing to email'
  );

  const nullBranchValidation = validateSequenceGraph({
    steps: [
      { id: 'email_ok', type: 'email', subject: 'Hi', body: 'Hello' },
      { id: 'branch_bad', type: 'branch', branches: [null as unknown as SequenceBranchEdge] },
    ],
  });
  assert(
    nullBranchValidation.valid === false && nullBranchValidation.errors.length > 0,
    'validateSequenceGraph handles null entries in branches[] without throwing TypeError'
  );

  const orphanSeq = await upsertSequence({
    name: 'Legacy Unowned Sequence',
    steps: validNodes,
    status: 'active',
  });
  assert(
    (await getSequenceById(orphanSeq.id, testUserId)) === null &&
      (await deleteSequence(orphanSeq.id, testUserId)) === false,
    'getSequenceById and deleteSequence deny access to sequences with null/undefined userId when userId is specified'
  );

  const orphanGetRes = await sequenceByIdGet(
    new NextRequest(`http://localhost/api/sequences/${orphanSeq.id}`, { headers: authHeaders }),
    { params: Promise.resolve({ id: orphanSeq.id }) }
  );
  assert(
    orphanGetRes.status === 404,
    'GET /api/sequences/[id] returns 404 for unowned legacy sequence'
  );
  await deleteSequence(orphanSeq.id);

  return { passed, failed };
}

if (process.argv[1]?.endsWith('sequence-flowchart.test.ts')) {
  runSequenceFlowchartTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
