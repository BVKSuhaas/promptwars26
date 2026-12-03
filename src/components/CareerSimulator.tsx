import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Gamepad2,
  ListPlus,
  MessageSquareHeart,
  RotateCcw,
  Sparkles,
  Sun,
  Sunset,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { CareerPath, Profile, Task } from "../../shared/types";
import { firstName } from "../../shared/generators";

interface SimChoice {
  label: string;
  tag: string;
  feedback: string;
  deltas: {
    problem: number;
    creativity: number;
    people: number;
    craft: number;
  };
}

interface SimScene {
  time: string;
  title: string;
  prompt: string;
  choices: SimChoice[];
}

type DomainKey =
  | "design"
  | "data"
  | "creative"
  | "teaching"
  | "business"
  | "science"
  | "hardware"
  | "law"
  | "tech";

function detectDomain(path: CareerPath | null): DomainKey {
  const hay = `${path?.title ?? ""} ${path?.subtitle ?? ""} ${path?.fit ?? ""}`.toLowerCase();
  if (/(ux|ui|design|graphic|architect|interior|fashion|product design)/.test(hay))
    return "design";
  if (/(data|analyst|statistic|quant|economist|actuar|finance)/.test(hay))
    return "data";
  if (/(film|writer|music|journal|animat|content|game art|photo|media|creator)/.test(hay))
    return "creative";
  if (/(teach|educat|counsel|psych|social|mentor|coach)/.test(hay))
    return "teaching";
  if (/(business|product manager|marketing|founder|entrepreneur|consult|hr|ops|supply)/.test(hay))
    return "business";
  if (/(doctor|medic|bio|chem|physic|climate|neuro|nurse|pharma|research|marine|space)/.test(hay))
    return "science";
  if (/(robot|mechan|civil|electr|aerospace|hardware|drone|iot|automotive)/.test(hay))
    return "hardware";
  if (/(law|policy|civil service|diplomat|public|advocate|legal)/.test(hay))
    return "law";
  return "tech";
}

