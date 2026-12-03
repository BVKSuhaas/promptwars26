import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import App, { CareerWorkspace } from "../src/App";
import { JOURNEY_DEFAULTS } from "../src/components/JourneyPreferences";
import { activateWorkspace, closeWorkspace, workspaceStorage } from "../src/account/storage";
import FutureSelf from "../src/components/FutureSelf";
import Buddy from "../src/components/Buddy";
import { BUDDY_STARTERS, buddyContext } from "../src/buddy-client";
import {
  stableOpportunityId,
  radarReminderKey,
  saveRadarReminders,
  loadRadarReminders,
  saveRadarTypes,
  loadRadarTypes,
  validCalendarDate,
} from "../src/radar-storage";
import {
  generatePaths,
  generateMap,
  generateMoreTasks,
  generateProject,
  generateChat,
  generateSample,
  SAMPLE_PROFILE,
} from "../shared/generators";
import { CAREER_CATEGORIES, CAREER_ENTRIES } from "../shared/careers";
import {
  buddyResponse,
  futureTimeline,
  futureLetter,
  futureChat,
} from "../shared/future-model";
import {
  emptyState,
  loadState,
  readiness,
  requestAI,
  STORAGE_KEY,
} from "../src/lib";
import {
  enrichMap,
  simpleNodes,
  loadExtras,
  EXTRAS_KEY,
  streakFrom,
  weekKey,
  PALETTE,
  linkedNodeDone,
} from "../src/experience";
import { requestFuture } from "../src/future-api";
import type { CareerState, Interest, Profile } from "../shared/types";
const testUser={id:'user-smoke',username:'Maya',email:'maya@example.invalid',avatar:'orbit'};
activateWorkspace(testUser.id,{},0);
const storage={set:workspaceStorage.setItem,delete:workspaceStorage.removeItem,clear:workspaceStorage.clear};
const interests: Interest[] = [
  "ai",
  "design",
  "data",
  "unsure",
  "software",
  "cybersecurity",
  "games",
  "robotics",
  "business",
  "health",
  "social-impact",
  "media",
  "teaching",
  "science",
  "law",
  "arts",
];
let combinations = 0;
for (const level of [
  "Class 10",
  "Class 11-12",
  "College year 1",
  "College year 4",
  "Recent graduate",
])
  for (const interest of interests)
    for (const hours of [4, 8, 12]) {
      const profile: Profile = {
        name: "Sam",
        level,
        interest,
        interests: [interest],
        hours,
        confusion: "Which skills to learn",
        subjects: ["English & writing"],
        strengths: ["Explaining ideas"],
      };
      const paths = generatePaths(profile);
      assert.equal(paths.length, 3);
      assert(
        paths.every(
          (path) => path.fit && path.tradeoff && path.color === "coral",
        ),
      );
      const path = paths[0],
        data = generateMap(profile, path),
        nodes = enrichMap(data.nodes, profile, path, true);
      assert.equal(nodes.length, 11);
      assert.equal(new Set(nodes.map((node) => node.id)).size, 11);
      assert.deepEqual([nodes[0].x, nodes[0].y], [500, 360]);
      const simple = simpleNodes(nodes);
      assert(simple.length >= 6 && simple.length <= 8);
      assert(
        nodes.some((node) => node.kind === "identity" && node.color === "pink"),
      );
      assert(
        nodes.some((node) => node.kind === "milestone" && node.color === "sky"),
      );
      assert(
        data.tasks.every((task) => task.minutes >= 15 && task.minutes <= 90),
      );
      assert(
        data.tasks.length >= 5,
        `Expected >=5 starter tasks for ${path.title}, got ${data.tasks.length}`,
      );
      assert(
        data.tasks.reduce((sum, task) => sum + task.minutes, 0) <= hours * 60,
      );
      for (const node of nodes) {
        assert(Number.isFinite(node.x) && Number.isFinite(node.y));
        assert(PALETTE[node.color]);
        const seen = new Set<string>();
        let cursor = node;
        while (cursor.parent) {
          assert(!seen.has(cursor.id), "Graph must not have cycles");
          seen.add(cursor.id);
          const parent = nodes.find((item) => item.id === cursor.parent);
          assert(parent, "Every parent must exist");
          cursor = parent;
        }
      }
      const cards = nodes.filter((node) => node.kind !== "student");
      for (let i = 0; i < cards.length; i++)
        for (let j = i + 1; j < cards.length; j++) {
          const a = cards[i],
            b = cards[j],
            half =
              (a.kind === "path" ? 220 : 200) / 2 +
              (b.kind === "path" ? 220 : 200) / 2;
          assert(
            Math.abs(a.x - b.x) >= half || Math.abs(a.y - b.y) >= 76,
            "Enriched default map cards must not overlap",
          );
        }
      const project = generateProject(profile, path, cards[0]);
      assert(
        project.title &&
          project.steps.length >= 4 &&
          project.steps.length <= 6 &&
          project.steps.every((step) => step.length > 10),
      );
      const reply = generateChat({
        profile,
        path,
        nodes,
        tasks: data.tasks,
        message: "What should I do first?",
      });
      assert(reply.text.includes("Sam"));
      assert(
        reply.tasks.reduce((sum, task) => sum + task.minutes, 0) <=
          hours * 60 - data.tasks.reduce((sum, task) => sum + task.minutes, 0),
      );
      combinations++;
    }
