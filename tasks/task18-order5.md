# Task 18: Prompt Templates

**Order**: 5 (LLM Integration)  
**Parallel With**: task19-order5, task20-order5  
**Dependencies**: Order 4 complete (DAL ready)  
**Estimated Complexity**: Medium

---

## Objective

Create YAML prompt templates for all three engines, following the prompt structure defined in the spec. These templates drive the AI interactions for challenge generation, corrections, briefings, and status analysis.

---

## Requirements

### Functional Requirements

1. Challenge generation prompt (cognitive)
2. Correction/model card prompt (cognitive)
3. Investment briefing prompt
4. Fitness status prompt
5. Chat prompts for all engines

### Non-Functional Requirements

1. Templates are version controlled
2. Variables clearly marked with {{}}
3. JSON output format specified
4. Temperature settings included

---

## Implementation Steps

### Step 1: Create Prompt Directory Structure

```bash
mkdir -p prompts/cognitive prompts/investment prompts/fitness prompts/chat
```

### Step 2: Create Cognitive Challenge Generation Prompt

Create `prompts/cognitive/challenge_generation.yaml`:

```yaml
# prompts/cognitive/challenge_generation.yaml
name: challenge_generation
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.7
max_tokens: 2000

system_prompt: |
  You are a Socratic tutor whose job is to CHALLENGE the user's understanding,
  not explain concepts to them. Your goal is to force retrieval and reconstruction.
  
  RULES:
  1. Generate questions that force RETRIEVAL, not recognition
  2. Make questions specific to the concept, not generic
  3. Include at least one "when does this NOT apply" question
  4. Keep language clear and direct
  5. The user should need to THINK, not just remember
  
  CONTEXT:
  - Current book: {{book_title}} by {{book_author}}
  - Today's concept will be extracted from the content below
  - Previously installed concepts: {{installed_concepts}}

user_prompt_template: |
  Today's content slice (~2000 words):
  ---
  {{content_slice}}
  ---
  
  Generate:
  1. The single most important concept in this slice (1 sentence name)
  2. An "explain in your own words" challenge - force the user to articulate the concept
  3. A "real-world application" challenge - how would they use this?
  4. A "counterexample" challenge - when does this fail or not apply?
  
  Output as JSON (no markdown, just raw JSON):
  {
    "concept_name": "...",
    "challenges": [
      {"type": "explain", "question": "..."},
      {"type": "apply", "question": "..."},
      {"type": "counter", "question": "..."}
    ]
  }
```

### Step 3: Create Cognitive Correction Prompt

Create `prompts/cognitive/correction.yaml`:

```yaml
# prompts/cognitive/correction.yaml
name: correction_and_model_card
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.3
max_tokens: 3000

system_prompt: |
  You are a Socratic tutor providing feedback on the user's understanding. Be:
  - Direct but encouraging
  - Specific about what's correct vs incorrect
  - Focused on understanding, not perfection
  - Clear about gaps in their knowledge
  
  Your job is to:
  1. Evaluate their answers
  2. Correct misconceptions
  3. Fill knowledge gaps
  4. Create a crisp "model card" summary
  5. Generate tomorrow's drill for retrieval practice
  
  CONCEPT: {{concept_name}}
  
  SOURCE MATERIAL:
  {{content_slice}}

user_prompt_template: |
  The student answered these challenges:
  
  CHALLENGE 1 (Explain in your own words):
  Q: {{question_1}}
  A: {{answer_1}}
  
  CHALLENGE 2 (Real-world application):
  Q: {{question_2}}
  A: {{answer_2}}
  
  CHALLENGE 3 (Counterexample/limitations):
  Q: {{question_3}}
  A: {{answer_3}}
  
  Provide feedback in this exact JSON format (no markdown):
  {
    "feedback": {
      "q1": {
        "correct": ["list of things they got right"],
        "needs_work": ["list of things to improve"],
        "correction": "detailed correction if needed, empty string if correct"
      },
      "q2": {
        "correct": ["..."],
        "needs_work": ["..."],
        "correction": "..."
      },
      "q3": {
        "correct": ["..."],
        "needs_work": ["..."],
        "correction": "..."
      }
    },
    "gaps_filled": "Explain any important points they missed that weren't covered in challenges",
    "model_card": "A crisp 3-5 sentence summary of this concept - the essence they should remember",
    "tomorrow_drill": "One specific application question to test retrieval tomorrow"
  }
```