function buildScenes(domain: DomainKey, careerTitle: string, studentName: string): SimScene[] {
  const templates: Record<DomainKey, SimScene[]> = {
    design: [
      {
        time: "9:30 AM · Morning Kickoff",
        title: "Students keep dropping off on the signup screen",
        prompt: `Welcome to your morning as a ${careerTitle}, ${studentName}! Your team noticed half of first-time users close the app on Step 2. What do you do first?`,
        choices: [
          {
            label: "Watch 3 real students try Step 2 and see where they hesitate",
            tag: "User Empathy",
            feedback: "Spot on! Real UX designers observe people before guessing fixes — one 5-minute observation beats ten assumptions.",
            deltas: { problem: 20, creativity: 15, people: 35, craft: 15 },
          },
          {
            label: "Sketch 3 simpler layouts on paper with bigger buttons and clear labels",
            tag: "Rapid Sketching",
            feedback: "Great instinct! Fast paper sketches let you test clear ideas in minutes without getting stuck polishing pixels.",
            deltas: { problem: 20, creativity: 35, people: 15, craft: 25 },
          },
          {
            label: "Compare the drop-off numbers step by step to find the exact broken field",
            tag: "Pattern Spotting",
            feedback: "Smart! Combining numbers with design intuition shows you exactly which screen needs attention first.",
            deltas: { problem: 35, creativity: 10, people: 15, craft: 25 },
          },
        ],
      },
      {
        time: "1:45 PM · Midday Plot Twist",
        title: "A developer says your cool animation will take 2 extra weeks",
        prompt: "You only have 3 days before launch. How do you handle the trade-off?",
        choices: [
          {
            label: "Keep the clean, fast version now and save the fancy animation for Version 2",
            tag: "Smart Trade-off",
            feedback: "Pro move! Shipping something clear and usable on time is what great designers and engineers respect most.",
            deltas: { problem: 30, creativity: 15, people: 25, craft: 20 },
          },
          {
            label: "Pair with the developer for 20 minutes to find a simple CSS micro-transition",
            tag: "Creative Collaboration",
            feedback: "Love this! Working side-by-side with builders often unlocks a tiny detail that feels magical in 10 lines of code.",
            deltas: { problem: 20, creativity: 30, people: 30, craft: 20 },
          },
          {
            label: "Check accessibility and contrast first so the screen feels effortless even static",
            tag: "Inclusive Craft",
            feedback: "Huge win! Clarity and contrast make a bigger impact on real users than heavy motion ever will.",
            deltas: { problem: 20, creativity: 20, people: 20, craft: 35 },
          },
        ],
      },
      {
        time: "4:30 PM · Show Your Work",
        title: "Time to present your redesign in 2 minutes",
        prompt: "Your mentor asks what you learned today. How do you wrap up?",
        choices: [
          {
            label: "Show a before-and-after screenshot and explain the exact user pain it fixed",
            tag: "Clear Storytelling",
            feedback: "Instant standing ovation! Before-and-after stories are the #1 thing hiring managers love in portfolios.",
            deltas: { problem: 20, creativity: 25, people: 30, craft: 25 },
          },
          {
            label: "Share a live clickable mini-prototype everyone can tap right away",
            tag: "Hands-On Demo",
            feedback: "Awesome! Letting people click your work themselves makes your idea unforgettable.",
            deltas: { problem: 20, creativity: 25, people: 20, craft: 35 },
          },
          {
            label: "Write a 3-bullet reflection on what worked and what you want to test tomorrow",
            tag: "Growth Mindset",
            feedback: "Real pros document their decisions. That reflection becomes ready-made case study gold!",
            deltas: { problem: 30, creativity: 15, people: 25, craft: 20 },
          },
        ],
      },
    ],
    tech: [
      {
        time: "9:30 AM · Morning Standup",
        title: "A brand-new feature request lands on your desk",
        prompt: `Good morning, ${studentName}! As a ${careerTitle}, students asked for a smart study timer that saves their streak. How do you kick off?`,
        choices: [
          {
            label: "Break the feature into 3 tiny working pieces and build the simplest timer first",
            tag: "Step-by-Step Builder",
            feedback: "Classic senior engineer habit! Shipping a working small slice early prevents messy bugs later.",
            deltas: { problem: 30, creativity: 15, people: 15, craft: 30 },
          },
          {
            label: "Ask two students how they actually study so you don't build the wrong thing",
            tag: "User-First Engineer",
            feedback: "Brilliant! The best engineers understand the human problem before typing a single line of code.",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 15 },
          },
          {
            label: "Sketch the data flow and edge cases (like refreshing the page mid-timer)",
            tag: "Systems Thinker",
            feedback: "Clean architecture! Catching edge cases on paper saves hours of debugging later.",
            deltas: { problem: 35, creativity: 15, people: 10, craft: 30 },
          },
        ],
      },
      {
        time: "1:45 PM · Bug Alert!",
        title: "Your timer works on laptop, but resets on mobile!",
        prompt: "You have a demo in 2 hours and a mysterious bug just appeared. What's your move?",
        choices: [
          {
            label: "Reproduce the bug step-by-step and inspect logs to find the root cause",
            tag: "Calm Debugger",
            feedback: "That's real engineering superpower! Reproducing a bug calmly is 80% of solving it.",
            deltas: { problem: 35, creativity: 10, people: 15, craft: 30 },
          },
          {
            label: "Explain the bug in 2 sentences to a teammate for a fresh pair of eyes",
            tag: "Team Solver",
            feedback: "Rubber-ducking with a teammate works like magic — half the time you spot the fix mid-sentence!",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 15 },
          },
          {
            label: "Write a tiny automated check so once fixed, this bug can never come back",
            tag: "Quality Craft",
            feedback: "Future you will thank present you! Small tests make every release stress-free.",
            deltas: { problem: 25, creativity: 15, people: 15, craft: 35 },
          },
        ],
      },
      {
        time: "4:30 PM · Demo & Ship",
        title: "Your feature works smoothly! Time to share it",
        prompt: "How do you finish your workday strong?",
        choices: [
          {
            label: "Record a 30-second demo clip and write a clear GitHub README summary",
            tag: "Portfolio Ready",
            feedback: "Gold standard! Clear demos and READMEs turn small builds into standout career proof.",
            deltas: { problem: 15, creativity: 25, people: 30, craft: 30 },
          },
          {
            label: "Invite one friend to test it live and log their top suggestion for next week",
            tag: "Iterative Maker",
            feedback: "Real products grow through feedback loops — you're thinking like a founder already!",
            deltas: { problem: 25, creativity: 20, people: 35, craft: 20 },
          },
          {
            label: "Clean up your code notes so anyone reading your project understands why it works",
            tag: "Clean Craftsman",
            feedback: "Readable code is a love letter to your future self and teammates.",
            deltas: { problem: 25, creativity: 15, people: 20, craft: 35 },
          },
        ],
      },
    ],
    data: [
      {
        time: "9:30 AM · Morning Question",
        title: "The school library wants to know why fewer students borrow books",
        prompt: `Welcome to your day as a ${careerTitle}, ${studentName}! You receive a messy spreadsheet of 500 checkouts. What's step one?`,
        choices: [
          {
            label: "Check for missing values, duplicate rows, and weird dates before charting",
            tag: "Clean Data First",
            feedback: "Pro analyst instinct! Garbage in means garbage out — cleaning first makes your insight trustworthy.",
            deltas: { problem: 35, creativity: 10, people: 10, craft: 35 },
          },
          {
            label: "Write down 3 clear questions to test (like exam weeks vs holiday weeks)",
            tag: "Hypothesis Driven",
            feedback: "Sharp! Starting with specific questions keeps you from drowning in endless columns.",
            deltas: { problem: 30, creativity: 25, people: 20, craft: 20 },
          },
          {
            label: "Talk to the librarian for 5 minutes to hear what changed this semester",
            tag: "Context Hunter",
            feedback: "Data without human context can mislead you — one conversation can reveal the whole mystery!",
            deltas: { problem: 20, creativity: 15, people: 35, craft: 20 },
          },
        ],
      },
      {
        time: "1:45 PM · Surprise Finding",
        title: "Your chart shows checkouts dropped 40% — wait, is that real?",
        prompt: "You spot a huge dip in October. How do you verify it before telling anyone?",
        choices: [
          {
            label: "Double-check if the library was simply closed for October exams or holidays",
            tag: "Skeptical Detective",
            feedback: "10/10! Great data folks always check calendar & external factors before shouting 'crisis!'",
            deltas: { problem: 35, creativity: 15, people: 20, craft: 25 },
          },
          {
            label: "Compare this year's October to last year's October side-by-side",
            tag: "Baseline Thinker",
            feedback: "Smart comparison! Baselines separate normal seasons from true changes.",
            deltas: { problem: 30, creativity: 15, people: 15, craft: 30 },
          },
          {
            label: "Note both what the data proves AND one thing the numbers can't explain",
            tag: "Honest Evidence",
            feedback: "Naming limitations earns massive credibility with every leader you'll ever work with.",
            deltas: { problem: 25, creativity: 20, people: 30, craft: 20 },
          },
        ],
      },
      {
        time: "4:30 PM · Insight Presentation",
        title: "Turn your spreadsheet into 1 unforgettable takeaway",
        prompt: "You have 1 slide to help the team act. What do you show?",
        choices: [
          {
            label: "One clean labeled chart with a bold headline telling the main takeaway",
            tag: "Visual Storyteller",
            feedback: "Perfection! A headline that states the insight beats a cluttered 6-chart dashboard every time.",
            deltas: { problem: 20, creativity: 30, people: 30, craft: 25 },
          },
          {
            label: "A 2-step recommendation the team can test next week with zero budget",
            tag: "Action Oriented",
            feedback: "Insight + practical next step is what turns a good analyst into a trusted advisor!",
            deltas: { problem: 30, creativity: 20, people: 30, craft: 20 },
          },
          {
            label: "A clear summary table plus a short note explaining how you checked accuracy",
            tag: "Transparent Craft",
            feedback: "Rock solid! Leaders love knowing they can trust every number on the page.",
            deltas: { problem: 25, creativity: 15, people: 20, craft: 35 },
          },
        ],
      },
    ],
    creative: [
      {
        time: "9:30 AM · Creative Brief",
        title: "Create a 60-second story that makes students care about ocean plastic",
        prompt: `Lights on, ${studentName}! You're stepping into the shoes of a ${careerTitle}. How do you start?`,
        choices: [
          {
            label: "Find one relatable human character or everyday moment instead of scary stats",
            tag: "Emotional Hook",
            feedback: "Spot on! One vivid human story moves hearts way faster than a wall of facts.",
            deltas: { problem: 15, creativity: 35, people: 30, craft: 15 },
          },
          {
            label: "Sketch a quick 4-frame storyboard: Hook → Twist → Discovery → Hope",
            tag: "Story Architect",
            feedback: "Smart structure! Even a 60-second piece feels cinematic when the pacing is planned.",
            deltas: { problem: 25, creativity: 30, people: 15, craft: 25 },
          },
          {
            label: "Gather 3 bold visual or audio inspirations to set a fresh, original mood",
            tag: "Style Explorer",
            feedback: "Great eye! Curating references helps your own original voice shine clearly.",
            deltas: { problem: 15, creativity: 35, people: 15, craft: 30 },
          },
        ],
      },
      {
        time: "1:45 PM · Feedback Round",
        title: "Your reviewer says the middle drags a little",
        prompt: "You worked hard on that middle scene. How do you respond?",
        choices: [
          {
            label: "Cut 15 seconds ruthlessly so the strongest moment hits faster",
            tag: "Bold Editor",
            feedback: "Real creators know editing is where the magic happens! Tighter pacing wins every time.",
            deltas: { problem: 25, creativity: 25, people: 20, craft: 30 },
          },
          {
            label: "Ask what exact second they felt their attention slip and test a fresh beat",
            tag: "Curious Collaborator",
            feedback: "Asking specific feedback questions turns vague comments into instant creative upgrades!",
            deltas: { problem: 20, creativity: 25, people: 35, craft: 20 },
          },
          {
            label: "Add a surprising visual shift or sound cue to wake up the middle section",
            tag: "Craft Alchemist",
            feedback: "Nice rhythm! Contrast in sound or visuals keeps audiences glued to the screen.",
            deltas: { problem: 15, creativity: 35, people: 15, craft: 30 },
          },
        ],
      },
      {
        time: "4:30 PM · Publish & Share",
        title: "Your finished piece is ready to enter the world!",
        prompt: "What final touch makes it shine?",
        choices: [
          {
            label: "Double-check all credits, captions, and permissions before publishing",
            tag: "Pro Integrity",
            feedback: "Respect! Crediting sources and adding captions makes your work accessible and ethical.",
            deltas: { problem: 20, creativity: 15, people: 30, craft: 30 },
          },
          {
            label: "Share a short behind-the-scenes note on how you built the idea",
            tag: "Community Builder",
            feedback: "People love seeing the process — behind-the-scenes posts build fans and mentors!",
            deltas: { problem: 15, creativity: 30, people: 35, craft: 15 },
          },
          {
            label: "Add it to your portfolio shelf with 2 lines on what you learned",
            tag: "Portfolio Habit",
            feedback: "Every finished small piece compounds into an unstoppable creative portfolio!",
            deltas: { problem: 25, creativity: 25, people: 20, craft: 30 },
          },
        ],
      },
    ],
    teaching: [
      {
        time: "9:30 AM · First Session",
        title: "A learner says 'I'm just bad at this topic'",
        prompt: `You're stepping in as a ${careerTitle}, ${studentName}. How do you open the session?`,
        choices: [
          {
            label: "Start with a relatable everyday example before introducing any jargon",
            tag: "Warm Simplifier",
            feedback: "Magic! Connecting new ideas to everyday life dissolves fear in seconds.",
            deltas: { problem: 20, creativity: 25, people: 35, craft: 15 },
          },
          {
            label: "Ask them which single small step felt confusing last time",
            tag: "Active Listener",
            feedback: "Spot on! Pinpointing the exact stuck spot shows respect and builds instant trust.",
            deltas: { problem: 30, creativity: 15, people: 35, craft: 15 },
          },
          {
            label: "Give them a 2-minute tiny win they can solve right away to spark confidence",
            tag: "Confidence Builder",
            feedback: "Brilliant! One quick win turns 'I can't' into 'Wait, I got that!'",
            deltas: { problem: 20, creativity: 25, people: 30, craft: 25 },
          },
        ],
      },
      {
        time: "1:45 PM · Midday Twist",
        title: "Half the group finished fast, half needs more time",
        prompt: "How do you keep everyone engaged without leaving anyone behind?",
        choices: [
          {
            label: "Give fast finishers a creative bonus challenge while coaching the rest",
            tag: "Adaptive Guide",
            feedback: "Master educator move! Everyone stays in their sweet spot of challenge.",
            deltas: { problem: 25, creativity: 30, people: 25, craft: 20 },
          },
          {
            label: "Pair learners up to explain the concept to each other in plain words",
            tag: "Peer Spark",
            feedback: "Teaching someone else deepens mastery for the helper and feels safer for the learner!",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 20 },
          },
          {
            label: "Draw a quick 3-step visual cheat sheet everyone can refer back to",
            tag: "Visual Clarity",
            feedback: "Visual anchors reduce memory overload and help learners become independent!",
            deltas: { problem: 25, creativity: 25, people: 20, craft: 30 },
          },
        ],
      },
      {
        time: "4:30 PM · Reflection",
        title: "Wrapping up an inspiring day",
        prompt: "How do you make tomorrow's session even better?",
        choices: [
          {
            label: "Ask for a 1-word mood check and one question they still have",
            tag: "Feedback Loop",
            feedback: "Simple, low-pressure, and super revealing — the best educators keep learning too!",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 20 },
          },
          {
            label: "Write down the analogy that made eyes light up so you can reuse it",
            tag: "Craft Library",
            feedback: "Collecting great explanations over time builds your signature teaching toolkit!",
            deltas: { problem: 20, creativity: 30, people: 20, craft: 30 },
          },
          {
            label: "Celebrate one specific effort a student made today, not just the final score",
            tag: "Growth Mentor",
            feedback: "Praising effort builds lifelong resilience!",
            deltas: { problem: 15, creativity: 20, people: 40, craft: 20 },
          },
        ],
      },
    ],
    business: [
      {
        time: "9:30 AM · Strategy Huddle",
        title: "Your club's campus event needs 100 sign-ups with a tiny budget",
        prompt: `Welcome to your day as a ${careerTitle}, ${studentName}! How do you start planning?`,
        choices: [
          {
            label: "Ask 5 students why they would or wouldn't attend before designing posters",
            tag: "Customer Discovery",
            feedback: "Smart! Listening first saves hours of guessing what people actually care about.",
            deltas: { problem: 25, creativity: 15, people: 35, craft: 15 },
          },
          {
            label: "List the 3 biggest costs and map a simple 1-page budget & timeline",
            tag: "Structured Planner",
            feedback: "Clarity wins! A clean 1-page plan turns chaos into calm execution.",
            deltas: { problem: 35, creativity: 10, people: 15, craft: 30 },
          },
          {
            label: "Brainstorm one memorable hook or partner club that doubles reach for free",
            tag: "Creative Growth",
            feedback: "Clever leverage! Partnerships and creative hooks beat big ad budgets.",
            deltas: { problem: 20, creativity: 35, people: 25, craft: 15 },
          },
        ],
      },
      {
        time: "1:45 PM · Curveball",
        title: "Your main guest speaker just had to reschedule!",
        prompt: "You have 48 hours before launch. What's your leadership move?",
        choices: [
          {
            label: "Turn that slot into a lively interactive workshop led by two top seniors",
            tag: "Agile Pivot",
            feedback: "Audience members often LOVE interactive sessions even more than lectures!",
            deltas: { problem: 25, creativity: 35, people: 25, craft: 15 },
          },
          {
            label: "Message 3 backup mentors clearly with exact time, topic, and why they're a fit",
            tag: "Calm Executor",
            feedback: "Clear, polite outreach with specifics gets fast 'yes' replies!",
            deltas: { problem: 30, creativity: 15, people: 30, craft: 20 },
          },
          {
            label: "Update the team transparently and split the next 3 action items cleanly",
            tag: "Clear Leader",
            feedback: "Calm communication keeps teams energized instead of panicking.",
            deltas: { problem: 25, creativity: 15, people: 35, craft: 20 },
          },
        ],
      },
      {
        time: "4:30 PM · Results Review",
        title: "Time to measure what actually worked",
        prompt: "How do you close the loop?",
        choices: [
          {
            label: "Compare which single channel brought the most sign-ups so you double down next time",
            tag: "Metrics Driven",
            feedback: "Tracking what actually moves the needle is the heart of smart business!",
            deltas: { problem: 35, creativity: 15, people: 15, craft: 30 },
          },
          {
            label: "Send a genuine thank-you note to everyone who helped and ask for 1 improvement tip",
            tag: "Relationship Builder",
            feedback: "Gratitude + curiosity builds a network that backs you for years!",
            deltas: { problem: 15, creativity: 15, people: 40, craft: 20 },
          },
          {
            label: "Write a crisp 4-line case study summarizing problem, action, and outcome",
            tag: "Impact Storyteller",
            feedback: "Boom — that 4-line summary is ready for your resume and LinkedIn!",
            deltas: { problem: 25, creativity: 25, people: 25, craft: 25 },
          },
        ],
      },
    ],
    science: [
      {
        time: "9:30 AM · Discovery Desk",
        title: "Two online articles make opposite claims about sleep and memory",
        prompt: `Step into your lab coat, ${studentName}! As a ${careerTitle}, how do you investigate?`,
        choices: [
          {
            label: "Check the original studies, sample sizes, and dates behind both headlines",
            tag: "Evidence Checker",
            feedback: "Pure scientific rigor! Headlines simplify — primary sources tell the real story.",
            deltas: { problem: 35, creativity: 10, people: 15, craft: 35 },
          },
          {
            label: "Design a clear comparison table showing where both studies agree and differ",
            tag: "Structured Thinker",
            feedback: "Super clear! Comparing methods side by side reveals why results diverge.",
            deltas: { problem: 30, creativity: 20, people: 20, craft: 25 },
          },
          {
            label: "Ask a teacher or mentor which peer-reviewed source is most trusted here",
            tag: "Wise Researcher",
            feedback: "Even Nobel scientists lean on domain experts to point them toward solid literature!",
            deltas: { problem: 20, creativity: 15, people: 35, craft: 20 },
          },
        ],
      },
      {
        time: "1:45 PM · Unexpected Result",
        title: "Your observation doesn't match your original hypothesis!",
        prompt: "What do you do when the evidence surprises you?",
        choices: [
          {
            label: "Celebrate it! Record the unexpected result honestly and ask why it happened",
            tag: "True Scientist",
            feedback: "YES! Some of history's greatest breakthroughs began with 'Wait, that's unexpected!'",
            deltas: { problem: 35, creativity: 25, people: 15, craft: 25 },
          },
          {
            label: "Check your steps and measurements carefully to rule out an error first",
            tag: "Careful Method",
            feedback: "Spot on! Verifying your setup makes every discovery rock-solid.",
            deltas: { problem: 30, creativity: 10, people: 15, craft: 35 },
          },
          {
            label: "Sketch a simple diagram to explain the mystery to a lab partner",
            tag: "Visual Collaborator",
            feedback: "Drawing what you observed often exposes a hidden variable instantly!",
            deltas: { problem: 20, creativity: 30, people: 30, craft: 20 },
          },
        ],
      },
      {
        time: "4:30 PM · Science Communication",
        title: "Share your finding so a non-scientist actually understands it",
        prompt: "How do you present your work?",
        choices: [
          {
            label: "Write a plain-English explainer with one clean diagram and honest limits",
            tag: "Clear Communicator",
            feedback: "Amazing! Science changes the world when everyday people can understand and trust it.",
            deltas: { problem: 20, creativity: 25, people: 35, craft: 25 },
          },
          {
            label: "List 2 follow-up questions that future research should test next",
            tag: "Curiosity Engine",
            feedback: "Great researchers leave a roadmap for the next discovery!",
            deltas: { problem: 30, creativity: 25, people: 20, craft: 25 },
          },
          {
            label: "Organize your lab notes and citations cleanly so anyone can verify your work",
            tag: "Reproducible Craft",
            feedback: "Reproducibility is the gold standard of modern science!",
            deltas: { problem: 25, creativity: 10, people: 20, craft: 40 },
          },
        ],
      },
    ],
    hardware: [
      {
        time: "9:30 AM · Workbench Brief",
        title: "Design a low-cost smart plant waterer for a school garden",
        prompt: `Welcome to the makerspace, ${studentName}! As a ${careerTitle}, where do you begin?`,
        choices: [
          {
            label: "Draw a labeled block diagram: Sensor → Brain → Pump → Power",
            tag: "System Blueprint",
            feedback: "Pro hardware habit! A clean block diagram prevents burnt parts and messy wiring.",
            deltas: { problem: 30, creativity: 20, people: 15, craft: 30 },
          },
          {
            label: "Test the logic in a free online circuit simulator before touching real parts",
            tag: "Safe Prototyper",
            feedback: "Smart and safe! Simulators let you break things 10 times for $0.",
            deltas: { problem: 35, creativity: 15, people: 10, craft: 35 },
          },
          {
            label: "Ask the gardener what plants need and how often they're checked",
            tag: "Real-World Fit",
            feedback: "Brilliant! Great engineering solves the exact real-world constraint.",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 15 },
          },
        ],
      },
      {
        time: "1:45 PM · Prototype Test",
        title: "The moisture sensor gives jumpy readings in sunlight",
        prompt: "Your prototype keeps turning on and off rapidly. How do you stabilize it?",
        choices: [
          {
            label: "Average the last 5 readings and add a small threshold buffer",
            tag: "Signal Wizard",
            feedback: "Classic robotics trick! Smoothing noisy sensors makes physical systems feel smart.",
            deltas: { problem: 35, creativity: 20, people: 10, craft: 30 },
          },
          {
            label: "Add a tiny physical shade cap and re-test under sunlight vs shade",
            tag: "Hands-On Tinkerer",
            feedback: "Sometimes a 2-minute physical tweak beats 100 lines of code!",
            deltas: { problem: 25, creativity: 30, people: 15, craft: 30 },
          },
          {
            label: "Log the exact readings in a table so you can spot the pattern clearly",
            tag: "Test Engineer",
            feedback: "Recording real test data turns guesswork into repeatable engineering!",
            deltas: { problem: 30, creativity: 10, people: 20, craft: 35 },
          },
        ],
      },
      {
        time: "4:30 PM · Build Showcase",
        title: "Show off your prototype cleanly",
        prompt: "How do you wrap up your maker log?",
        choices: [
          {
            label: "Photograph the diagram, list the parts, and explain what you'd improve in v2",
            tag: "Maker Portfolio",
            feedback: "Awesome! Documented build logs stand out hugely in college and internship apps.",
            deltas: { problem: 20, creativity: 25, people: 25, craft: 30 },
          },
          {
            label: "Walk a friend through how the inputs and outputs connect in 60 seconds",
            tag: "Clear Explainer",
            feedback: "If you can explain hardware simply, you truly understand it!",
            deltas: { problem: 20, creativity: 20, people: 35, craft: 25 },
          },
          {
            label: "Double-check safety limits, battery life, and neat labeling",
            tag: "Reliable Builder",
            feedback: "Reliability and safety are what separate toys from real products!",
            deltas: { problem: 30, creativity: 10, people: 20, craft: 35 },
          },
        ],
      },
    ],
    law: [
      {
        time: "9:30 AM · Case Brief",
        title: "Students are confused about scholarship eligibility rules",
        prompt: `Step into your role as a ${careerTitle}, ${studentName}! How do you start clarifying the rules?`,
        choices: [
          {
            label: "Read the official public notification line-by-line and note the exact dates",
            tag: "Primary Source Pro",
            feedback: "Golden rule of law & policy! Always verify the primary official text first.",
            deltas: { problem: 35, creativity: 10, people: 15, craft: 35 },
          },
          {
            label: "Turn the dense paragraphs into a simple 5-step plain-English checklist",
            tag: "Plain Language Advocate",
            feedback: "Making complex rules accessible to ordinary people is an incredible superpower!",
            deltas: { problem: 25, creativity: 25, people: 30, craft: 20 },
          },
          {
            label: "Check which student groups might accidentally get excluded by a hidden clause",
            tag: "Fairness Lens",
            feedback: "Thoughtful and sharp! Great legal & civic minds look out for who might be missed.",
            deltas: { problem: 25, creativity: 20, people: 35, craft: 15 },
          },
        ],
      },
      {
        time: "1:45 PM · Debate Moment",
        title: "Two classmates argue opposite sides of a school AI policy",
        prompt: "You're asked to help find a fair middle ground. What's your move?",
        choices: [
          {
            label: "Summarize the strongest argument from BOTH sides fairly before proposing rules",
            tag: "Balanced Thinker",
            feedback: "Master-level advocacy! People listen when they feel truly understood first.",
            deltas: { problem: 25, creativity: 15, people: 35, craft: 25 },
          },
          {
            label: "Draft 3 clear, testable guidelines (where AI helps vs where original work matters)",
            tag: "Policy Drafter",
            feedback: "Practical, clear rules beat vague bans every single time!",
            deltas: { problem: 30, creativity: 25, people: 20, craft: 25 },
          },
          {
            label: "Check what examples other schools or official education bodies recommend",
            tag: "Precedent Hunter",
            feedback: "Looking at real precedents saves you from repeating common mistakes!",
            deltas: { problem: 35, creativity: 15, people: 15, craft: 30 },
          },
        ],
      },
      {
        time: "4:30 PM · Public Summary",
        title: "Finalize your clear civic guide",
        prompt: "What makes your summary trustworthy?",
        choices: [
          {
            label: "Link the exact official sources and add a clear note to check updates",
            tag: "Trusted Citation",
            feedback: "Impeccable discipline! Clear citations and scope notes keep guidance honest.",
            deltas: { problem: 30, creativity: 10, people: 25, craft: 35 },
          },
          {
            label: "Test-read it with a younger student to ensure every word is crystal clear",
            tag: "Accessible Voice",
            feedback: "If a 14-year-old understands it easily, you nailed clear communication!",
            deltas: { problem: 20, creativity: 25, people: 35, craft: 20 },
          },
          {
            label: "Write a 3-point summary of the key takeaway right at the top",
            tag: "Executive Clarity",
            feedback: "Leading with the takeaway respects everyone's time!",
            deltas: { problem: 25, creativity: 20, people: 30, craft: 25 },
          },
        ],
      },
    ],
  };

  return templates[domain];
}

