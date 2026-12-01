# Norm Usage Study: September 1 to November 30, 2026

Source: production MongoDB (messages, conversations, transactions, users, agents, skills, files, memory entries). Read-only queries. Data runs through Nov 30, 2026 at about 2:40 PM ET, so the last week is partial. All days and hours are in America/New_York. Users are pseudonymized (U01, U02 …) and no prompt text is quoted.

## 1. Summary

- **106 people used Norm** (sent at least one message) out of 127 registered accounts (83%). 90 of them started after Sep 1; 16 had tried it before.
- **4,192 prompts across 1,201 conversations.** Volume peaked in October (1,835 prompts) and fell in November (1,287), partly because of Thanksgiving week.
- **Growth in people has slowed.** First-time users per month: 49 (Sep), 29 (Oct), 12 (Nov). Weekly active users peaked at 40 in late October and sat at 28 to 34 in November.
- **Usage is shallow for most and deep for a few.** Median user sent 6 prompts. 37% were active on a single day. 14 users (13%) sent 100+ prompts, and the top 10 account for 57% of all prompts.
- **99.8% of conversations run through an agent.** "Norm Assistant" handles 74% of conversations and was used by 102 of the 106 users.
- **Estimated model spend is about $161** for the period ($39 Sep, $81 Oct, $41 Nov). 98% of tokens are prompt (input) tokens: the median reply sends about 21,700 tokens of context to produce about 370 tokens of answer.
- **Reliability:** 96 error messages across 20 users (2.3% of replies). 85 of them are Azure rate limits.

## 2. Definitions and caveats

| Term | Meaning here |
|---|---|
| Active user | Sent at least one prompt in the period. Logins without a prompt are not counted. |
| DAU / WAU / MAU | Distinct users who sent a prompt that day / ISO week (Mon to Sun) / month. |
| Spend | `tokenValue / 1,000,000` from LibreChat's transaction ledger (LibreChat credits at $1 per million). This is a list-price estimate, not the Azure invoice. Compare against Azure Cost Management before using it for budgeting. |
| Token counts | `rawAmount` of prompt and completion transactions. Cached-token discounts are not separated. |

Things that can skew the numbers:

- **Team and test traffic is included.** 4 of the top 8 users are admin accounts, and there are agents named "Dev Agent", "Magic Box (dev)" and "Next Admin".
- **Deleted conversations are not visible**, so activity is slightly under-counted.
- The first week row (Aug 31) only counts Sep 1 to Sep 6.
- Only the `messages`, `transactions`, and related collections were used. Container logs and HTTP access logs were not analyzed, so there is no data on login counts, page views or client-side errors.

## 3. Users and engagement

### 3.1 Accounts

| Metric | Value |
|---|---|
| Registered accounts | 127 (7 admin, 120 user) |
| Registered since Sep 1 | 106 (Sep 59, Oct 29, Nov 18) |
| Active since Sep 1 | 106 (83.5% of registered) |
| First message ever, by month | Sep 49, Oct 29, Nov 12 |

### 3.2 Active users over time

| Month | MAU | Avg weekday DAU | DAU/MAU | Prompts | Conversations |
|---|---|---|---|---|---|
| Sep | 62 | 8.4 | 14% | 1,070 | 355 |
| Oct | 71 | 13.8 | 19% | 1,835 | 499 |
| Nov | 59 | 10.7 | 18% | 1,287 | 340 |

Peak day: Oct 20 with 20 active users. Overall average is 11 active users per weekday.

