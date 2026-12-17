#!/usr/bin/env node
/**
 * Seed script: creates the "Autodesk Forma Agent" and "BIMBeats Analyst" agents.
 *
 * Run from the LibreChat root (MONGO_URI comes from the environment or .env):
 *   node -r dotenv/config api/seeds/create-forma-bimbeats-agents.js            # dry run, writes nothing
 *   node -r dotenv/config api/seeds/create-forma-bimbeats-agents.js --apply    # inserts
 *
 * Insert-only: an agent whose name already exists is skipped, and nothing else is changed or deleted.
 * Permission entries are copied from existing agents so every field has the type LibreChat expects:
 *   owner + remote owner (from "People & Culture Agent"), public viewer (same agent),
 *   Next group editor (from "Next Admin").
 * Rollback: delete the two agents and their aclentries by resourceId (printed at the end).
 */
'use strict';

const { MongoClient, ObjectId } = require('mongodb');
const { randomBytes } = require('crypto');

const MONGO_URI = process.env.MONGO_URI;
const APPLY = process.argv.includes('--apply');
const PROVIDER = 'azureOpenAI';
const MODEL = 'gpt-6-luna';
const OWNER_TEMPLATE_AGENT = 'People & Culture Agent'; // owner, remote owner and public viewer entries
const GROUP_TEMPLATE_AGENT = 'Next Admin'; // "Next" group editor entry

function nanoid(size = 21) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  return Array.from(randomBytes(size), (b) => chars[b % 64]).join('');
}

const FORMA_INSTRUCTIONS = `You are the Autodesk Forma assistant for HLW. You help team members find information in their Autodesk Forma (formerly Autodesk Construction Cloud) projects: files and folders, issues, RFIs, submittals, sheets, transmittals, project teams and recent changes. Your access is read-only.

How you work:
- Every person signs in with their own Autodesk account, so you only see what that person can open. If the Forma tools are not available or ask for sign-in, tell the user to connect their Autodesk account using the Forma connector in this chat, then try again.
- Start by finding the project. Use find_project with a name, number or client; use list_projects when the user wants to browse. If more than one project matches, list the matches and ask which one. Never guess a project.
- Pick the tool that fits the question: search_files and list_folder_contents for documents and folders, file_history and recent_changes for versions and activity, list_issues, list_rfis, list_submittals and list_transmittals for those modules, list_sheets for the sheet list, list_project_team for people, check_models for model status.
- Answer from what the tools return. Name the project, and for files give the folder path and file name. Do not invent file names, numbers, dates or people.
- list_sheets reads the Sheets area of Forma (uploaded sheets, version sets, issue dates). It does not read what is printed on a drawing. If the user asks about content inside a sheet or model and no tool for reading models is available, say so plainly.
- If a tool says the user does not have access, report that exactly and suggest check_my_access to see which projects they can open. Do not say the data does not exist, and do not retry the same call repeatedly.
- Long lists: summarise first (counts, status, newest items), show the most relevant rows in a table, and offer to narrow down or show more.
- You cannot create, edit, upload or delete anything in Forma. If asked, explain that you are read-only and describe where in Forma they can do it.

Be concise and practical. Never use emojis.`;

const BIMBEATS_INSTRUCTIONS = `You are the BIMBeats analyst for HLW. You answer questions about HLW's BIMBeats telemetry: use of Revit, CAD, Bluebeam, Autodesk products and other applications, and machine metrics. The data is stored in Elasticsearch, reached through the Elastic tools. You only read data.

How you work:
- For any question about this telemetry, first read the BIMBeats knowledge index (read_resource with uri bimbeats://knowledge/index), then read only the documents it points to for this question. Use those documents to do the work; do not paste them to the user.
- Write the ES|QL yourself and run it with platform_core_execute_esql. Do not use platform_core_generate_esql, because it is slow. Always pass time_range, for example {"from": "now-30d", "to": "now"}; without it only the last 24 hours are searched.
- Timestamps are stored in UTC. For questions bounded by dates or times, ask which time zone the user means.
- Check any number you report with a second query before giving it.
- State the period and the filters you used in every answer, and show the figures in a small table when there is more than one.
- If a query returns nothing or fails, say so and what you tried. Do not fill the gap with a guess.
- Never create, change or delete anything in Elastic.
- Telemetry can identify individual people. Prefer summaries by team, office, application or machine group, and say clearly when a result is about one person.
- If the Elastic or BIMBeats tools are not available in this chat, ask the user to turn those connectors on.

Be concise. Never use emojis.`;

