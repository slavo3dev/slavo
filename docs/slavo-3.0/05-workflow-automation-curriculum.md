# 05 — Workflow Automation Curriculum

## 1. Purpose

Workflow automation is taught in **Automate Your Workflow**, **No-Code and Low-Code Automation**, **AI Automation & Agents**, and as elective modules inside profession tracks (e.g. "Automate one reporting task" in AI for Marketing). All of them draw on **one set of automation skills** in the shared graph. There is no separate automation engine.

Every automation skill has up to three **implementation levels**. The curriculum engine picks the level from the learner's coding preference ([03 §3.4](./03-onboarding-and-assessment-engine.md#34-the-coding-gate)):

| Level | Who | Builds with |
|---|---|---|
| **No-code** | `no_code` | Visual automation platforms, built-in app automations, spreadsheet features |
| **Low-code** | `open_to_low_code` | The same platforms plus formulas, expressions, simple scripts and webhooks |
| **Code** | `want_to_learn_code`, `already_code` | Scripts and APIs (TypeScript/Python), scheduled jobs, LLM APIs, agents |

Lessons teach **concepts that don't depend on a tool**. Exercises name example tools only in profession variants, and those examples go through the same resource verification as any other content.

## 2. Learning outcomes

The 3.0 scope's ten outcomes, each mapped to a skill in the graph:

| # | Learners can… | Skill ID | Evidence (success criterion) |
|---|---|---|---|
| 1 | **Identify repetitive processes** | `auto.identify-repetitive-work` | Lists 5 recurring tasks from their own week with frequency and minutes per run |
| 2 | **Map existing workflows** | `auto.map-a-workflow` | Produces a step map (who, what, input, output, tool) for one task |
| 3 | **Identify opportunities for AI and automation** | `auto.find-opportunities` | Marks each step automate / assist with AI / keep human, with a reason |
| 4 | **Select appropriate tools** | `auto.select-tools` | Compares 2 options against cost, data access, security and skill fit, then chooses one |
| 5 | **Understand triggers, actions, conditions and integrations** | `auto.triggers-actions` | Correctly labels the parts of 3 example automations |
| 6 | **Build and test automated workflows** | `auto.build-and-test` | Builds one workflow and runs it on 3 test cases including one failure |
| 7 | **Implement human approval and verification** | `auto.human-in-the-loop` | Adds an approval or review step before any external or irreversible action |
| 8 | **Protect confidential business information** | `data.confidentiality` (universal) | Classifies the data in their workflow and applies a handling rule for each class |
| 9 | **Measure time savings and operational impact** | `auto.measure-impact` | Records the before/after time per run and error count for 2 weeks |
| 10 | **Document completed projects** | `auto.document-project` | Writes a one-page project record: problem, workflow, safeguards, results, next steps |

Dependency order (hard edges):

```
1 identify ─► 2 map ─► 3 opportunities ─► 4 select tools ─► 5 triggers/actions ─► 6 build & test ─► 9 measure ─► 10 document
                              │                                                        ▲
                         8 confidentiality ───────────────────────────────► 7 human approval
```

## 3. Module outline

| Module | Skills | No-code exercise | Low-code exercise | Code exercise |
|---|---|---|---|---|
| **Find the work** | 1, 2 | Time log + workflow map template | Same | Same |
| **Choose what to automate** | 3, 8 | Opportunity matrix; data classification sheet | Same | Same + threat notes for API keys |
| **Pick the tool** | 4 | Compare two no-code platforms | Compare no-code vs. low-code | Compare platform vs. custom script |
| **Automation anatomy** | 5 | Label trigger/condition/action in screenshots of flows | Write a filter expression | Read a webhook handler |
| **Build it** | 6, 7 | Build a 3-step flow with an approval step | Add a formula transform and a webhook | Script with an API call, retries and an approval queue |
| **AI inside the workflow** | 3, 6, 7 | Add an AI summarization step with human review | Add a structured-output prompt and validation | Call an LLM API with schema validation and evaluation cases |
| **Prove it** | 9, 10 | Before/after log; project record | Same | Same + logs and error rates |

## 4. Profession variants

The same skills with examples from the learner's job:

| Profession | Example workflow to automate | Safeguard emphasized |
|---|---|---|
| Marketing | Weekly campaign performance report | Don't publish AI copy without review; brand claims verified |
| Finance and Accounting | Invoice intake → categorization → approval | No client financial data in unapproved tools; approval before posting |
| Sales | New lead → research summary → CRM note | No personal data enrichment beyond policy |
| Human Resources | Interview scheduling and candidate updates | No AI screening decisions; fairness and privacy review |
| Project Management | Status report from task tracker updates | Human sign-off before sending to stakeholders |
| Business Owner | Customer inquiry triage | Escalation rules for complaints and refunds |
| Content Creator | Repurpose one long video into 5 posts | Rights, disclosure of AI use |
| Data Analysis | Scheduled data pull → cleaning → dashboard refresh | Data minimization; audit trail |

## 5. Automation project template

Every automation track's project and capstone uses this structure, which is also what skill 10 teaches:

1. **Problem:** the task, how often, minutes per run, who does it.
2. **Current workflow map.**
3. **Opportunity analysis:** automate / assist / keep human, per step.
4. **Data classification and handling rules.**
5. **Tool choice and why.**
6. **Design:** trigger, conditions, actions, integrations, approval step.
7. **Tests:** normal case, edge case, failure case and the result of each.
8. **Results:** before/after time, errors, over at least 2 weeks of use.
9. **Risks and safeguards.**
10. **Next improvement.**

Learners may publish a redacted version to the Porch as a project share. The full record stays private by default.

## 6. Safety rules built into the content

- Exercises use **synthetic data** supplied by Slavo. Learners are told not to use real confidential data in practice tasks.
- Any step that sends messages, moves money, changes records or publishes content must have a **human approval** step in exercises and projects.
- AI steps must have a **verification** step (from AI From Zero Day 1: "keep a human checkpoint").
- Lessons cover account security basics: API keys out of documents and spreadsheets, least-privilege connections, revoking access.
- Learners are reminded to follow their employer's policies on AI and automation tools.