assert(CAREER_ENTRIES.length >= 25);
assert.equal(CAREER_CATEGORIES.length, 6);
for (const category of CAREER_CATEGORIES)
  assert(CAREER_ENTRIES.some((entry) => entry.category === category));
assert(
  CAREER_ENTRIES.every(
    (entry) =>
      entry.dayInLife &&
      entry.firstSkills.length &&
      entry.starterProject &&
      entry.opportunityTypes.length,
  ),
);
const sample = generateSample();
assert.equal(sample.profile?.name, "Maya");
assert.equal(sample.profile?.level, "Class 10");
assert.equal(sample.tasks.filter((task) => task.done).length, 1);
assert(sample.nodes.some((node) => node.done));
assert(
  readiness({
    ...sample,
    nodes: sample.nodes.map((node) => ({ ...node, done: true })),
  }) > readiness(sample),
);
storage.set(STORAGE_KEY, JSON.stringify(sample));
assert.deepEqual(loadState(), sample);
storage.set(STORAGE_KEY, JSON.stringify({ ...sample, nodes: [null] }));
assert.deepEqual(loadState(), emptyState);
storage.set(STORAGE_KEY, "{bad json");
assert.deepEqual(loadState(), emptyState);
storage.set(
  EXTRAS_KEY,
  JSON.stringify({
    savedIdeas: [null, "one idea"],
    portfolio: [null],
    pathSnapshots: { invalid: null },
  }),
);
assert.deepEqual(loadExtras().savedIdeas, ["one idea"]);
assert.deepEqual(loadExtras().portfolio, []);
storage.set(
  STORAGE_KEY,
  JSON.stringify({
    ...sample,
    profile: { ...sample.profile, branch: { bad: true } },
  }),
);
assert.equal(loadState().profile, null);
storage.set(
  STORAGE_KEY,
  JSON.stringify({
    ...sample,
    profile: { ...sample.profile, interests: ["bogus"] },
  }),
);
assert.equal(loadState().profile, null);
storage.set(
  EXTRAS_KEY,
  JSON.stringify({
    pathSnapshots: {
      bad: { nodes: [{ id: "n", title: "x", x: 1, y: 1 }], tasks: [] },
      good: { nodes: sample.nodes, tasks: sample.tasks },
    },
  }),
);
assert(loadExtras().pathSnapshots.good);
assert(!loadExtras().pathSnapshots.bad);
const futureHtml = renderToString(
  React.createElement(FutureSelf, {
    profile: sample.profile!,
    path: sample.path!,
    nodes: sample.nodes,
    tasks: [],
    streak: 2,
    onAddTasks: () => {},
    onClose: () => {},
  }),
);
assert(
  futureHtml.includes("Starting from what") &&
    futureHtml.includes("Timeline") &&
    futureHtml.includes("Letter"),
);
storage.delete(EXTRAS_KEY);
for (const view of [
  "overview",
  "map",
  "week",
  "buddy",
  "library",
  "learn",
  "build",
  "radar",
  "identity",
  "jobs",
  "simulator",
  "career-profile",
] as CareerState["view"][]) {
  storage.set(STORAGE_KEY, JSON.stringify({ ...sample, view }));
  const html = renderToString(React.createElement(CareerWorkspace,{initialView:view}));
  assert(
    html.includes("Career") && html.length > 3500,
    `${view} renders meaningful content`,
  );
  assert(
    html.includes('data-view="week"') && html.includes('data-view="library"') && html.includes('data-view="buddy"') && html.includes('data-view="simulator"') && html.includes('data-view="career-profile"') && !html.includes('data-view="account-profile"') && !html.includes('Six-stage career journey'),
    `${view} includes left sidebar links`,
  );
  assert(html.includes('id="workspace-content"') && html.includes('href="#workspace-content"'));
  if (view === "map")
    assert(
      html.includes("Future Self") &&
        html.includes("Simple Map") &&
        html.includes("Easy Step List") &&
        html.includes("Open Learn &amp; Upskill"),
    );
  if (view === "week")
    assert(
      html.includes("Your week, made doable.") &&
        html.includes("<textarea") &&
        html.includes("More career tasks") &&
        html.includes("Reminders"),
    );
  if (view === "buddy") {
    assert(html.includes("Maya") && html.includes("<textarea"));
    assert(!html.includes("three small tasks, and one completed first step"));
  }
  if (view === "radar") assert(html.includes("Sample opportunity types"));
  if (view === "simulator")
    assert(
      html.includes("Day-in-the-Life Simulator") &&
        html.includes("LIVE WORK-STYLE METERS"),
    );
}
const renderBuddy = (messages: CareerState["chat"]) => renderToString(React.createElement(Buddy, {
  messages, name: "Maya Rao", tasks: [], busy: false,
  onSend: () => { throw new Error("A greeting must not send a message"); },
  onAdd: () => {},
})).replace(/<!--.*?-->/g, "");
const seeded = renderBuddy([{ id: "welcome-123", role: "assistant", text: "OLD SEED" }]);
assert(seeded.includes("Hi, Maya.") && !seeded.includes("OLD SEED"));
assert(seeded.includes("Start anywhere") && seeded.includes("textarea"));
const returned = renderBuddy([
  { id: "u1", role: "user", text: "Write a short story." },
  { id: "a1", role: "assistant", text: "The last train held one passenger.", source: "gemini" },
]);
assert(returned.includes("Hi, Maya.") && returned.includes("Pick up where you left off"));
assert(returned.includes("The last train held one passenger.") && returned.includes("Nox") && !returned.includes("Gemini"));
const historical = renderBuddy([
  { id: "old-user", role: "user", text: "What was my old plan?" },
  { id: "old-assistant", role: "assistant", text: "Historical reply preserved.", source: "claude" },
]);
assert(historical.includes("Historical reply preserved.") && historical.includes("Nox · earlier reply") && !historical.includes("Claude"));
assert(seeded.includes('data-nox-mark="eclipse"') && !seeded.includes("My Buddy"));
const oldServiceNotices = renderBuddy([
  { id: "legacy-user", role: "user", text: "Please retry my draft." },
  { id: "legacy-status", role: "assistant", text: "Gemini could not be reached from the server." },
  { id: "old-provider-notice", role: "assistant", source: "notice", text: "Claude is not connected. The Buddy service could not accept the server's Google key." },
  { id: "old-offline", role: "assistant", source: "local", text: "*Offline example · not a Gemini reply.*\n\nSaved example content." },
]);
assert(!/Gemini|Claude|My Buddy|Google key/.test(oldServiceNotices));
assert(oldServiceNotices.includes("Service notice") && oldServiceNotices.includes("Saved example content."));
const providerQuestion = renderBuddy([
  { id: "provider-user", role: "user", text: "How do Gemini and Claude compare?" },
  { id: "provider-answer", role: "assistant", source: "gemini", text: "Gemini and Claude are AI models." },
]);
assert(providerQuestion.includes("How do Gemini and Claude compare?") && providerQuestion.includes("Gemini and Claude are AI models."));


