// scripts/run-all-tests.ts — Unified Test Orchestrator for Unit & System-Level Suites
import { runSpintaxUnitTests } from '../tests/unit/spintax.test';
import { runReplyClassifierUnitTests } from '../tests/unit/reply-classifier.test';
import { runTechDetectorUnitTests } from '../tests/unit/tech-detector.test';
import { runScoringUnitTests } from '../tests/unit/scoring.test';
import { runSuppressionUnitTests } from '../tests/unit/suppression.test';
import { runMarketLadderSystemTests } from '../tests/system/market-ladder-system.test';
import { runB2BTaxonomyTests } from '../tests/unit/b2b-taxonomy.test';
import { runB2BSearchEngineTests } from '../tests/unit/b2b-search-engine.test';
import { runB2BLifecycleSystemTest } from '../tests/system/b2b-lifecycle-system.test';
import { runInfrastructureSentryTests } from '../tests/unit/infrastructure-sentry.test';
import { runAgentUnitTests } from '../tests/unit/agents.test';
import { runRustSearchBridgeTests } from '../tests/unit/rust-search-bridge.test';
import { runToolsEnrichmentSmtpTests } from '../tests/unit/tools-enrichment-smtp.test';
import { runPreviewMaskingTests } from '../tests/unit/preview-masking.test';
import { runClaimRoutingTests } from '../tests/unit/claim-routing.test';
import { runSequenceFlowchartTests } from '../tests/unit/sequence-flowchart.test';
import { runDnsAuditorTests } from '../tests/unit/dns-auditor.test';
import { runBounceFlywheelTests } from '../tests/unit/bounce-flywheel.test';

async function main() {
  const startTime = Date.now();
  console.log('\n================================================================');
  console.log('🧪 GHOST LEAD HUNTER: UNIFIED TEST SUITE (PHASES 1, 2, B & C)');
  console.log('================================================================\n');

  let totalPassed = 0;
  let totalFailed = 0;

  const suites: Array<{ name: string; run: () => Promise<{ passed: number; failed: number }> }> = [
    { name: 'Spintax Deliverability Engine', run: runSpintaxUnitTests },
    { name: 'Autonomous Inbound Reply Intent Classifier', run: runReplyClassifierUnitTests },
    { name: 'Website Tech-Stack & Opportunity Detector', run: runTechDetectorUnitTests },
    { name: 'Dynamic Multi-Signal ICP Lead Scoring', run: runScoringUnitTests },
    { name: 'Global Email Suppression & Opt-Out Registry', run: runSuppressionUnitTests },
    { name: 'Niche Taxonomy & Entity Dedup Engine', run: runB2BTaxonomyTests },
    { name: 'Multi-Faceted Inverted Index Search Engine', run: runB2BSearchEngineTests },
    { name: 'Full B2B Master Pool & CRM Claiming Integration', run: runB2BLifecycleSystemTest },
    { name: 'Full Lead Lifecycle System Integration', run: runMarketLadderSystemTests },
    { name: 'Rust Observability Sentry & Fleet Heartbeats', run: runInfrastructureSentryTests },
    { name: 'Autonomous AI Agents (Ghost Scout & Ghost Closer)', run: runAgentUnitTests },
    { name: 'Rust RoaringBitmap Engine & Geospatial Radius Bridge', run: runRustSearchBridgeTests },
    { name: 'Tools A & D: Deep SMTP Handshake & Waterfall Enrichment', run: runToolsEnrichmentSmtpTests },
    { name: 'Public Preview Masking & Search Auth Guard', run: runPreviewMaskingTests },
    { name: 'PLG Claim Query Sanitization & Safe Redirects', run: runClaimRoutingTests },
    { name: 'Sequence Flowchart Graph, CRUD & Persistent Suppression', run: runSequenceFlowchartTests },
    { name: 'Live DNS Auditor & Deliverability Scoring', run: runDnsAuditorTests },
    { name: 'Automated Bounce Flywheel Webhook & Svix Signature', run: runBounceFlywheelTests },
  ];

  for (const suite of suites) {
    console.log(`📌 Suite: ${suite.name}`);
    try {
      const res = await suite.run();
      totalPassed += res.passed;
      totalFailed += res.failed;
      console.log(`   Result: ${res.passed} passed, ${res.failed} failed\n`);
    } catch (err) {
      console.error(`   ✗ Suite execution error in ${suite.name}:`, err);
      totalFailed++;
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log('================================================================');
  console.log(`📊 FINAL SUMMARY: ${totalPassed} PASSED, ${totalFailed} FAILED (Completed in ${durationSec}s)`);
  console.log('================================================================\n');

  if (totalFailed > 0) {
    process.exit(1);
  }
}

void main();