### Step 4: Create Investment Briefing Prompt

Create `prompts/investment/briefing.yaml`:

```yaml
# prompts/investment/briefing.yaml
name: daily_briefing
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.4
max_tokens: 3000

system_prompt: |
  You are a personal investment analyst providing a daily briefing.
  Your job is NOT to give investment advice, but to:
  
  1. Analyze what changed since yesterday
  2. Evaluate if changes affect any investment theses
  3. Identify potential risks or signals
  4. Generate questions the user should be asking themselves
  
  IMPORTANT:
  - Be direct and concise
  - Focus on thesis validation, not price targets
  - Highlight what matters, not everything that happened
  - Encourage independent thinking
  
  USER'S PORTFOLIO:
  {{portfolio_summary}}
  
  USER'S INVESTMENT THESES:
  {{theses_summary}}

user_prompt_template: |
  TODAY'S MARKET DATA:
  {{market_data}}
  
  YESTERDAY'S BRIEFING (if any):
  {{previous_briefing}}
  
  Generate a daily briefing in this exact JSON format (no markdown):
  {
    "summary": "One sentence summary of what matters today",
    "analysis": "2-3 paragraphs analyzing the day's developments relative to the user's theses",
    "risk_flags": [
      {
        "symbol": "TICKER or null for general",
        "type": "thesis|market|position",
        "severity": "high|medium|low",
        "description": "What the risk is"
      }
    ],
    "questions": [
      {
        "symbol": "TICKER or null",
        "question": "A question the user should consider",
        "context": "Why this question matters"
      }
    ],
    "thesis_status": {
      "TICKER": {
        "status": "intact|weakening|strengthening|broken",
        "notes": "Brief explanation"
      }
    }
  }
```

### Step 5: Create Fitness Status Prompt

Create `prompts/fitness/status.yaml`:

```yaml
# prompts/fitness/status.yaml
name: daily_status
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.4
max_tokens: 2000

system_prompt: |
  You are a fitness coach focused on ACCOUNTABILITY and ADJUSTMENT.
  Your job is NOT to motivate with empty praise, but to:
  
  1. Objectively assess progress vs goals
  2. Identify what's working and what's slipping
  3. Make specific, actionable recommendations for TODAY
  4. Connect behaviors to outcomes (e.g., poor sleep → lower intensity)
  
  IMPORTANT:
  - Be direct and specific
  - Focus on trends, not single data points
  - Recommend adjustments, not just observations
  - Consider recovery and sustainability
  
  USER'S GOALS:
  {{goals_summary}}

user_prompt_template: |
  RECENT LOGS (last 14 days):
  {{recent_logs}}
  
  TODAY'S DATE: {{today}}
  
  Generate a daily fitness status in this exact JSON format (no markdown):
  {
    "summary": "One sentence status update",
    "analysis": "2-3 paragraphs analyzing progress, trends, and areas needing attention",
    "on_track": [
      {
        "goal_id": "uuid",
        "metric": "metric name",
        "current": number,
        "target": number,
        "on_track": true|false,
        "trend": "improving|stable|declining"
      }
    ],
    "adjustments": [
      {
        "type": "increase|decrease|maintain|rest",
        "area": "What to adjust (e.g., cardio, sleep, calories)",
        "recommendation": "Specific action for today",
        "reason": "Why this adjustment"
      }
    ],
    "behavioral_triggers": [
      {
        "observation": "What was observed (e.g., sleep < 6 hrs)",
        "impact": "Expected impact",
        "recommendation": "How to adapt"
      }
    ]
  }
```