export interface CareerSimulatorProps {
  profile: Profile | null;
  path: CareerPath | null;
  onAddFollowUpTasks: (tasks: Task[]) => void;
  onOpenBuddy: (prompt: string) => void;
  onOpenLibrary: () => void;
  onOpenTasks: () => void;
}

export function CareerSimulator({
  profile,
  path,
  onAddFollowUpTasks,
  onOpenBuddy,
  onOpenLibrary,
  onOpenTasks,
}: CareerSimulatorProps) {
  const careerTitle = path?.title || "UX Designer";
  const studentName = firstName(profile?.name);
  const domain = useMemo(() => detectDomain(path), [path]);
  const scenes = useMemo(
    () => buildScenes(domain, careerTitle, studentName),
    [domain, careerTitle, studentName],
  );

  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [scores, setScores] = useState({
    problem: 20,
    creativity: 20,
    people: 20,
    craft: 20,
  });
  const [history, setHistory] = useState<string[]>([]);
  const [addedTasks, setAddedTasks] = useState(false);

  const finished = step >= scenes.length;
  const currentScene = scenes[Math.min(step, scenes.length - 1)];

  function choose(index: number) {
    if (selected !== null) return;
    const option = currentScene.choices[index];
    setSelected(index);
    setScores((prev) => ({
      problem: Math.min(100, prev.problem + option.deltas.problem),
      creativity: Math.min(100, prev.creativity + option.deltas.creativity),
      people: Math.min(100, prev.people + option.deltas.people),
      craft: Math.min(100, prev.craft + option.deltas.craft),
    }));
    setHistory((prev) => [...prev, option.tag]);
  }

  function nextScene() {
    setSelected(null);
    setStep((s) => s + 1);
  }

  function restart() {
    setStep(0);
    setSelected(null);
    setScores({ problem: 20, creativity: 20, people: 20, craft: 20 });
    setHistory([]);
    setAddedTasks(false);
  }

  const topTrait = useMemo(() => {
    const entries: Array<[string, number, string]> = [
      ["Problem Solver", scores.problem, "You naturally break tricky moments into calm, logical steps."],
      ["Creative Spark", scores.creativity, "You love fresh angles, storytelling, and imaginative fixes."],
      ["People Champion", scores.people, "You put real humans, empathy, and teamwork first."],
      ["Hands-On Craftsperson", scores.craft, "You care deeply about building clean, trustworthy work."],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0];
  }, [scores]);

  function addSimTasks() {
    const newTasks: Task[] = [
      {
        id: `sim-1-${Date.now()}`,
        title: `Try a real ${careerTitle} mini-challenge (${topTrait[0]})`,
        description: `Based on your Day-in-the-Life Simulation (${history.join(" · ")}), spend 20 minutes practicing a real beginner exercise.`,
        minutes: 20,
        done: false,
        color: "lime",
        category: "learn",
      },
      {
        id: `sim-2-${Date.now() + 1}`,
        title: `Reflect on your ${careerTitle} simulation vibe`,
        description: `Write 3 lines about which scene excited you most (Morning, Midday Twist, or Show Your Work) and what you want to try next.`,
        minutes: 15,
        done: false,
        color: "pink",
        category: "identity",
      },
    ];
    onAddFollowUpTasks(newTasks);
    setAddedTasks(true);
  }

  return (
    <section className="simulator-shell" aria-label="Day-in-the-Life Career Simulator">
      <div className="section-head simulator-head">
        <div>
          <p className="eyebrow" style={{ color: "#C6A76B" }}>
            STANDOUT INTERACTIVE EXPERIENCE · 60-SECOND CAREER TEST DRIVE
          </p>
          <h2>
            Day-in-the-Life Simulator: <span>{careerTitle}</span>
          </h2>
          <p>
            Don’t just read about {careerTitle} — play 3 real moments from a
            typical day, make decisions, and discover if this work actually
            matches your energy.
          </p>
        </div>
        <div className="simulator-head-actions">
          <button type="button" className="ghost-button" onClick={restart}>
            <RotateCcw size={15} /> Restart Day
          </button>
          <button type="button" className="ghost-button" onClick={onOpenLibrary}>
            <Compass size={15} /> Switch Career
          </button>
        </div>
      </div>

      <div className="simulator-grid">
        <div className="simulator-stage-card">
          {!finished ? (
            <>
              <div className="simulator-timeline" aria-label="Simulation progress">
                {scenes.map((scene, idx) => (
                  <span
                    key={scene.time}
                    className={`sim-time-pill${
                      idx === step
                        ? " is-current"
                        : idx < step
                          ? " is-done"
                          : ""
                    }`}
                  >
                    {idx === 0 ? (
                      <Sun size={14} />
                    ) : idx === 1 ? (
                      <Zap size={14} />
                    ) : (
                      <Sunset size={14} />
                    )}
                    Scene {idx + 1} of {scenes.length}
                  </span>
                ))}
              </div>

              <div className="sim-scene-banner">
                <span className="sim-clock">{currentScene.time}</span>
                <h3>{currentScene.title}</h3>
                <p>{currentScene.prompt}</p>
              </div>

              <div className="sim-choices">
                {currentScene.choices.map((choice, idx) => {
                  const isPicked = selected === idx;
                  const isDimmed = selected !== null && !isPicked;
                  return (
                    <button
                      key={choice.label}
                      type="button"
                      className={`sim-choice-btn${isPicked ? " is-picked" : ""}${
                        isDimmed ? " is-dimmed" : ""
                      }`}
                      onClick={() => choose(idx)}
                      disabled={selected !== null && !isPicked}
                    >
                      <span className="sim-choice-tag">{choice.tag}</span>
                      <strong>{choice.label}</strong>
                    </button>
                  );
                })}
              </div>

              {selected !== null && (
                <div className="sim-feedback-box" role="status">
                  <div className="sim-feedback-copy">
                    <span className="sim-feedback-label">
                      <Sparkles size={15} /> Mentor Insight
                    </span>
                    <p>{currentScene.choices[selected].feedback}</p>
                  </div>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={nextScene}
                  >
                    {step + 1 < scenes.length
                      ? `Continue to Scene ${step + 2}`
                      : "See My Career Vibe Report"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="sim-result-card">
              <div className="sim-result-badge">
                <Gamepad2 size={18} /> Day Complete · {careerTitle}
              </div>
              <h3>Your Career Vibe: {topTrait[0]}</h3>
              <p>{topTrait[2]}</p>

              <div className="sim-tags-row">
                {history.map((tag, i) => (
                  <span key={`${tag}-${i}`} className="sim-earned-tag">
                    <CheckCircle2 size={14} /> {tag}
                  </span>
                ))}
              </div>

              <div className="sim-result-question">
                <h4>How did this day feel to you?</h4>
                <p>
                  If you smiled while solving these moments, add 2 practice
                  tasks right to <strong>My Tasks</strong>. If it felt off, test
                  a completely different career from our 56-career library!
                </p>
              </div>

              <div className="sim-result-actions">
                {!addedTasks ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={addSimTasks}
                  >
                    <ListPlus size={16} /> Add 2 Tailored Tasks to My Tasks
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={onOpenTasks}
                  >
                    <CheckCircle2 size={16} /> Added! Go to My Tasks{" "}
                    <ArrowRight size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() =>
                    onOpenBuddy(
                      `I just played the Day-in-the-Life Simulator for ${careerTitle} and got "${topTrait[0]}" (${history.join(", ")}). What beginner skill or career fits this vibe best?`,
                    )
                  }
                >
                  <MessageSquareHeart size={16} /> Ask Nox About This
                </button>
                <button type="button" className="text-button" onClick={restart}>
                  Play again with different choices
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="simulator-meters-card" aria-label="Live Work-Style Meters">
          <p className="eyebrow" style={{ color: "#C6A76B" }}>
            LIVE WORK-STYLE METERS
          </p>
          <h3>How you work</h3>
          <p className="sim-meters-note">
            Every choice updates your natural career vibe in real time.
          </p>
          <div className="sim-meter-list">
            {[
              { label: "Problem Solving", val: scores.problem, color: "#C6A76B" },
              { label: "Creativity", val: scores.creativity, color: "#C6A76B" },
              { label: "People & Clarity", val: scores.people, color: "#C6A76B" },
              { label: "Hands-On Craft", val: scores.craft, color: "#C6A76B" },
            ].map((meter) => (
              <div key={meter.label} className="sim-meter">
                <div className="sim-meter-head">
                  <span>{meter.label}</span>
                  <strong>{meter.val}%</strong>
                </div>
                <div className="sim-meter-track">
                  <span
                    style={{
                      width: `${meter.val}%`,
                      background: meter.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="sim-tip-box">
            <strong>Why this exists</strong>
            <p>
              Most students pick careers by title alone. Testing a mini-day
              first helps you discover what kind of daily problems you actually
              enjoy solving!
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
