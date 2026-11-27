'use client';

import Link from 'next/link';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  History,
  Mail,
  Play,
  Send,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { getAiOverrideConfig } from '@/lib/email/email-studio-helpers';
import { useEmailStudio } from '@/lib/email/use-email-studio';
import { DeliverabilityHealthCockpit } from '@/components/email/deliverability-health-cockpit';
import { CampaignPreFlightModal } from '@/components/email/campaign-preflight-modal';
import { CampaignAudienceStep } from '@/components/email/campaign-audience-step';
import { CampaignSequenceStep } from '@/components/email/campaign-sequence-step';
import { CampaignReviewStep } from '@/components/email/campaign-review-step';
import { SingleDispatchPanel } from '@/components/email/single-dispatch-panel';
import { CampaignHistoryPanel } from '@/components/email/campaign-history-panel';
import { EmailSettingsPanel } from '@/components/email/email-settings-panel';
import { PersonalizedLeadsDrawer } from '@/components/personalized-leads-drawer';

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export default function EmailEnginePage() {
  const s = useEmailStudio();

  return (
    <div className="page-stack space-y-6">
      <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[var(--ink-primary)] flex items-center gap-2.5">
            <Mail size={22} className="text-[var(--signal-emerald)]" aria-hidden="true" />
            <span>Email Sequence &amp; Deliverability Studio</span>
          </h1>
          <p className="mt-1 max-w-2xl text-xs md:text-sm text-[var(--ink-secondary)]">
            Build branching outreach sequences, verify live domain DNS records, and launch through pre-flight checked inbox pools.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/dashboard/brain"
            className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1.5 text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 ${FOCUS_RING_CLASS}`}
          >
            <Brain size={13} className="text-[var(--signal-emerald)]" aria-hidden="true" />
            <span>{s.brain?.personal.name || 'Second Brain'}</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1.5 font-mono text-[var(--ink-secondary)]">
            <Users size={13} className="text-[var(--signal-emerald)]" aria-hidden="true" />
            <span>{s.allLeads.length} Leads</span>
          </span>
        </div>
      </section>

      {s.notification && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-[14px] border px-4 py-2.5 text-xs ${
            s.notification.type === 'success'
              ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
              : 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/12 text-[var(--signal-crimson)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {s.notification.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{s.notification.text}</span>
          </div>
          <button type="button" onClick={() => s.setNotification(null)} aria-label="Dismiss notification" className={`cursor-pointer ${FOCUS_RING_CLASS}`}>
            <X size={13} />
          </button>
        </div>
      )}

      <nav aria-label="Email engine views" className="flex items-center gap-2 overflow-x-auto border-b border-[var(--surface-hairline)] pb-3 text-xs font-medium">
        {(
          [
            { id: 'campaign-studio', label: 'Sequence Studio', icon: Play, badge: s.eligibleLeads.length },
            { id: 'single', label: '1-on-1 Dispatch', icon: Send },
            { id: 'history', label: `History (${s.campaigns.length})`, icon: History },
            { id: 'settings', label: 'Deliverability & Pools', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = s.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => s.setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition-colors duration-150 cursor-pointer shrink-0 ${
                tab.id === 'settings' ? 'ml-auto' : ''
              } ${
                active
                  ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold'
                  : 'border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              } ${FOCUS_RING_CLASS}`}
            >
              <Icon size={13} aria-hidden="true" />
              <span>{tab.label}</span>
              {'badge' in tab && tab.badge > 0 && (
                <span className="rounded-full bg-[var(--signal-emerald)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--signal-emerald-ink)]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {s.activeTab === 'campaign-studio' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-3 md:grid-cols-3">
            {[
              { step: 1 as const, title: '1. Target Audience', sub: `${s.eligibleLeads.length} eligible of ${s.selectedLeadIds.size} selected` },
              { step: 2 as const, title: '2. Sequence Flowchart', sub: `${s.emailStepNodes.length} steps, ${s.spintaxPermutations} variants` },
              { step: 3 as const, title: '3. Pre-Flight & Launch', sub: `${s.provider} (${s.delaySeconds}s throttle)` },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => s.setCampaignStep(item.step)}
                className={`rounded-[14px] border px-4 py-3 text-left transition-colors duration-150 cursor-pointer ${
                  s.campaignStep === item.step
                    ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)]'
                    : 'border-[var(--surface-hairline)] bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                } ${FOCUS_RING_CLASS}`}
              >
                <div className="text-xs font-medium">{item.title}</div>
                <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-tertiary)] truncate">{item.sub}</div>
              </button>
            ))}
          </div>

          {s.campaignStep === 1 && (
            <CampaignAudienceStep
              lists={s.lists}
              allLeadsCount={s.allLeads.length}
              selectedListId={s.selectedListId}
              onSelectListId={s.setSelectedListId}
              leadSearch={s.leadSearch}
              onLeadSearchChange={s.setLeadSearch}
              visibleLeads={s.visibleLeadsInList}
              selectedLeadIds={s.selectedLeadIds}
              suppressedEmailSet={s.suppressedEmailSet}
              onToggleLead={(id) =>
                s.setSelectedLeadIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
              onSelectAll={() => s.setSelectedLeadIds(new Set(s.visibleLeadsInList.map((l) => l.id)))}
              onSelectVerifiedOnly={() =>
                s.setSelectedLeadIds(new Set(s.visibleLeadsInList.filter((l) => Boolean(l.email || l.emails?.[0])).map((l) => l.id)))
              }
              onDeselectAll={() => s.setSelectedLeadIds(new Set())}
              onContinue={() => s.setCampaignStep(2)}
            />
          )}

          {s.campaignStep === 2 && (
            <CampaignSequenceStep
              sequences={s.sequences}
              activeSequenceId={s.activeSequenceId}
              onSelectSavedSequence={s.handleSelectSavedSequence}
              onCreateNewSequence={s.handleCreateNewSequence}
              sequenceName={s.sequenceName}
              onSequenceNameChange={s.setSequenceName}
              sequenceNodes={s.sequenceNodes}
              onSequenceNodesChange={s.setSequenceNodes}
              selectedStepId={s.selectedStepId}
              onSelectStepId={s.setSelectedStepId}
              onSaveSequence={s.handleSaveSequence}
              savingSequence={s.savingSequence}
              audienceCount={s.eligibleLeads.length}
              brain={s.brain}
              selectedServiceId={s.selectedServiceId}
              onSelectService={(id) => {
                s.setSelectedServiceId(id);
                const found = s.brain?.services.find((srv) => srv.id === id);
                if (found) s.setServicePitch(found.pitchHook || found.description);
              }}
              servicePitch={s.servicePitch}
              onServicePitchChange={s.setServicePitch}
              autonomousBrainMode={s.autonomousBrainMode}
              onAutonomousBrainModeChange={s.setAutonomousBrainMode}
              personalizedDrafts={s.personalizedDrafts}
              onOpenPersonalizeDrawer={() => s.setIsPersonalizeDrawerOpen(true)}
              onGenerateBrainDraft={s.handleGenerateBrainDraft}
              generatingAiCopy={s.generatingAiCopy}
              showSpintaxStudio={s.showSpintaxStudio}
              onToggleSpintaxStudio={() => s.setShowSpintaxStudio((v) => !v)}
              sampleLead={s.sampleLead}
              onBack={() => s.setCampaignStep(1)}
              onContinue={() => s.setCampaignStep(3)}
            />
          )}

          {s.campaignStep === 3 && (
            <CampaignReviewStep
              campaignName={s.sequenceName}
              onCampaignNameChange={s.setSequenceName}
              provider={s.provider}
              onProviderChange={s.setProvider}
              delaySeconds={s.delaySeconds}
              onDelaySecondsChange={s.setDelaySeconds}
              inboxPool={s.inboxPool}
              gmailConnected={s.gmailConnected}
              gmailEmail={s.gmailEmail}
              totalSelectedCount={s.selectedLeads.length}
              eligibleCount={s.eligibleLeads.length}
              suppressedExcludedCount={s.suppressedExcludedCount}
              missingEmailCount={s.missingEmailCount}
              sequenceStepsCount={s.emailStepNodes.length}
              isExecuting={s.isExecuting}
              executionProgress={s.executionProgress}
              onBack={() => s.setCampaignStep(2)}
              onOpenPreflight={() => s.setPreflightOpen(true)}
            />
          )}
        </div>
      )}

      {s.activeTab === 'single' && (
        <SingleDispatchPanel
          leads={s.allLeads}
          brain={s.brain}
          selectedServiceId={s.selectedServiceId}
          servicePitch={s.servicePitch}
          gmailConnected={s.gmailConnected}
          gmailEmail={s.gmailEmail}
          aiOverrideConfig={getAiOverrideConfig()}
          onNotify={s.notify}
          onRefresh={s.refreshData}
        />
      )}

      {s.activeTab === 'history' && <CampaignHistoryPanel campaigns={s.campaigns} onRefresh={s.refreshData} />}

      {s.activeTab === 'settings' && (
        <div className="space-y-6">
          <DeliverabilityHealthCockpit
            inboxes={s.inboxPool}
            dnsReport={s.dnsReport}
            onDnsReportChange={s.setDnsReport}
            bounceRatePct={s.bounceMetrics.bounceRatePct}
            bouncedCount={s.bounceMetrics.bouncedCount}
            totalSentCount={s.bounceMetrics.totalSentCount}
            onRefresh={s.refreshData}
            onAddInbox={() => document.getElementById('connect-inbox-section')?.scrollIntoView({ behavior: 'smooth' })}
          />
          <EmailSettingsPanel
            lists={s.lists}
            gmailConnected={s.gmailConnected}
            gmailEmail={s.gmailEmail}
            gmailModalOpen={s.gmailModalOpen}
            onGmailModalOpenChange={s.setGmailModalOpen}
            onRefresh={s.refreshData}
            onNotify={s.notify}
            onListCreated={(id) => s.setSelectedListId(id)}
            onListDeleted={(id) => {
              if (s.selectedListId === id) s.setSelectedListId('');
            }}
          />
        </div>
      )}

      <CampaignPreFlightModal
        isOpen={s.preflightOpen}
        onClose={() => s.setPreflightOpen(false)}
        onConfirmLaunch={s.handleConfirmLaunch}
        isLaunching={s.isExecuting}
        campaignName={s.sequenceName}
        provider={s.provider}
        gmailConnected={s.gmailConnected}
        totalSelectedCount={s.selectedLeads.length}
        suppressedExcludedCount={s.suppressedExcludedCount}
        missingEmailCount={s.missingEmailCount}
        eligibleRecipientCount={s.eligibleLeads.length}
        unverifiedRecipientCount={s.unverifiedRecipientCount}
        dnsReport={s.dnsReport}
        spintaxPermutations={s.spintaxPermutations}
        inboxes={s.inboxPool}
        onGoToDeliverability={() => s.setActiveTab('settings')}
      />

      <PersonalizedLeadsDrawer
        isOpen={s.isPersonalizeDrawerOpen}
        onClose={() => s.setIsPersonalizeDrawerOpen(false)}
        leads={s.selectedLeads.length > 0 ? s.selectedLeads : s.visibleLeadsInList}
        brain={s.brain}
        servicePitch={s.servicePitch}
        drafts={s.personalizedDrafts}
        onUpdateDraft={(leadId, updated) =>
          s.setPersonalizedDrafts((prev) => (prev[leadId] ? { ...prev, [leadId]: { ...prev[leadId], ...updated } } : prev))
        }
        onGenerateBatch={s.handleBatchPersonalize}
        isGeneratingBatch={s.isBatchGenerating}
        onGenerateSingle={s.handleSinglePersonalize}
        generatingSingleId={s.generatingSingleLeadId}
      />
    </div>
  );
}
