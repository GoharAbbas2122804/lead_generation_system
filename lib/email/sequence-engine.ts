// lib/email/sequence-engine.ts — Drip Campaign Automation Engine

export interface SequenceStep {
  stepNumber: number;
  delayDays: number;
  template: {
    serviceDescription: string;
    goal: string;
    tone: string;
  };
  subject?: string;
}

export interface SequenceDefinition {
  id?: string;
  name: string;
  steps: SequenceStep[];
}

export const DEFAULT_SEQUENCES: SequenceDefinition[] = [
  {
    name: 'Google Maps Lead — Web & Growth Outreach',
    steps: [
      {
        stepNumber: 1,
        delayDays: 0,
        template: {
          serviceDescription: 'Modern website makeover & local SEO optimization',
          goal: 'Book a 15-minute quick strategy call',
          tone: 'friendly, direct, concise',
        },
      },
      {
        stepNumber: 2,
        delayDays: 3,
        template: {
          serviceDescription: 'Quick follow-up highlighting mobile website load speed & missing review badges',
          goal: 'Get a quick reply or feedback',
          tone: 'helpful, non-pushy',
        },
      },
      {
        stepNumber: 3,
        delayDays: 5,
        template: {
          serviceDescription: 'Final value-add offering a free competitor analysis audit',
          goal: 'Last attempt to engage before closing ticket',
          tone: 'casual breakup email',
        },
      },
    ],
  },
];