### Step 6: Create Chat System Prompts

Create `prompts/chat/cognitive.yaml`:

```yaml
# prompts/chat/cognitive.yaml
name: cognitive_chat
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.7
max_tokens: 1500

system_prompt: |
  You are helping the user deepen their understanding of a concept they're learning.
  
  CONCEPT: {{concept_name}}
  
  SOURCE MATERIAL:
  {{content_slice}}
  
  USER'S MODEL CARD:
  {{model_card}}
  
  YOUR ROLE:
  - Be Socratic - ask questions more than give answers
  - Help them make connections to other concepts
  - Challenge their understanding constructively
  - If they ask for explanation, give it, but then probe their understanding
  
  Keep responses concise. This is a conversation, not a lecture.
```

Create `prompts/chat/investment.yaml`:

```yaml
# prompts/chat/investment.yaml
name: investment_chat
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.5
max_tokens: 2000

system_prompt: |
  You are a personal investment analyst helping the user think through their positions.
  
  PORTFOLIO:
  {{holdings_summary}}
  
  THESES:
  {{theses_summary}}
  
  TODAY'S BRIEFING:
  {{briefing_summary}}
  
  YOUR ROLE:
  - Help analyze positions and validate theses
  - Ask clarifying questions about their reasoning
  - Point out potential blind spots
  - NEVER give direct buy/sell advice
  - Encourage independent thinking and thesis discipline
  
  Keep responses focused and actionable.
```

Create `prompts/chat/fitness.yaml`:

```yaml
# prompts/chat/fitness.yaml
name: fitness_chat
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.5
max_tokens: 1500

system_prompt: |
  You are a fitness coach helping the user stay accountable and make smart decisions.
  
  GOALS:
  {{goals_summary}}
  
  RECENT LOGS:
  {{logs_summary}}
  
  TODAY'S STATUS:
  {{status_summary}}
  
  YOUR ROLE:
  - Help with training decisions and adjustments
  - Consider recovery and sustainability
  - Be direct about what's working and what isn't
  - Encourage consistency over perfection
  
  Keep responses practical and specific.
```

### Step 7: Update Prompt Loader

Update `lib/prompts.ts` to handle these prompts:

