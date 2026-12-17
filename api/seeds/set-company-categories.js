#!/usr/bin/env node
/**
 * One-time data migration: moves agents, prompts and skills onto the company category list.
 * The list itself comes from the `categories` block in librechat.yaml (single source of truth).
 *
 * Run from the LibreChat root (MONGO_URI comes from the environment or .env):
 *   node -r dotenv/config api/seeds/set-company-categories.js            # dry run, writes nothing
 *   node -r dotenv/config api/seeds/set-company-categories.js --apply    # writes
 *
 * What it changes:
 *   - agentcategories: upserts the company categories (custom, so startup does not reset their labels)
 *     and deactivates the old ones that are not in the list. Nothing is deleted.
 *   - agents, promptgroups, skills: sets `category` from the explicit tables below. An item with no
 *     entry in its table is reported and left untouched, never guessed. Soft-deleted skills are skipped.
 * Rollback: the previous category of every changed item is written to the file named by --backup
 * (default ./category-backup.json) before anything is applied.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { MongoClient } = require('mongodb');

const APPLY = process.argv.includes('--apply');
const backupArg = process.argv.find((a) => a.startsWith('--backup='));
const BACKUP = backupArg ? backupArg.slice('--backup='.length) : './category-backup.json';
const YAML_PATH = path.resolve(process.env.CONFIG_PATH_LOCAL || 'librechat.yaml');

const AGENTS = {
  'Alt Text Generator': 'visuals',
  'Autodesk Forma Agent': 'it',
  'BIMBeats Analyst': 'it',
  'Deltek Specialist': 'finance',
  'Design Technology Agent': 'bim',
  'Dev Agent': 'it',
  'Historical Project Public Search': 'sustainability',
  'IT Agent': 'it',
  'Letterhead Branding': 'marketing',
  'Magic Box': 'visuals',
  'Magic Box (dev)': 'visuals',
  'Magic Box 2': 'visuals',
  'Minutes of Meeting Builder': 'writing',
  'Next Admin': 'it',
  'Norm Assistant': 'general',
  'People & Culture Agent': 'people',
  'Pinnacle Series Training Specialist': 'bim',
  'RFP Assistant': 'marketing',
  'file extractor': 'general',
  'image editor': 'visuals',
  'image prompt enhancer': 'visuals',
};

const PROMPTS = {
  'Alt Text Generation': 'visuals',
  'Comma Separated Emails': 'writing',
  'Concept Narrative Generator': 'marketing',
  'Keynote Standardizer': 'design',
  'Rewrite email': 'writing',
  'generate image': 'visuals',
  'rephrase email': 'writing',
  'skill-questionare': 'it',
  test: 'general',
};

const SKILLS = {
  'aia-2030-ddx-bulk-exporter': 'sustainability',
  base64: 'it',
  'boma-area-calculator': 'design',
  'business-insight-client-profile': 'marketing',
  'design-tech-product-review': 'it',
  'diagram-design': 'it',
  'environmental-analysis': 'sustainability',
  'epd-compare': 'sustainability',
  'exhaust-fan-checker': 'design',
  'ffe-product-research': 'design',
  'finish-schedule-extractor': 'design',
  'generate-image': 'visuals',
  'hlw-brand-guidelines': 'marketing',
  'hlw-bxp-generator': 'bim',
  'hlw-letterhead': 'marketing',
  'hlw-presentation': 'marketing',
  'image-annotation-canvas': 'visuals',
  'image-editing-optimization': 'visuals',
  'image-prompt-optimization': 'visuals',
  'image-style-transfer-prompt-generator': 'visuals',
  'interior-workplace-benchmarking': 'sustainability',
  'librechat-skill-generator': 'it',
  'newsletter-from-confluence': 'marketing',
  'next-brand-guidelines': 'marketing',
  'next-internal-meeting': 'writing',
  'next-meeting-minutes': 'writing',
  'nyc-property-report': 'design',
  'obsidian-markdown': 'it',
  'occupancy-calculator': 'design',
  'reality-capture-proposal-generator': 'marketing',
  'rfp-support-reference-review': 'marketing',
  'skill-maker': 'it',
  'slide-deck-generator': 'marketing',
  'spec-writer': 'design',
  'submittal-register-extractor': 'design',
  'vif-request-drafter': 'design',
  'workplace-programmer': 'design',
  'zoning-analysis-nyc': 'design',
};
const skillCategory = (name) => (name.startsWith('revit-') ? 'bim' : SKILLS[name]);

async function retag(col, label, filter, pick, valid, backup) {
  const docs = await col.find(filter).project({ name: 1, category: 1 }).toArray();
  const counts = {};
  const unmapped = [];
  const ops = [];
  for (const d of docs) {
    const target = pick(d.name);
    if (!target) {
      unmapped.push(d.name);
      continue;
    }
    if (!valid.has(target)) {
      throw new Error(`${label} "${d.name}" maps to "${target}", which is not in librechat.yaml`);
    }
    counts[target] = (counts[target] || 0) + 1;
    if ((d.category || '') !== target) {
      backup.push({
        collection: label,
        _id: String(d._id),
        name: d.name,
        before: d.category || '',
      });
      ops.push({ updateOne: { filter: { _id: d._id }, update: { $set: { category: target } } } });
    }
  }
  console.log(`\n${label}: ${docs.length} items, ${ops.length} to change`);
  console.log(
    '  ',
    Object.entries(counts)
      .map(([k, v]) => `${k}:${v}`)
      .join(', '),
  );
  if (unmapped.length) console.log('   UNMAPPED (left untouched):', unmapped.join(', '));
  return { ops, col };
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  const cfg = yaml.load(fs.readFileSync(YAML_PATH, 'utf8'));
  const categories = cfg.categories;
  if (!Array.isArray(categories) || categories.length === 0) {
    throw new Error(`No "categories" list in ${YAML_PATH}`);
  }
  const valid = new Set(categories.map((c) => c.value));

  const client = new MongoClient(process.env.MONGO_URI);
  await client.connect();
  const db = client.db();
  console.log(
    `${APPLY ? 'APPLY' : 'DRY RUN'} on database "${db.databaseName}", ${categories.length} categories`,
  );
  try {
    const backup = [];
    const plans = [
      await retag(db.collection('agents'), 'agents', {}, (n) => AGENTS[n], valid, backup),
      await retag(
        db.collection('promptgroups'),
        'promptgroups',
        {},
        (n) => PROMPTS[n],
        valid,
        backup,
      ),
      await retag(
        db.collection('skills'),
        'skills',
        { name: { $not: /^__deleted__/ } },
        skillCategory,
        valid,
        backup,
      ),
    ];

    const catCol = db.collection('agentcategories');
    const existing = await catCol.find({}).toArray();
    const stale = existing
      .filter((c) => !valid.has(c.value) && c.isActive !== false)
      .map((c) => c.value);
    console.log(`\nagentcategories: upsert ${categories.length}, deactivate [${stale.join(', ')}]`);

    if (!APPLY) {
      console.log('\nDry run only. Re-run with --apply to write.');
      return;
    }

    fs.writeFileSync(
      BACKUP,
      JSON.stringify({ at: new Date().toISOString(), items: backup, deactivated: stale }, null, 1),
    );
    console.log(`Backup written to ${BACKUP} (${backup.length} items)`);

    const now = new Date();
    for (const [i, c] of categories.entries()) {
      await catCol.updateOne(
        { value: c.value },
        {
          $set: { label: c.label, order: i, isActive: true, custom: true, updatedAt: now },
          $setOnInsert: { description: '', createdAt: now },
        },
        { upsert: true },
      );
    }
    if (stale.length) {
      await catCol.updateMany(
        { value: { $in: stale } },
        { $set: { isActive: false, updatedAt: now } },
      );
    }
    for (const { ops, col } of plans) {
      if (ops.length) await col.bulkWrite(ops, { ordered: false });
    }
    console.log('Applied.');
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