const more = generateMoreTasks(SAMPLE_PROFILE, sample.path!, sample.tasks);
assert(more.length >= 1, "generateMoreTasks adds extra tasks within budget");
storage.clear();
const landing = renderToString(React.createElement(App));
assert(landing.includes('Where are you starting from?') && landing.includes('Step 1 of 5') && !/type="(?:email|password)"|Sign (?:in|out)|Create account/i.test(landing), 'Fresh visitors see the first career stage directly, without any account prompt');
activateWorkspace(testUser.id,{},0);
const setupHtml=renderToString(React.createElement(CareerWorkspace,{}));
assert(setupHtml.includes('Career setup progress') && setupHtml.includes('Where are you starting from?') && !setupHtml.includes('CareerOS navigation'));
storage.set(STORAGE_KEY,JSON.stringify({...sample,view:'jobs'}));
const workspaceMarkup=(initialView?:CareerState['view'])=>renderToString(React.createElement(CareerWorkspace,{initialView}));
storage.set('careeros.journey.v1',JSON.stringify({pending:true,settings:JOURNEY_DEFAULTS}));
const stagesMarkup=workspaceMarkup(); assert(stagesMarkup.includes('Identity &amp; Jobs') && stagesMarkup.includes('Discover') && stagesMarkup.includes('Opportunities') && !stagesMarkup.includes('id="workspace-content"'));
storage.set('careeros.journey.v1',JSON.stringify({pending:false,settings:{...JOURNEY_DEFAULTS,focus:'skills',mapView:'steps'}}));
const dashboard=workspaceMarkup();assert(dashboard.includes('data-view="overview" class="main-content') && dashboard.includes('Grow my skills') && !dashboard.includes('Six-stage career journey'));
assert(workspaceMarkup('career-profile').includes('Edit career stages'));assert(workspaceMarkup('account-profile').includes('Edit career stages') && !workspaceMarkup('account-profile').includes(testUser.email), 'Retired account link never reveals a private profile');
storage.clear();
const context = {
  profile: SAMPLE_PROFILE,
  path: sample.path,
  nodes: sample.nodes,
  tasks: [],
  savedIdeas: ["Try design"],
  streak: 2,
  jump: 3,
};
const timeline = futureTimeline(context);
assert(timeline.events.length >= 4 && timeline.events.length <= 6);
assert(
  timeline.events.some((event) =>
    event.description.includes("not a prediction"),
  ),
);
assert.notDeepEqual(
  futureTimeline({ ...context, jump: 1 }),
  futureTimeline({ ...context, jump: 5 }),
);
const letter = futureLetter(context);
assert.equal(letter.tasks.length, 3);
assert(letter.tasks.every((task) => task.minutes >= 15 && task.minutes <= 90));
assert(
  futureChat({ ...context, message: "I feel behind" }).text.includes(
    "possible",
  ),
);
const empathy = buddyResponse({
  ...context,
  message: "My parents want medicine but I like design",
});
assert(empathy.text.includes("two directions"));
assert(buddyResponse({ ...context, message: "hi" }).text.includes("Maya"));
const week = weekKey();
const previous = new Date(`${week}T12:00:00Z`);
previous.setUTCDate(previous.getUTCDate() - 7);
assert.equal(streakFrom([week, weekKey(previous)]), 2);
assert.equal(streakFrom([]), 0);
const first = { ...sample.tasks[0], id: "one", nodeId: "shared", done: true },
  second = { ...first, id: "two" };
