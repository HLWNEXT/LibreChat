require('dotenv').config({ path: 'd:/Github/LibreChat/.env' });
const fs = require('fs');
const { MongoClient } = require('mongodb');
const OUT = require('path').join(__dirname, 'usage-study.json');
const SINCE = new Date('2026-09-01T04:00:00Z'); // Sep 1 00:00 New York
const fmt = (d, o) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', ...o }).format(d);
const day = (d) => fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
const month = (d) => day(d).slice(0, 7);
const hour = (d) => +fmt(d, { hour: '2-digit', hour12: false }) % 24;
const dow = (d) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(d);
const weekStart = (d) => {
  const [y, m, dd] = day(d).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd));
  const w = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - w);
  return t.toISOString().slice(0, 10);
};
const q = (a, p) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const inc = (o, k, n = 1) => {
  o[k] = (o[k] || 0) + n;
};
const set = (o, k) => (o[k] ??= new Set());

(async () => {
  const c = new MongoClient(process.env.MONGO_URI);
  await c.connect();
  const db = c.db();
  const users = await db
    .collection('users')
    .find({})
    .project({ role: 1, createdAt: 1, provider: 1, 'personalization.memories': 1 })
    .toArray();
  const uid = new Map(users.map((u) => [String(u._id), u]));
  const firstMsg = await db
    .collection('messages')
    .aggregate([{ $match: { isCreatedByUser: true } }, { $group: { _id: '$user', first: { $min: '$createdAt' } } }])
    .toArray();
  const firstUse = new Map(firstMsg.map((x) => [String(x._id), x.first]));
  const convos = await db
    .collection('conversations')
    .find({ createdAt: { $gte: SINCE } })
    .project({ conversationId: 1, user: 1, endpoint: 1, spec: 1, agent_id: 1, createdAt: 1, title: 1, isTemporary: 1 })
    .toArray();
  const msgs = await db
    .collection('messages')
    .find({ createdAt: { $gte: SINCE } })
    .project({
      messageId: 1, user: 1, conversationId: 1, isCreatedByUser: 1, createdAt: 1, updatedAt: 1,
      tokenCount: 1, text: 1, error: 1, endpoint: 1, model: 1, content: 1, files: 1,
      parentMessageId: 1, unfinished: 1, manualSkills: 1, isTemporary: 1,
    })
    .toArray();
  const txs = await db.collection('transactions').find({ createdAt: { $gte: SINCE } }).toArray();
  const agents = await db
    .collection('agents')
    .find({})
    .project({ id: 1, name: 1, category: 1, author: 1, createdAt: 1, tools: 1, skills: 1, mcpServerNames: 1, model: 1, memory_scope: 1 })
    .toArray();
  const skills = await db
    .collection('skills')
    .find({})
    .project({ name: 1, author: 1, source: 1, category: 1, createdAt: 1, fileCount: 1, alwaysApply: 1 })
    .toArray();
  const acl = await db
    .collection('aclentries')
    .aggregate([{ $group: { _id: { rt: '$resourceType', pt: '$principalType' }, n: { $sum: 1 } } }])
    .toArray();
  const files = await db
    .collection('files')
    .find({ createdAt: { $gte: SINCE } })
    .project({ type: 1, bytes: 1, source: 1, context: 1, user: 1, createdAt: 1 })
    .toArray();
  const shared = await db.collection('sharedlinks').find({ createdAt: { $gte: SINCE } }).project({ createdAt: 1, user: 1 }).toArray();
  const memAll = await db.collection('memoryentries').find({}).project({ userId: 1, createdAt: 1, updatedAt: 1 }).toArray();
  const promptGroups = await db
    .collection('promptgroups')
    .find({})
    .project({ name: 1, numberOfGenerations: 1, author: 1, createdAt: 1 })
    .toArray();
  const mcp = await db.collection('mcpservers').find({}).project({ serverName: 1 }).toArray();

  const R = {};
  const userMsgs = msgs.filter((m) => m.isCreatedByUser);
  const asst = msgs.filter((m) => !m.isCreatedByUser);
  R.window = {
    since: '2026-09-01',
    lastMessage: msgs.reduce((a, m) => (m.createdAt > a ? m.createdAt : a), new Date(0)),
    days: Math.ceil((Date.now() - SINCE) / 864e5),
  };

  // ---- users
  const roleCnt = {};
  users.forEach((u) => inc(roleCnt, u.role));
  const newByMonth = {};
  users.filter((u) => u.createdAt >= SINCE).forEach((u) => inc(newByMonth, month(u.createdAt)));
  const actAll = new Set(userMsgs.map((m) => String(m.user)));
  R.users = {
    registered: users.length, byRole: roleCnt,
    newSinceSep1: users.filter((u) => u.createdAt >= SINCE).length, newByMonth,
    activeSinceSep1: actAll.size, activePct: +((actAll.size / users.length) * 100).toFixed(1),
    memoryOptedOut: users.filter((u) => u.personalization && u.personalization.memories === false).length,
  };
  const byMonthU = {}, byWeekU = {}, byDayU = {};
  userMsgs.forEach((m) => {
    const u = String(m.user);
    set(byMonthU, month(m.createdAt)).add(u);
    set(byWeekU, weekStart(m.createdAt)).add(u);
    set(byDayU, day(m.createdAt)).add(u);
  });
  R.mau = Object.fromEntries(Object.entries(byMonthU).sort().map(([k, v]) => [k, v.size]));
  R.wau = Object.fromEntries(Object.entries(byWeekU).sort().map(([k, v]) => [k, v.size]));
  const dau = Object.entries(byDayU).sort().map(([k, v]) => [k, v.size]);
  const wd = dau.filter(([k]) => {
    const d = new Date(k + 'T12:00:00Z').getUTCDay();
    return d > 0 && d < 6;
  });
  R.dau = {
    daysWithActivity: dau.length,
    avgAllDaysWithActivity: +(dau.reduce((a, x) => a + x[1], 0) / dau.length).toFixed(1),
    avgWeekday: +(wd.reduce((a, x) => a + x[1], 0) / wd.length).toFixed(1),
    max: dau.reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0]),
    byMonthAvgWeekday: {},
  };
  const dm = {};
  wd.forEach(([k, v]) => (dm[k.slice(0, 7)] ??= []).push(v));
  Object.entries(dm).forEach(([k, v]) => (R.dau.byMonthAvgWeekday[k] = +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)));
  const cohort = {};
  [...firstUse.entries()].forEach(([u, d]) => {
    if (d >= SINCE) inc(cohort, month(d));
  });
  R.firstTimeActiveByMonth = cohort;
  R.activeUsersWithPriorUse = [...actAll].filter((u) => firstUse.get(u) < SINCE).length;
  const mk = Object.keys(byMonthU).sort();
  R.retention = {};
  for (let i = 0; i < mk.length - 1; i++) {
    const a = byMonthU[mk[i]], b = byMonthU[mk[i + 1]];
    R.retention[mk[i] + '->' + mk[i + 1]] = +(([...a].filter((x) => b.has(x)).length / a.size) * 100).toFixed(1);
  }
  const perUser = {};
  userMsgs.forEach((m) => {
    const u = String(m.user);
    perUser[u] ??= { msgs: 0, days: new Set(), convos: new Set() };
    perUser[u].msgs++;
    perUser[u].days.add(day(m.createdAt));
    perUser[u].convos.add(m.conversationId);
  });
  const ranked = Object.entries(perUser).sort((a, b) => b[1].msgs - a[1].msgs);
  const pseud = new Map(ranked.map(([u], i) => [u, 'U' + String(i + 1).padStart(2, '0')]));
  R.perUserDist = {
    msgs: { median: q(ranked.map((x) => x[1].msgs), 0.5), p90: q(ranked.map((x) => x[1].msgs), 0.9), max: ranked[0][1].msgs },
    activeDays: { median: q(ranked.map((x) => x[1].days.size), 0.5), p90: q(ranked.map((x) => x[1].days.size), 0.9) },
  };
  const bins = { '1-4': 0, '5-19': 0, '20-49': 0, '50-99': 0, '100+': 0 };
  ranked.forEach(([, v]) => {
    const n = v.msgs;
    bins[n < 5 ? '1-4' : n < 20 ? '5-19' : n < 50 ? '20-49' : n < 100 ? '50-99' : '100+']++;
  });
  R.msgBins = bins;
  const bd = { '1 day': 0, '2-4 days': 0, '5-14 days': 0, '15-29 days': 0, '30+ days': 0 };
  ranked.forEach(([, v]) => {
    const n = v.days.size;
    bd[n < 2 ? '1 day' : n < 5 ? '2-4 days' : n < 15 ? '5-14 days' : n < 30 ? '15-29 days' : '30+ days']++;
  });
  R.activeDayBins = bd;
  R.concentration = {};
  [1, 3, 5, 10].forEach((k) => {
    R.concentration['top' + k] = +((ranked.slice(0, k).reduce((a, x) => a + x[1].msgs, 0) / userMsgs.length) * 100).toFixed(1);
  });
  R.topUsers = ranked.slice(0, 10).map(([u, v]) => ({ id: pseud.get(u), role: uid.get(u)?.role, msgs: v.msgs, convos: v.convos.size, activeDays: v.days.size }));

  // ---- messages & conversations
  const em = {};
  msgs.forEach((m) => inc(em, m.endpoint || 'n/a'));
  R.messages = {
    total: msgs.length, user: userMsgs.length, assistant: asst.length, byEndpoint: em,
    errorFlag: asst.filter((m) => m.error).length,
    errorContentBlocks: asst.reduce((a, m) => a + (Array.isArray(m.content) ? m.content.filter((x) => x.type === 'error').length : 0), 0),
    withFiles: msgs.filter((m) => m.files && m.files.length).length,
    temporary: msgs.filter((m) => m.isTemporary).length,
    unfinished: asst.filter((m) => m.unfinished).length,
  };
  const monthMsgs = {};
  userMsgs.forEach((m) => inc(monthMsgs, month(m.createdAt)));
  R.userMsgsByMonth = monthMsgs;
  const monthConv = {};
  convos.forEach((cv) => inc(monthConv, month(cv.createdAt)));
  R.convosByMonth = monthConv;
  const turnsPerConv = {};
  userMsgs.forEach((m) => inc(turnsPerConv, m.conversationId));
  const tv = Object.values(turnsPerConv);
  R.conversations = {
    created: convos.length, withAgent: convos.filter((cv) => cv.agent_id).length, temporary: convos.filter((cv) => cv.isTemporary).length,
    withUserMsgs: tv.length,
    userTurnsMedian: q(tv, 0.5), userTurnsP90: q(tv, 0.9),
    userTurnsMean: +(tv.reduce((a, b) => a + b, 0) / tv.length).toFixed(2),
    oneTurnPct: +((tv.filter((x) => x === 1).length / tv.length) * 100).toFixed(1),
    fivePlusPct: +((tv.filter((x) => x >= 5).length / tv.length) * 100).toFixed(1),
  };
  const specCnt = {};
  convos.forEach((cv) => inc(specCnt, cv.spec || '(none)'));
  R.convoBySpec = specCnt;
  const lens = userMsgs.map((m) => (m.text || '').length).filter((x) => x > 0);
  R.promptLen = {
    n: lens.length, median: q(lens, 0.5), p90: q(lens, 0.9), p99: q(lens, 0.99),
    mean: Math.round(lens.reduce((a, b) => a + b, 0) / lens.length),
    buckets: {
      '<50': lens.filter((x) => x < 50).length,
      '50-199': lens.filter((x) => x >= 50 && x < 200).length,
      '200-999': lens.filter((x) => x >= 200 && x < 1000).length,
      '1000+': lens.filter((x) => x >= 1000).length,
    },
  };
  const hr = Array(24).fill(0), dw = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
  userMsgs.forEach((m) => {
    hr[hour(m.createdAt)]++;
    dw[dow(m.createdAt)]++;
  });
  R.byHourET = hr;
  R.byWeekday = dw;
  const byId = new Map(msgs.map((m) => [m.messageId, m]));
  const lat = [];
  asst.forEach((m) => {
    const p = byId.get(m.parentMessageId);
    if (p && p.isCreatedByUser) {
      const s = (m.createdAt - p.createdAt) / 1000;
      if (s >= 0 && s < 3600) lat.push(s);
    }
  });
  R.latencySec = { n: lat.length, median: q(lat, 0.5), p90: q(lat, 0.9), p99: q(lat, 0.99) };

  // ---- tools / mcp / skills
  const tool = {}, toolUsers = {}, skillUse = {}, skillUsers = {}, mcpSrv = {}, mcpUsers = {};
  let toolMsgs = 0;
  asst.forEach((m) => {
    if (!Array.isArray(m.content)) return;
    let had = false;
    m.content.forEach((x) => {
      if (x.type !== 'tool_call' || !x.tool_call) return;
      had = true;
      let n = x.tool_call.name || '?';
      if (n.startsWith('lc_transfer_to_agent')) n = 'lc_transfer_to_agent';
      const mm = n.match(/_mcp_(.+)$/);
      const fam = mm ? 'mcp:' + mm[1] : n;
      inc(tool, fam);
      set(toolUsers, fam).add(String(m.user));
      if (mm) {
        inc(mcpSrv, mm[1]);
        set(mcpUsers, mm[1]).add(String(m.user));
      }
      if (n === 'skill') {
        let a = {};
        try { a = JSON.parse(x.tool_call.args || '{}'); } catch { /* ignore */ }
        const s = a.skillName || a.name || a.skill || '(unparsed)';
        inc(skillUse, s);
        set(skillUsers, s).add(String(m.user));
      }
    });
    if (had) toolMsgs++;
  });
  const top = (o, u, n = 25) =>
    Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ name: k, calls: v, users: u ? u[k]?.size : undefined }));
  R.tools = { assistantMsgsWithToolCalls: toolMsgs, totalCalls: Object.values(tool).reduce((a, b) => a + b, 0), top: top(tool, toolUsers, 30) };
  R.mcpServers = top(mcpSrv, mcpUsers);
  R.skillInvocations = top(skillUse, skillUsers, 40);
  const manual = {};
  userMsgs.forEach((m) => (m.manualSkills || []).forEach((s) => inc(manual, typeof s === 'string' ? s : JSON.stringify(s).slice(0, 60))));
  R.manualSkills = top(manual, null, 20);
  R.imageGenerationCalls = Object.entries(tool).filter(([k]) => /generate_image/.test(k)).reduce((a, x) => a + x[1], 0);

  // ---- tokens
  const ctx = {}, mod = {}, monthTok = {}, userTok = {}, agentTok = {};
  const convAgent = new Map(convos.map((cv) => [cv.conversationId, cv.agent_id || null]));
  const add = (o, k, t) => {
    const e = (o[k] ??= { prompt: 0, completion: 0, usd: 0, calls: 0 });
    e[t.tokenType] += Math.abs(t.rawAmount || 0);
    e.usd += Math.abs(t.tokenValue || 0) / 1e6;
    if (t.tokenType === 'prompt') e.calls++;
  };
  txs.forEach((t) => {
    add(ctx, t.context || 'n/a', t);
    add(mod, t.model || 'n/a', t);
    add(monthTok, month(t.createdAt), t);
    add(userTok, String(t.user), t);
    const a = convAgent.get(t.conversationId);
    add(agentTok, a === undefined ? '(older convo)' : a || '(no agent)', t);
  });
  const sum = (o) => Object.entries(o).map(([k, v]) => ({ k, ...v, usd: +v.usd.toFixed(2) }));
  const tot = { prompt: 0, completion: 0, usd: 0 };
  txs.forEach((t) => {
    tot[t.tokenType] += Math.abs(t.rawAmount || 0);
    tot.usd += Math.abs(t.tokenValue || 0) / 1e6;
  });
  R.tokens = {
    totals: { prompt: tot.prompt, completion: tot.completion, usd: +tot.usd.toFixed(2), transactions: txs.length },
    byContext: sum(ctx), byModel: sum(mod).sort((a, b) => b.usd - a.usd), byMonth: sum(monthTok).sort((a, b) => (a.k < b.k ? -1 : 1)),
  };
  const ut = sum(userTok).sort((a, b) => b.usd - a.usd);
  R.tokens.perUser = {
    users: ut.length, medianUsd: q(ut.map((x) => x.usd), 0.5), p90Usd: q(ut.map((x) => x.usd), 0.9),
    top5SharePct: +((ut.slice(0, 5).reduce((a, x) => a + x.usd, 0) / tot.usd) * 100).toFixed(1),
    top10SharePct: +((ut.slice(0, 10).reduce((a, x) => a + x.usd, 0) / tot.usd) * 100).toFixed(1),
    top: ut.slice(0, 10).map((x) => ({ id: pseud.get(x.k) || '(no user msgs)', prompt: x.prompt, completion: x.completion, usd: x.usd })),
  };
  const aname = new Map(agents.map((a) => [a.id, a.name]));
  R.tokens.byAgent = sum(agentTok).sort((a, b) => b.usd - a.usd).slice(0, 15).map((x) => ({ agent: aname.get(x.k) || x.k, prompt: x.prompt, completion: x.completion, usd: x.usd, calls: x.calls }));
  const dayUsd = {};
  txs.forEach((t) => inc(dayUsd, day(t.createdAt), Math.abs(t.tokenValue || 0) / 1e6));
  const du = Object.values(dayUsd);
  const maxDay = Object.entries(dayUsd).sort((a, b) => b[1] - a[1])[0];
  R.cost = { daysWithUse: du.length, avgPerActiveDay: +(du.reduce((a, b) => a + b, 0) / du.length).toFixed(2), maxDay: [maxDay[0], +maxDay[1].toFixed(2)] };
  const pm = {};
  txs.filter((t) => t.context === 'message').forEach((t) => {
    pm[t.messageId] ??= { p: 0, c: 0 };
    pm[t.messageId][t.tokenType === 'prompt' ? 'p' : 'c'] += Math.abs(t.rawAmount || 0);
  });
  const P = Object.values(pm).map((x) => x.p), C = Object.values(pm).map((x) => x.c);
  R.perReply = { n: P.length, promptMedian: q(P, 0.5), promptP90: q(P, 0.9), completionMedian: q(C, 0.5), completionP90: q(C, 0.9) };

  // ---- agents
  const agConv = {}, agMsg = {}, agUsers = {};
  convos.forEach((cv) => {
    const a = cv.agent_id || '(no agent)';
    inc(agConv, a);
    set(agUsers, a).add(String(cv.user));
  });
  userMsgs.forEach((m) => inc(agMsg, convAgent.get(m.conversationId) || '(no agent)'));
  R.agents = {
    total: agents.length, createdSinceSep1: agents.filter((a) => a.createdAt >= SINCE).length,
    withConvosInWindow: Object.keys(agConv).filter((k) => k !== '(no agent)').length,
    usage: Object.keys(agConv).map((k) => ({ agent: aname.get(k) || k, convos: agConv[k], userMsgs: agMsg[k] || 0, users: agUsers[k].size })).sort((a, b) => b.convos - a.convos).slice(0, 20),
    authors: new Set(agents.map((a) => String(a.author))).size,
    byCategory: agents.reduce((o, a) => { inc(o, a.category || '(none)'); return o; }, {}),
    noConvosInWindow: agents.filter((a) => !agConv[a.id]).map((a) => a.name),
  };
  const nonAgent = {};
  convos.filter((cv) => !cv.agent_id).forEach((cv) => inc(nonAgent, cv.endpoint || '?'));
  R.nonAgentConvosByEndpoint = nonAgent;
  R.skills = {
    total: skills.length, createdSinceSep1: skills.filter((s) => s.createdAt >= SINCE).length,
    authors: new Set(skills.map((s) => String(s.author))).size,
    bySource: skills.reduce((o, s) => { inc(o, s.source || '?'); return o; }, {}),
    alwaysApply: skills.filter((s) => s.alwaysApply).length,
    neverInvoked: skills.filter((s) => !skillUse[s.name]).length,
    totalInvocations: Object.values(skillUse).reduce((a, b) => a + b, 0),
    distinctInvoked: Object.keys(skillUse).length,
  };
  const ft = {};
  files.forEach((f) => inc(ft, f.type || '?'));
  R.files = {
    uploadedSinceSep1: files.length,
    byContext: files.reduce((o, f) => { inc(o, f.context || '?'); return o; }, {}),
    users: new Set(files.map((f) => String(f.user))).size,
    mb: +(files.reduce((a, f) => a + (f.bytes || 0), 0) / 1048576).toFixed(0),
    topTypes: Object.entries(ft).sort((a, b) => b[1] - a[1]).slice(0, 10),
  };
  R.sharedLinks = { created: shared.length, users: new Set(shared.map((s) => String(s.user))).size };
  R.memory = {
    entries: memAll.length, users: new Set(memAll.map((m) => String(m.userId))).size,
    createdSinceSep1: memAll.filter((m) => m.createdAt >= SINCE).length,
    updatedSinceSep1: memAll.filter((m) => m.updatedAt >= SINCE).length,
  };
  R.promptLibrary = {
    groups: promptGroups.length, generations: promptGroups.reduce((a, p) => a + (p.numberOfGenerations || 0), 0),
    authors: new Set(promptGroups.map((p) => String(p.author))).size,
    top: [...promptGroups].sort((a, b) => (b.numberOfGenerations || 0) - (a.numberOfGenerations || 0)).slice(0, 5).map((p) => ({ name: p.name, n: p.numberOfGenerations || 0 })),
  };
  R.acl = acl;
  R.mcpConfigured = mcp.map((m) => m.serverName);
  const stop = new Set('the a an of to for and in on with from is are my your new how what can i me you it this that at as by be or do about using use make help'.split(' '));
  const wc = {};
  convos.forEach((cv) => (cv.title || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)).forEach((w) => inc(wc, w)));
  R.titleTerms = Object.entries(wc).sort((a, b) => b[1] - a[1]).slice(0, 70);
  R.untitled = convos.filter((cv) => !cv.title || /new chat/i.test(cv.title)).length;
  const wk = {};
  userMsgs.forEach((m) => {
    const w = weekStart(m.createdAt);
    wk[w] ??= { msgs: 0, convos: new Set() };
    wk[w].msgs++;
    wk[w].convos.add(m.conversationId);
  });
  R.weekly = Object.entries(wk).sort().map(([k, v]) => ({ week: k, userMsgs: v.msgs, convos: v.convos.size, activeUsers: byWeekU[k].size }));
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  console.log('ok', JSON.stringify(R).length);
  await c.close();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
