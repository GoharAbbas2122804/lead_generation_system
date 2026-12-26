import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TASK_PRESETS } from '../../components/motion/agent-task-matrix';
import { PROCESS_STEPS } from '../../components/ui/process-stepper-line-art';
import {
  ORCHESTRATOR_AGENTS,
  OrchestratorUnavailableError,
  orchestratorCircuitBreaker,
  runOrchestratorAgent,
} from '../../lib/agents/orchestrator-client';
import { calculateLeadScore } from '../../lib/scoring';

const ROOT = path.resolve(__dirname, '../..');

async function main() {
  // 1. AgentTaskMatrix presets completeness & uniqueness
  const expectedPresets = ['scrape', 'b2b_search', 'email', 'ai_crm', 'verify', 'generic'] as const;
  const validPatterns = new Set(['radar', 'cascade', 'pulse', 'orbit', 'rain', 'stack']);
  for (const key of expectedPresets) {
    const preset = TASK_PRESETS[key];
    assert.ok(preset, `Missing TASK_PRESETS.${key}`);
    assert.ok(validPatterns.has(preset.defaultPattern), `Invalid defaultPattern on ${key}`);
    assert.ok(preset.stages.length >= 3, `Preset ${key} needs at least 3 stages`);
    const ids = new Set(preset.stages.map((s) => s.id));
    assert.equal(ids.size, preset.stages.length, `Duplicate stage id in ${key}`);
    for (const s of preset.stages) {
      assert.ok(s.label.trim().length > 0, `Empty label in ${key}.${s.id}`);
      if (s.pattern) assert.ok(validPatterns.has(s.pattern), `Invalid pattern in ${key}.${s.id}`);
    }
  }

  // 2. ProcessStepper Ghost Lead Hunter adaptation
  assert.equal(PROCESS_STEPS.length, 5, 'ProcessStepper must define 5 steps');
  for (const step of PROCESS_STEPS) {
    assert.ok(step.title.trim().length > 0);
    assert.ok(step.description.trim().length > 10);
    assert.equal(/\b(apollo|zoominfo|clay)\b/i.test(step.title + ' ' + step.description), false);
  }

  // 3. Landing copy regression guard (no competitor jabs, no "Unlock" slop, receipt meme kept)
  const whyChoose = fs.readFileSync(path.join(ROOT, 'components/landing/why-choose-ghost.tsx'), 'utf8');
  assert.equal(/\b(apollo|zoominfo|clay)\b/i.test(whyChoose), false, 'Competitor name found in why-choose-ghost.tsx');
  assert.equal(whyChoose.includes('Receipt'), true, 'Receipt meme card missing from why-choose-ghost.tsx');

  const workbench = fs.readFileSync(path.join(ROOT, 'components/landing/interactive-workbench.tsx'), 'utf8');
  assert.equal(workbench.includes('Unlock 50 free leads'), false, 'Old "Unlock 50 free leads" copy leaked');
  assert.equal(workbench.includes('Claim 50 free leads'), true, 'Expected "Claim 50 free leads" copy');

  // 4. Scoring engine returns Warm Paper light badges with no em dashes
  const hot = calculateLeadScore({
    email: 'ceo@acme.com',
    isEmailVerified: true,
    phone: '+15551234567',
    website: 'https://acme.com',
    rating: 4.9,
    reviewCount: 120,
    contactPerson: 'Jane Doe',
    linkedin: 'https://linkedin.com/in/janedoe',
  });
  const cold = calculateLeadScore({});
  for (const result of [hot, cold]) {
    assert.equal(result.badgeColor.includes('bg-zinc-800'), false);
    assert.equal(result.badgeColor.includes('-950'), false);
    assert.equal(result.tierLabel.includes('—'), false);
  }
  assert.equal(hot.tier, 'hot');
  assert.equal(cold.tier, 'cold');

  // 5. Split sub-routes & loading skeletons exist
  const requiredRoutes = [
    'app/dashboard/loading.tsx',
    'app/dashboard/template.tsx',
    'app/dashboard/settings/page.tsx',
    'app/dashboard/settings/keys/page.tsx',
    'app/dashboard/settings/health/page.tsx',
    'app/dashboard/settings/loading.tsx',
    'app/dashboard/pipeline/page.tsx',
    'app/dashboard/pipeline/companies/page.tsx',
    'app/dashboard/pipeline/table/page.tsx',
    'app/dashboard/pipeline/tools/page.tsx',
    'app/dashboard/pipeline/loading.tsx',
    'app/dashboard/brain/page.tsx',
    'app/dashboard/brain/profile/page.tsx',
    'app/dashboard/brain/offers/page.tsx',
    'app/dashboard/brain/documents/page.tsx',
    'app/dashboard/brain/loading.tsx',
    'app/dashboard/leads/page.tsx',
    'app/dashboard/leads/verify/page.tsx',
    'app/dashboard/leads/loading.tsx',
    'app/api/health/route.ts',
    'app/api/agents/orchestrate/route.ts',
    'app/api/webhooks/clerk/route.ts',
    'app/sign-in/[[...sign-in]]/page.tsx',
    'app/sign-up/[[...sign-up]]/page.tsx',
  ];
  for (const rel of requiredRoutes) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `Missing required route: ${rel}`);
  }

  // 6. Orchestrator client contract & unavailable error handling
  assert.deepEqual([...ORCHESTRATOR_AGENTS], ['prospector', 'qualifier', 'outreach', 'triage']);
  orchestratorCircuitBreaker.reset();
  const prevUrl = process.env.AGENT_ORCHESTRATOR_URL;
  process.env.AGENT_ORCHESTRATOR_URL = 'http://127.0.0.1:1';
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('ECONNREFUSED');
  }) as unknown as typeof fetch;
  try {
    await assert.rejects(
      () =>
        runOrchestratorAgent({
          agent: 'prospector',
          tenantId: 't_test',
          payload: { niche: 'dental' },
        }),
      (err) => err instanceof OrchestratorUnavailableError
    );
  } finally {
    globalThis.fetch = origFetch;
    orchestratorCircuitBreaker.reset();
    if (prevUrl === undefined) delete process.env.AGENT_ORCHESTRATOR_URL;
    else process.env.AGENT_ORCHESTRATOR_URL = prevUrl;
  }

  // 7. Dark-theme leak guard on converted component folders
  const leakPattern = /#121316|#17191d|#17191c|bg-zinc-9|bg-slate-9|border-white\/|bg-white\/10|bg-white\/\[0\.0/;
  const dirsToCheck = [
    'components/crm',
    'components/email',
    'components/infrastructure',
    'components/integrations',
    'components/agents',
  ];
  for (const dir of dirsToCheck) {
    const abs = path.join(ROOT, dir);
    for (const file of fs.readdirSync(abs)) {
      if (!file.endsWith('.tsx')) continue;
      const content = fs.readFileSync(path.join(abs, file), 'utf8');
      assert.equal(leakPattern.test(content), false, `Dark theme leak found in ${dir}/${file}`);
    }
  }

  console.log('NEW_FEATURES_TESTS_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