Month-to-month retention (share of one month's users who return the next month): **Sep to Oct 62.9%, Oct to Nov 63.4%.**

| Week starting (Mon) | Active users | Prompts | Conversations |
|---|---|---|---|
| Aug 31 (from Sep 1) | 25 | 197 | 79 |
| Sep 7 | 31 | 261 | 82 |
| Sep 14 | 20 | 153 | 54 |
| Sep 21 | 23 | 188 | 61 |
| Sep 28 | 37 | 361 | 128 |
| Oct 5 | 34 | 267 | 100 |
| Oct 12 | 35 | 411 | 120 |
| Oct 19 | 40 | 482 | 124 |
| Oct 26 | 40 | 586 | 145 |
| Nov 2 | 28 | 367 | 102 |
| Nov 9 | 30 | 330 | 85 |
| Nov 16 | 34 | 426 | 116 |
| Nov 23 (Thanksgiving) | 18 | 137 | 46 |
| Nov 30 (Monday only, partial) | 6 | 26 | 8 |

### 3.3 Depth of use

Prompts per active user: median 6, 90th percentile 128, maximum 533.

| Prompts sent | Users | Share |
|---|---|---|
| 1 to 4 | 41 | 39% |
| 5 to 19 | 31 | 29% |
| 20 to 49 | 11 | 10% |
| 50 to 99 | 9 | 8% |
| 100+ | 14 | 13% |

| Days active | Users | Share |
|---|---|---|
| 1 day | 39 | 37% |
| 2 to 4 days | 26 | 25% |
| 5 to 14 days | 27 | 25% |
| 15 to 29 days | 7 | 7% |
| 30+ days | 7 | 7% |

Concentration: the top user sent 12.7% of all prompts, the top 3 sent 26%, the top 5 sent 37%, the top 10 sent 57%.

| User | Role | Prompts | Conversations | Active days |
|---|---|---|---|---|
| U01 | Admin | 533 | 109 | 41 |
| U02 | User | 301 | 42 | 33 |
| U03 | User | 269 | 36 | 3 |
| U04 | User | 234 | 90 | 39 |
| U05 | User | 231 | 95 | 30 |
| U06 | Admin | 207 | 71 | 26 |
| U07 | Admin | 184 | 74 | 33 |
| U08 | Admin | 162 | 57 | 30 |
| U09 | User | 155 | 31 | 6 |
| U10 | User | 129 | 26 | 21 |

U03 and U09 sent 269 and 155 prompts in only 3 and 6 days, so they are heavy bursts of work rather than daily habit.

### 3.4 When people use it

- **Weekdays carry 98.6% of prompts.** Wed 1,060, Thu 984, Tue 737, Mon 716, Fri 635, Sun 42, Sat 18.
- **78% of prompts are sent between 9 AM and 6 PM ET.** Peaks are 10 AM (423) and 2 PM (503). About 10% land after 7 PM and 6% before 9 AM; the small activity at 4 to 8 AM ET suggests users in other time zones.

## 4. Conversations and prompts

| Metric | Value |
|---|---|
| Conversations with at least one prompt | 1,201 |
| Prompts per conversation | mean 3.5, median 2, 90th percentile 7 |
| Single-prompt conversations | 38% |
| Conversations with 5+ prompts | 22% |
| Conversations that include file attachments | 223 (19%) |
| Messages that carry attachments | 838 |
| Assistant replies | 4,228 |
| Reply time (prompt to saved reply) | median 8.6 s, 90th percentile 31.9 s, 99th percentile 103 s |

Prompt length (characters): median 62, mean 533, 90th percentile 433, 99th percentile 6,153.

| Length | Prompts | Share |
|---|---|---|
| Under 50 | 1,730 | 41% |
| 50 to 199 | 1,583 | 38% |
| 200 to 999 | 662 | 16% |
| 1,000+ | 200 | 5% |

Most prompts are short and conversational. The long tail (1,000+ characters) is pasted content or structured instructions.

### What people ask about

Conversation titles are auto-generated, so frequent title words are an indicator of themes. Count is the number of conversations (of 1,194) whose title contains the word.

| Theme | Indicative title words |
|---|---|
| Revit and BIM modeling | revit (88), wall (25), door (24), stair (14), ceiling (13), fixture (11), family (10), bim (9) |
| Image generation and editing | image (65), photorealistic (29), editing (22), rendering (11), sketch (10) |
| Project and proposal work | project (58), request (52), proposal (21), rfp (12), scope (10), bluebeam (12) |
| HR and internal policy | pto (23), policy (16), people (10) |
| Office and interiors | office (33), room (17), layout (11), desk (11), furniture (10) |
| Email, meetings, documents | email (23), meeting (17), minutes (9), summary (13), excel (14), spreadsheet (10) |

### Prompt library

10 saved prompts exist and were used 35 times in total, by far the lowest-used feature. "generate image" accounts for 16 of those uses, "Comma Separated Emails" 7. People write their own prompts instead of reusing saved ones.

## 5. Agents

19 agents exist (4 created since Sep 1, by 3 authors). 14 had at least one conversation in the period.

| Agent | Conversations | Prompts | Users |
|---|---|---|---|
| Norm Assistant | 882 | 2,387 | 102 |
| Magic Box | 135 | 894 | 18 |
| RFP Assistant | 75 | 428 | 8 |
| Model-only (gpt-5.6-luna, no agent) | 61 | 277 | 10 |
| Dev Agent | 8 | 41 | 1 |
| Magic Box (dev) | 7 | 32 | 2 |
| People & Culture Agent | 6 | 8 | 5 |
| Historical Project Public Search | 4 | 13 | 3 |
| Model-only (gpt-6-luna, no agent) | 4 | 18 | 2 |
| Design Technology Agent | 3 | 14 | 3 |
| Next Admin | 3 | 22 | 2 |
| Deltek Specialist | 2 | 2 | 2 |
| IT Agent | 1 | 1 | 1 |
| Magic Box 2 | 1 | 10 | 1 |

- Norm Assistant is the front door. Specialist agents (HR, IT, Deltek, project search) get almost no direct use; Norm routes to them instead (88 agent-transfer calls by 22 users).
- 7 agents had no conversations at all in the period: Pinnacle Series Training Specialist, Minutes of Meeting Builder, Letterhead Branding, Alt Text Generator, file extractor, image editor, image prompt enhancer.
- Sharing: agents carry 12 group grants, 8 public grants and 3 role grants (all-time, not just this period). 21 conversation links were shared by 6 users since Sep 1.

## 6. Tools, MCP servers and skills

46% of assistant replies (1,965 of 4,228) used at least one tool, 5,837 tool calls in total.

| Tool | Calls | Users |
|---|---|---|
| AI image engine (MCP) | 2,198 | 18 |
| file_search | 824 | 24 |
| RFP search (MCP) | 785 | 9 |
| subagent | 759 | 74 |
| bash_tool (code execution) | 394 | 26 |
| skill | 330 | 24 |
| read_file | 139 | 15 |
| agent transfer | 88 | 22 |
| edit_file / create_file | 70 / 57 | 2 / 3 |
| BIM search (MCP) | 56 | 10 |
| Cogram (MCP) | 55 | 2 |
| Confluence search (MCP) | 36 | 1 |
| HR search (MCP) | 21 | 10 |
| Deltek search (MCP) | 13 | 5 |
| Jira ticket submission (MCP) | 12 | 2 |

The image engine's 2,198 calls include 1,562 job-status checks (`check_job`) and about 636 real generation requests, roughly 2.5 status checks per image. Each status check is a full model step with the whole conversation as context, so polling adds cost.

### Skills

56 skills exist (42 created since Sep 1 by 7 authors). 330 invocations by 24 users covered 30 distinct skills; about 25 skills were never invoked. Only 14 prompts used the manual skill picker, so nearly all skill use is the model choosing a skill itself.

| Skill | Invocations | Users |
|---|---|---|
| rfp-support-reference-review | 71 | 4 |
| generate-image | 56 | 1 |
| image-annotation-canvas | 42 | 3 |
| image-style-transfer-prompt-generator | 28 | 8 |
| skill-maker | 22 | 3 |
| diagram-design | 19 | 11 |
| next-internal-meeting | 13 | 6 |
| revit-family-builder | 10 | 2 |
| librechat-skill-generator | 8 | 1 |
| image-editing-optimization / obsidian-markdown / finish-schedule-extractor | 6 each | 1 / 1 / 3 |

The top 3 skills make up 51% of invocations. `diagram-design` has the widest reach (11 users) and is the only skill synced from GitHub.

### Files, code and memory

- **Files:** 1,831 files uploaded or generated by 62 users (about 2.9 GB). By origin: 1,184 message attachments, 505 generated images, 142 code-execution outputs. By type: PNG 1,340, PDF 239, text 98, Excel 67, Word 49, PowerPoint 4.
- **Memory:** 581 saved memory entries across 50 users. Entries touched per month: Sep 51 (16 users), Oct 403 (23 users), Nov 104 (24 users). No user currently has memory switched off.

## 7. Token consumption and estimated spend

Totals: **241.6M prompt tokens and 3.9M completion tokens** in 23,486 model calls, **about $160.60 estimated**.

| Month | Prompt tokens | Completion tokens | Est. spend |
|---|---|---|---|
| Sep | 43.3M | 1.1M | $38.87 |
| Oct | 112.0M | 1.6M | $80.76 |
| Nov | 86.3M | 1.2M | $40.97 |

| Model | Prompt tokens | Completion tokens | Est. spend | Spend per 1M prompt tokens |
|---|---|---|---|---|
| gpt-5.6-luna | 200.9M | 3.4M | $150.66 | $0.75 |
| gpt-6-luna | 40.7M | 0.5M | $9.93 | $0.24 |

gpt-6-luna first appears on Nov 16. In November, gpt-5.6-luna handled 46M prompt tokens (Nov 2 to Nov 15 and after) and gpt-6-luna 41M. November's tokens were 77% of October's but cost 51% as much, because gpt-6-luna costs about a third as much per token.

| Purpose | Model calls | Est. spend | Share |
|---|---|---|---|
| Chat replies | 8,753 | $146.12 | 91% |
| Subagents | 1,715 | $12.93 | 8% |
| Conversation titles | 1,262 | $0.75 | 0.5% |
| Summarization | 7 | $0.78 | 0.5% |
| Aborted runs | 6 | $0.02 | 0% |

Per reply: median 21,705 prompt tokens (90th percentile 123,708) against a median 372 completion tokens (90th percentile 1,684). Average cost is about $0.038 per prompt and $1.52 per active user for the whole period. The busiest day was Nov 16 at $8.28; the average active day costs $2.03.

Spend per user is concentrated: median $0.13, 90th percentile $4.08, top 5 users 49% of spend, top 10 users 69%.

| Agent | Est. spend | Share | Cost per conversation |
|---|---|---|---|
| Norm Assistant | $77.46 | 48% | $0.09 |
| RFP Assistant | $28.43 | 18% | $0.38 |
| Magic Box | $24.51 | 15% | $0.18 |
| Model-only (gpt-5.6-luna) | $13.94 | 9% | $0.23 |
| Conversations started before Sep 1 | $7.09 | 4% | n/a |
| Next Admin | $3.90 | 2% | $1.30 |
| Magic Box (dev) | $3.80 | 2% | $0.54 |

The RFP Assistant costs about 4x more per conversation than Norm Assistant: it runs long searches and reference reviews over big documents.

## 8. Reliability

96 assistant replies (2.3%) contained an error, across 20 users. Latency is above.

| Error | Count | When |
|---|---|---|
| Azure rate limit, gpt-5.6-luna | 55 | 15 separate days, Sep to Nov |
| Azure token rate limit, gpt-6-luna | 30 | 5 days, Nov 16 onward |
| gpt-6-luna rejected `reasoning_effort` with function tools | 5 | Nov 16 only |
| LangGraph recursion limit (50 steps) reached | 4 | Oct 16, Oct 28 |
| gpt-6-luna rejected the `temperature` parameter | 2 | Nov 16 only |

Azure throttling is 89% of all errors. The parameter errors cluster on the day gpt-6-luna was introduced and have not recurred. Note the `error` flag on the message record is set on only 1 message, so the error count has to be read from the message content.

## 9. Findings and suggested actions

1. **Cut prompt tokens, the main cost driver.** 98% of tokens are input, at a median of about 21.7k per reply. Look at the size of agent instructions, tool and skill definitions sent on every turn, and at prompt caching. Even a 30% cut here is worth more than any model switch.
2. **Make image jobs wait instead of poll.** About 1,560 status-check steps were used for about 636 images. A blocking or longer-timeout `check_job` would remove most of those model calls.
3. **Raise Azure quota or add a fallback for gpt-6-luna and gpt-5.6-luna.** 85 of 96 errors are rate limits, and they hit real users mid-task.
4. **Recheck gpt-6-luna settings** for every agent (`reasoning_effort` with tools, `temperature`). Seven calls failed on Nov 16, the day the model was introduced, and none since, but any agent not used that day could still carry those settings.
5. **Work on the first-week experience.** 39 users (37%) were active on one day only and new-user inflow is dropping (49, 29, 12). Suggest a short onboarding path, sample prompts for the top themes (Revit, image work, proposals, HR policy), and a check-in with the one-day users.
6. **Prune or promote unused assets.** 7 agents had no conversations, about 25 of 56 skills were never invoked, and the prompt library was used 35 times. Retire them, or promote the ones worth keeping.
7. **Watch RFP Assistant cost.** At $0.38 per conversation it is the most expensive per use. Check whether its searches and reference reviews can use smaller context.
8. **Look at the heavy users.** 14 users sent 100+ prompts. Interview a few to learn what workflows are driving this, since those are the best candidates for a new skill or agent.

## 10. Reproducing the numbers

`usage-study.js` in this folder runs the same read-only queries (it needs `MONGO_URI` from `.env`) and writes `usage-study.json`, which holds every figure above. Run it with `NODE_PATH=<repo>/node_modules node usage-study.js` from this folder.