assert(linkedNodeDone([first, second], "one", false));
assert(!linkedNodeDone([first, { ...second, done: false }], "one", false));
assert(linkedNodeDone([first, second], "one", true));
assert.equal(
  stableOpportunityId("  Beginner Workshop "),
  stableOpportunityId("beginner workshop"),
);
assert.notEqual(radarReminderKey("Maya"), radarReminderKey("Sam"));
assert(!validCalendarDate("2026-02-30"));
assert(validCalendarDate("2026-12-03"));
const typeId = stableOpportunityId("Design critique"),
  reminder = {
    date: "2026-01-01",
    opportunityName: "A name entered by the student",
    verifiedByStudent: true as const,
    savedAt: new Date().toISOString(),
  };
assert(saveRadarReminders("Maya", { [typeId]: reminder }));
assert.deepEqual(loadRadarReminders("Maya")[typeId], reminder);
assert.deepEqual(loadRadarReminders("Sam"), {});
assert(
  saveRadarTypes("Maya", [
    {
      id: typeId,
      label: "Design critique",
      description: "A generic type",
      whoFor: "Learners",
      color: "cyan",
    },
  ]),
);
assert.equal(loadRadarTypes("Maya")[0].id, typeId);
assert.deepEqual(loadRadarTypes("Sam"), []);
const realFetch = globalThis.fetch;
globalThis.fetch = async () => {
  throw new Error("Offline test");
};
for (const action of ["paths", "map", "project"]) {
  const result = await requestAI(action, {
    ...context,
    node: sample.nodes[2],
    message: "Give me a project idea",
  });
  assert.equal(result.source, "local");
  assert(result.data);
}
for (const action of ["timeline", "letter", "futureChat"] as const) {
  const result = await requestFuture(action, context);
  assert.equal(result.source, "local");
  assert(result.data);
}
globalThis.fetch = async () =>
  new Response(JSON.stringify({ data: { wrong: true } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
const bad = await requestAI("chat", context);
assert.equal(bad.source, "notice");
for (const starter of Object.values(BUDDY_STARTERS)) {
  const offline = await requestAI<{text:string; tasks:unknown[]}>("chat", { ...context, message: starter });
  assert.equal(offline.source, "local");
  assert.match(offline.data.text, /not a live AI reply/);
  if (starter !== BUDDY_STARTERS.career) assert.equal(offline.data.tasks.length, 0);
}
const paper = "Help edit this paragraph:\n\nI am writing a story about a lost key.";
const bounded = buddyContext({ ...context, message: paper, history: [
  { id:"welcome-1", role:"assistant", text:"An old seeded greeting" },
  { id:"u1", role:"user", text:"Give me a writing prompt." },
  { id:"a1", role:"assistant", text:"A locked room on a moving train.", source:"gemini" },
  { id:"notice-1", role:"assistant", text:"Provider unreachable", source:"notice" },
] });
assert.deepEqual(bounded.history?.map(m=>m.id), ["u1","a1"]);
assert.equal(bounded.message, paper);
const draft = "The key wasn’t lost. It just no longer fit the door.";
globalThis.fetch = async (url, init) => {
  assert.equal(url, "/api/guest/agent");
  assert.equal(JSON.parse(String(init?.body)).context.message, paper);
  return Response.json({ source:"gemini", data:{ text:draft, tasks:[] } });
};
const written = await requestAI<{text:string}>("chat", bounded);
assert.equal(written.source, "gemini");
assert.equal(written.data.text, draft);
globalThis.fetch = async () => Response.json({ source:"notice", data:{text:"Gemini is not connected.",tasks:[]} });
const missing = await requestAI<{text:string}>("chat", bounded);
assert.equal(missing.source, "notice");
assert.equal(missing.data.text, "Nox is not connected.");
globalThis.fetch = realFetch;
console.log(
  `PASS: ${combinations} student combinations, ${CAREER_ENTRIES.length} careers, centered non-overlapping 11-node maps, Simple View, 15–90-minute budgets, 12 public workspace views, storage recovery, weekly streaks, grounded Future Self, empathetic Nox, preserved model client routing, four labeled offline Nox starters, malformed-response and offline fallbacks.`,
);

closeWorkspace();
