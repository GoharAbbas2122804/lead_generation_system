// tests/unit/infrastructure-sentry.test.ts — Unit and System Tests for ghost-sentry & Infrastructure Store
import { infrastructureStore } from '@/lib/infrastructure-store';
import { execSync, spawn } from 'child_process';
import http from 'http';
import path from 'path';
import fs from 'fs';

export async function runInfrastructureSentryTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`    ✓ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${desc}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Infrastructure & Fleet Telemetry Store...');

  const stateFilePath = path.join(process.cwd(), 'data', 'infrastructure-state.json');
  const hadStateFile = fs.existsSync(stateFilePath);
  const previousState = hadStateFile ? fs.readFileSync(stateFilePath) : null;

  try {
  // 1. Node Heartbeat Tracking
  const node = infrastructureStore.recordNodeHeartbeat({
    nodeId: 'test-scraper-vps-01',
    hostname: 'test-vps-fra.internal',
    ipAddress: '159.65.1.99',
    cpuUsagePct: 24.5,
    memoryUsedMb: 512,
    totalMemoryMb: 2048,
    processCount: 18,
    uptimeSeconds: 7200,
    agentVersion: 'ghost-sentry v0.1.0',
  });

  assert(node.nodeId === 'test-scraper-vps-01', 'Records and normalizes node identifier');
  assert(node.status === 'online', 'Marks normal resource node as online');
  assert(node.cpuUsagePct === 24.5, 'Preserves precision CPU usage metric');
  assert(node.memoryUsedMb === 512, 'Calculates memory allocation in MB');

  // 2. High CPU / RAM Alert Triggering
  const hotNode = infrastructureStore.recordNodeHeartbeat({
    nodeId: 'test-scraper-vps-overload',
    hostname: 'overloaded-worker.internal',
    cpuUsagePct: 96.2,
    memoryUsedMb: 1980,
    totalMemoryMb: 2048,
  });

  assert(hotNode.status === 'warning', 'Marks saturated node as warning status');
  const overview = infrastructureStore.getOverview();
  const highCpuAlert = overview.alerts.find(
    (a) => a.source === 'node:test-scraper-vps-overload' && a.type === 'high_cpu'
  );
  assert(highCpuAlert !== undefined, 'Automatically raises warning alert for CPU saturation (>90%)');

  // 3. Job Start & Completion Tracking
  const startedJob = infrastructureStore.recordJobStart({
    jobId: 'test-dentist-scraper',
    name: 'Unit Test Dentist Scraper',
    command: 'python3 -m scrapers.google_maps --niche dentist',
    nodeId: 'test-scraper-vps-01',
  });

  assert(startedJob.jobId === 'test-dentist-scraper', 'Registers active job execution');
  assert(startedJob.lastStatus === 'running', 'Sets job status to running');

  const finishedJob = infrastructureStore.recordJobFinish({
    jobId: 'test-dentist-scraper',
    nodeId: 'test-scraper-vps-01',
    status: 'success',
    durationMs: 14200,
    exitCode: 0,
  });

  assert(finishedJob.lastStatus === 'success', 'Updates job status to success on zero exit code');
  assert(finishedJob.lastDurationMs === 14200, 'Records execution duration in milliseconds');
  assert(finishedJob.lastExitCode === 0, 'Records command exit code');

  // 4. Job Failure & Critical Alert Generation
  const failedJob = infrastructureStore.recordJobFinish({
    jobId: 'test-dentist-scraper',
    nodeId: 'test-scraper-vps-01',
    status: 'failed',
    durationMs: 3100,
    exitCode: 1,
    errorSummary: 'Fatal: Proxy connection pool exhausted (HTTP 502)',
  });

  assert(failedJob.lastStatus === 'failed', 'Updates job status to failed');
  assert(failedJob.failureCount >= 1, 'Increments failure counter');

  const failAlert = infrastructureStore.getOverview().alerts.find(
    (a) => a.source === 'job:test-dentist-scraper' && a.type === 'job_failed'
  );
  assert(failAlert !== undefined, 'Creates critical incident alert for failed job');

  // 5. Rate Limit Log Detection (HTTP 429)
  const rateLimitLog = infrastructureStore.recordLog({
    nodeId: 'test-scraper-vps-01',
    level: 'WARN',
    jobId: 'test-dentist-scraper',
    message: 'Google Maps returned HTTP 429 Too Many Requests on page 4',
    matchedPattern: 'HTTP_429',
  });

  assert(rateLimitLog.matchedPattern === 'HTTP_429', 'Captures hazard pattern HTTP_429');
  const rateLimitAlert = infrastructureStore.getOverview().alerts.find(
    (a) => a.type === 'rate_limit_detected'
  );
  assert(rateLimitAlert !== undefined, 'Triggers automatic rate limit alert on 429 pattern');

  // 6. Alert Resolution
  if (rateLimitAlert) {
    const resolved = infrastructureStore.resolveAlert(rateLimitAlert.id);
    assert(resolved === true, 'Successfully resolves and acknowledges active alert');
  }

  // 7. Rust Binary Execution Check
  console.log('  ▶ Testing Rust ghost-sentry Binary Execution...');
  const rustBinPath = path.resolve(process.cwd(), '../scraper_backend/rust/ghost-sentry/target/release/ghost-sentry');
  if (!fs.existsSync(rustBinPath)) {
    console.log(`    ⏭️ [SKIP] Optional ghost-sentry binary not found at: ${rustBinPath}`);
    return { passed, failed };
  }

  assert(true, `Rust release binary exists at: ${rustBinPath}`);

  try {
    const statusOutput = execSync(`"${rustBinPath}" status`, { encoding: 'utf-8' });
    assert(statusOutput.includes('GHOST-SENTRY SYSTEM STATUS'), 'Executes ghost-sentry status CLI command');
    assert(statusOutput.includes('Hostname:'), 'Extracts local node hostname via Rust binary');
    assert(statusOutput.includes('CPU Usage:'), 'Samples CPU utilization in sub-10ms');
    assert(statusOutput.includes('Memory:'), 'Samples RAM footprint accurately');
  } catch (err) {
    assert(false, `Rust binary status execution failed: ${err}`);
  }

  // 8. Rust Command Wrapping (exec) Check against isolated ephemeral mock server (never mutates live localhost:3000)
  const mockServer = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address();
  const mockUrl =
    address && typeof address === 'object' ? `http://127.0.0.1:${address.port}` : 'http://127.0.0.1:0';

  try {
    const execOutput = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        rustBinPath,
        ['exec', '--server-url', mockUrl, '--job-id', 'unit-test-exec', '--name', 'Unit Test Exec', '--', 'echo', 'Rust Exec Verified'],
        { stdio: ['ignore', 'pipe', 'pipe'] }
      );
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString();
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolve(stdout + stderr);
        else reject(new Error(`ghost-sentry exited with code ${code}: ${stderr}`));
      });
    });
    assert(execOutput.includes('Rust Exec Verified'), 'Transparently executes child command and pipes stdout');
    assert(execOutput.includes('Job [unit-test-exec] finished with status=success'), 'Measures and sends finish telemetry');
  } catch (err) {
    assert(false, `Rust binary exec command failed: ${err}`);
  } finally {
    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
  }

  return { passed, failed };
  } finally {
    // Restore original infrastructure-state.json so unit tests never mutate live state
    if (hadStateFile && previousState !== null) {
      fs.writeFileSync(stateFilePath, previousState);
    } else if (!hadStateFile && fs.existsSync(stateFilePath)) {
      fs.unlinkSync(stateFilePath);
    }
  }
}