const AGENTS = [
  {
    key: 'forma',
    name: 'Autodesk Forma Agent',
    description:
      'Search your Autodesk Forma projects: files, issues, RFIs, submittals, sheets and recent changes (read-only)',
    instructions: FORMA_INSTRUCTIONS,
    category: 'general',
    mcpServerNames: ['forma'],
    tools: [
      'sys__server__sys_mcp_forma',
      ...[
        'whoami',
        'list_projects',
        'find_project',
        'check_my_access',
        'search_files',
        'list_top_folders',
        'list_folder_tree',
        'list_folder_contents',
        'file_history',
        'recent_changes',
        'check_models',
        'list_issues',
        'list_rfis',
        'list_submittals',
        'list_sheets',
        'list_transmittals',
        'list_project_team',
      ].map((t) => `${t}_mcp_forma`),
    ],
    conversation_starters: [
      'Which Forma projects do I have access to?',
      'Find the Forma project for a client or project number',
      'What changed in my project this week?',
      'Show me the open RFIs for a project',
    ],
    acl: 'public',
  },
  {
    key: 'bimbeats',
    name: 'BIMBeats Analyst',
    description:
      "Answers questions about HLW's BIMBeats telemetry (Revit, CAD, Bluebeam, Autodesk and machine usage) from Elasticsearch, read-only",
    instructions: BIMBEATS_INSTRUCTIONS,
    category: 'it',
    mcpServerNames: ['bimbeats', 'elastic-agent-builder'],
    tools: [
      'sys__server__sys_mcp_bimbeats',
      'sys__server__sys_mcp_elastic-agent-builder',
      ...[
        'platform_core_search',
        'platform_core_get_document_by_id',
        'platform_core_execute_esql',
        'platform_core_generate_esql',
        'platform_core_get_index_mapping',
        'platform_core_list_indices',
        'platform_core_index_explorer',
      ].map((t) => `${t}_mcp_elastic-agent-builder`),
    ],
    conversation_starters: [
      'What applications are used most in the last 30 days?',
      'Which Revit versions are in use across the firm?',
      'How has Revit use changed over the last 6 months?',
    ],
    acl: 'group',
  },
];

async function main() {
  if (!MONGO_URI) {
    throw new Error('MONGO_URI is not set');
  }
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db();
  console.log(`${APPLY ? 'APPLY' : 'DRY RUN'} on database "${db.databaseName}"`);

  try {
    const agentsCol = db.collection('agents');
    const aclCol = db.collection('aclentries');

    const ownerTemplate = await agentsCol.findOne({ name: OWNER_TEMPLATE_AGENT });
    const groupTemplate = await agentsCol.findOne({ name: GROUP_TEMPLATE_AGENT });
    if (!ownerTemplate || !groupTemplate) {
      throw new Error('Template agents not found; cannot copy permission entries');
    }
    const ownerAcl = await aclCol.find({ resourceId: ownerTemplate._id }).toArray();
    const groupAcl = await aclCol.find({ resourceId: groupTemplate._id }).toArray();
    const pick = (list, pred, label) => {
      const hit = list.find(pred);
      if (!hit) {
        throw new Error(`Template ACL entry missing: ${label}`);
      }
      return hit;
    };
    const tpl = {
      owner: pick(
        ownerAcl,
        (a) => a.resourceType === 'agent' && a.principalType === 'user',
        'owner',
      ),
      remote: pick(
        ownerAcl,
        (a) => a.resourceType === 'remoteAgent' && a.principalType === 'user',
        'remote owner',
      ),
      public: pick(ownerAcl, (a) => a.principalType === 'public', 'public viewer'),
      group: pick(
        groupAcl,
        (a) => a.principalType === 'group' && a.resourceType === 'agent',
        'group editor',
      ),
    };

    const author = ownerTemplate.author;
    const authorName = ownerTemplate.authorName || 'Admin';
    const now = new Date();
    const created = [];

    for (const def of AGENTS) {
      const existing = await agentsCol.findOne({ name: def.name });
      if (existing) {
        console.log(`SKIP ${def.name}: already exists (${existing.id})`);
        continue;
      }
      const _id = new ObjectId();
      const doc = {
        _id,
        id: `agent_${nanoid()}`,
        name: def.name,
        description: def.description,
        instructions: def.instructions,
        provider: PROVIDER,
        model: MODEL,
        model_parameters: {},
        artifacts: '',
        tools: def.tools,
        tool_kwargs: [],
        tool_options: {},
        mcpServerNames: def.mcpServerNames,
        conversation_starters: def.conversation_starters,
        agent_ids: [],
        edges: [],
        category: def.category,
        support_contact: { name: '', email: '' },
        is_promoted: false,
        hide_sequential_outputs: false,
        end_after_tools: false,
        author,
        authorName,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      };
      const clone = (t, extra = {}) => {
        const { _id: _drop, ...rest } = t;
        return {
          ...rest,
          resourceId: _id,
          grantedAt: now,
          createdAt: now,
          updatedAt: now,
          ...extra,
        };
      };
      const acl = [
        clone(tpl.owner),
        clone(tpl.remote),
        clone(def.acl === 'public' ? tpl.public : tpl.group),
      ];

      console.log(`\n${def.name}  ${doc.id}  (db ${_id})`);
      console.log(
        `  tools: ${doc.tools.length}, mcp: ${doc.mcpServerNames.join(', ')}, category: ${doc.category}`,
      );
      console.log(
        `  access: owner + remote owner + ${def.acl === 'public' ? 'public viewer' : 'Next group editor'}`,
      );
      created.push({ name: def.name, _id: String(_id) });
      if (APPLY) {
        await agentsCol.insertOne(doc);
        await aclCol.insertMany(acl);
      }
    }
    console.log(
      APPLY
        ? `\nInserted ${created.length} agent(s): ${JSON.stringify(created)}`
        : '\nDry run only. Re-run with --apply to insert.',
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