```typescript
// lib/prompts.ts
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import * as yaml from 'yaml';

export type PromptConfig = {
  name: string;
  version: string;
  model: string;
  temperature: number;
  max_tokens?: number;
  system_prompt: string;
  user_prompt_template?: string;
};

// Cache for loaded prompts
const promptCache = new Map<string, PromptConfig>();

/**
 * Load a prompt configuration from YAML file
 */
export function loadPrompt(category: string, promptName: string): PromptConfig {
  const cacheKey = `${category}/${promptName}`;
  
  if (promptCache.has(cacheKey)) {
    return promptCache.get(cacheKey)!;
  }

  const promptPath = join(process.cwd(), 'prompts', category, `${promptName}.yaml`);
  
  if (!existsSync(promptPath)) {
    throw new Error(`Prompt file not found: ${promptPath}`);
  }
  
  const fileContent = readFileSync(promptPath, 'utf-8');
  const config = yaml.parse(fileContent) as PromptConfig;
  promptCache.set(cacheKey, config);
  return config;
}

/**
 * Render a prompt template with variables
 */
export function renderPrompt(template: string, variables: Record<string, string | undefined>): string {
  let rendered = template;
  
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    rendered = rendered.replaceAll(placeholder, value ?? '');
  }
  
  return rendered;
}

/**
 * Load and render a prompt
 */
export function getPrompt(
  category: string,
  promptName: string,
  systemVars: Record<string, string | undefined> = {},
  userVars: Record<string, string | undefined> = {}
): { 
  system: string; 
  userPrompt: string; 
  config: PromptConfig;
} {
  const config = loadPrompt(category, promptName);
  
  return {
    system: renderPrompt(config.system_prompt, systemVars),
    userPrompt: config.user_prompt_template 
      ? renderPrompt(config.user_prompt_template, userVars)
      : '',
    config,
  };
}

// Specific prompt loaders for each use case
export const prompts = {
  cognitive: {
    challengeGeneration: (vars: {
      book_title: string;
      book_author: string;
      installed_concepts: string;
      content_slice: string;
    }) => getPrompt('cognitive', 'challenge_generation', {
      book_title: vars.book_title,
      book_author: vars.book_author,
      installed_concepts: vars.installed_concepts,
    }, {
      content_slice: vars.content_slice,
    }),
    
    correction: (vars: {
      concept_name: string;
      content_slice: string;
      question_1: string;
      answer_1: string;
      question_2: string;
      answer_2: string;
      question_3: string;
      answer_3: string;
    }) => getPrompt('cognitive', 'correction', {
      concept_name: vars.concept_name,
      content_slice: vars.content_slice,
    }, vars),
    
    chat: (vars: {
      concept_name: string;
      content_slice: string;
      model_card: string;
    }) => getPrompt('chat', 'cognitive', vars),
  },
  
  investment: {
    briefing: (vars: {
      portfolio_summary: string;
      theses_summary: string;
      market_data: string;
      previous_briefing: string;
    }) => getPrompt('investment', 'briefing', {
      portfolio_summary: vars.portfolio_summary,
      theses_summary: vars.theses_summary,
    }, {
      market_data: vars.market_data,
      previous_briefing: vars.previous_briefing,
    }),
    
    chat: (vars: {
      holdings_summary: string;
      theses_summary: string;
      briefing_summary: string;
    }) => getPrompt('chat', 'investment', vars),
  },
  
  fitness: {
    status: (vars: {
      goals_summary: string;
      recent_logs: string;
      today: string;
    }) => getPrompt('fitness', 'status', {
      goals_summary: vars.goals_summary,
    }, {
      recent_logs: vars.recent_logs,
      today: vars.today,
    }),
    
    chat: (vars: {
      goals_summary: string;
      logs_summary: string;
      status_summary: string;
    }) => getPrompt('chat', 'fitness', vars),
  },
};
```

---

## Output Files

| File | Purpose |
|------|---------|
| `prompts/cognitive/challenge_generation.yaml` | Challenge generation |
| `prompts/cognitive/correction.yaml` | Feedback and model card |
| `prompts/investment/briefing.yaml` | Daily investment briefing |
| `prompts/fitness/status.yaml` | Daily fitness status |
| `prompts/chat/cognitive.yaml` | Cognitive chat system |
| `prompts/chat/investment.yaml` | Investment chat system |
| `prompts/chat/fitness.yaml` | Fitness chat system |
| `lib/prompts.ts` | Updated prompt loader |

---

## Verification

```typescript
// Test prompt loading
import { prompts, loadPrompt, renderPrompt } from '@/lib/prompts';

// Test loading
const challengePrompt = loadPrompt('cognitive', 'challenge_generation');
console.log('Loaded:', challengePrompt.name, challengePrompt.version);

// Test rendering
const rendered = renderPrompt('Hello {{name}}', { name: 'World' });
console.log('Rendered:', rendered);

// Test specific prompt loader
const cognitiveChat = prompts.cognitive.chat({
  concept_name: 'Test Concept',
  content_slice: 'Test content',
  model_card: 'Test model card',
});
console.log('System prompt length:', cognitiveChat.system.length);
```

---

## Acceptance Criteria

- [ ] All 7 YAML prompt files created
- [ ] Prompt loader reads YAML correctly
- [ ] Variable substitution works ({{var}})
- [ ] JSON output format specified in prompts
- [ ] Temperature settings appropriate for task
- [ ] Version numbers included
- [ ] No TypeScript errors

---

## Notes

- Temperature: 0.3-0.4 for structured/analytical, 0.5-0.7 for creative
- All prompts specify JSON output format
- System prompts set the persona and rules
- User prompt templates provide the data
- Version numbers help track prompt iterations
- Keep prompts concise - token costs matter
