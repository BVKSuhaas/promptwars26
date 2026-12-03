import type { AIContext, MapNode, Task } from "./types";
import { generatePaths } from "./generators";
export interface FutureContext extends AIContext {
  jump: number;
}
export interface FutureEvent {
  phase: string;
  title: string;
  description: string;
}
export function futureTimeline(context: FutureContext): {
  events: FutureEvent[];
} {
  const name = context.profile.name,
    path = context.path?.title || "a path you enjoy";
  const completed = (context.nodes || []).filter((node) => node.done);
  const skills = (context.nodes || [])
    .filter((node) => node.kind === "skill" && !node.done)
    .slice(0, 2);
  const skill =
    skills.map((node) => node.title).join(" and ") ||
    "one useful foundation skill";
  return {
    events: [
      {
        phase: "Your starting point",
        title: `${name}, you already have a beginning`,
        description: `You have ${completed.length} completed map steps and ${context.profile.hours} hours available each week. The goal is steady practice, not perfection.`,
      },
      {
        phase: "Next 30 days",
        title: "A skill that feels less unfamiliar",
        description: `Try ${skill} in short sessions. Write down what you enjoy, what is difficult, and what you want to explore next.`,
      },
      {
        phase: "Next 3 months",
        title: "One small thing you can show",
        description: `A finished project can help you test your interest in ${path}. Ask a teacher, friend, or mentor for feedback before choosing the next project.`,
      },
      {
        phase: "When a suitable opportunity fits",
        title: "Try one verified shared experience",
        description: `A school workshop, ideathon, project showcase, or beginner competition could help you practise ${path} with others. These are opportunity types, not actual listings. Check the organiser, age, cost, date, and safeguarding with a trusted adult.`,
      },
      {
        phase: `Within ${context.jump} ${context.jump === 1 ? "year" : "years"}`,
        title: "More choices, not a guaranteed outcome",
        description: /class\s*10|class\s*11|class\s*12/i.test(
          context.profile.level,
        )
          ? context.jump === 1
            ? "You could have a clearer subject or stream direction after small experiments. Compare MPC/BiPC, Commerce, Arts, and suitable diplomas by the subjects and prerequisites, with your school and official sources."
            : context.jump === 3
              ? "Depending on your school stage and chosen route, you could be exploring higher study, a diploma, or more advanced projects. Verify degree and entrance requirements before choosing; this timeline is not a promise."
              : "Depending on your education route and eligibility, you could have stronger project examples and be ready to explore a supervised internship or an early role. There is no guaranteed application result or fixed schedule."
          : "You could be ready to explore a beginner internship or first-job application with a few clear project examples. Eligibility and results depend on the role and your circumstances.",
      },
      {
        phase: "A possible day in your life",
        title: "Learning, making, and asking better questions",
        description: `You spend part of a day practising ${path}, helping someone with a small useful project, and learning from feedback. This is a possibility to explore, not a prediction.`,
      },
    ],
  };
}
export function futureLetter(context: FutureContext): {
  text: string;
  tasks: Task[];
} {
  const next = (context.nodes || []).find(
    (node) => node.kind === "skill" && !node.done,
  );
  const title = next?.title || "one foundation skill";
  return {
    text: `Dear ${context.profile.name},\n\nWhen I was where you are now, I wanted the whole answer at once. What helped was smaller: I made room for ${context.profile.hours} hours a week, tried things, and kept the work I finished.\n\nYou do not need to prove a perfect future today. Try ${title}, make one small example, and ask someone you trust what they notice. Choosing ${context.path?.title || "a path"} is an experiment, not a promise you can never change.\n\nIf life gets busy, slow down without giving up on yourself. The next small step is still there.\n\nYour possible future self — ${context.jump} ${context.jump === 1 ? "year" : "years"} ahead.`,
    tasks: [
      {
        id: `future-skill-${next?.id || "practice"}`,
        title: `Spend 20 minutes on ${title}`,
        description:
          "Try one example. Stop after a focused session and save what you learn.",
        minutes: 20,
        done: false,
        color: "lime" as Task["color"],
        nodeId: next?.id,
      },
      {
        id: "future-small-build",
        title: "Sketch one tiny project",
        description:
          "Write who it helps, the one feature to build first, and what you will show.",
        minutes: 30,
        done: false,
        color: "violet",
      },
      {
        id: "future-mentor-chat",
        title: "Ask a trusted senior one question",
        description:
          "Share your current interests and ask for one useful next step. Check big decisions together.",
        minutes: 15,
        done: false,
        color: "cyan",
      },
    ],
  };
}
export function futureChat(context: FutureContext): { text: string } {
  const message = (context.message || "").toLowerCase();
  const empathetic = /behind|sad|anxious|parent|pressure|fail|worry|skip/.test(
    message,
  );
  return {
    text: `${empathetic ? "When I was where you are now, I also wanted reassurance. I learned that someone else’s pace was not a fair measure of mine." : "When I was where you are now, I learned more from one small finished thing than from waiting for a perfect plan."}\n\nFor your ${context.path?.title || "current"} path, I would protect one 20-minute practice session this week and save one example of your work. With ${context.profile.hours} hours available, you can choose a pace that fits real life.\n\nI am a possible version of you, not a prediction. Talk through important subject or career decisions with someone you trust. What is one small thing you can try today, ${context.profile.name}?`,
  };
}
export function buddyResponse(context: AIContext): {
  text: string;
  tasks: Task[];
} {
  const name = context.profile.name,
    path = context.path?.title || "a path you enjoy";
  const message = (context.message || "").toLowerCase();
  const nodes = context.nodes || [],
    next = nodes.find((node) => node.kind === "skill" && !node.done);
  const remaining = Math.max(
    0,
    context.profile.hours * 60 -
      (context.tasks || []).reduce((sum, task) => sum + task.minutes, 0),
  );
  const task: Task = {
    id: `buddy-${Date.now()}`,
    title: next ? `Practise ${next.title}` : "Try one small career experiment",
    description:
      "Set a 20-minute timer, try one example, and save a note about what you learned.",
    minutes: 20,
    done: false,
    color: "lime" as Task["color"],
    nodeId: next?.id,
  };
  const finished = nodes.filter((node) => node.done).length;
  let text: string;
  if (/parent|medicine.*design|design.*medicine/.test(message))
    text = `${name}, it makes sense to feel pulled in two directions. You can care about your family’s hopes and still take your own interests seriously.\n\n1. Write what you enjoy about each direction, not just the title.\n2. Try a tiny design project and one short science activity. Compare the process.\n3. Bring those examples to a calm conversation with a teacher or trusted adult. Check course requirements before any decision.\n\nYou do not need to settle your whole future today.`;
  else if (
    /behind|unmotivated|sad|overwhelm|stressed|anxious|fail/.test(message)
  )
    text = `${name}, you are not a failed version of someone else. A busy or difficult week does not erase your progress. You have already completed ${finished} map steps.\n\nLet’s lower the pressure: choose one 20-minute task, stop when the timer ends, and count that as showing up. Your ${context.profile.hours} weekly hours are a guide, not a test. If the feeling is weighing on you, talk with someone you trust.\n\nWhat would make the next small step feel easier?`;
  else if (
    /^(hi|hello|hey|thanks|thank you|how are you|sup)[!.?\s]*$/.test(message)
  )
    text = `Hey ${name}! I’m glad you’re here. We can talk about student life or take one small step toward ${path}. No pressure to have it all figured out.\n\nWant a quick project idea, a simple explanation, or a plan for this week?`;
  else if (/resume|linkedin|interview|portfolio/.test(message))
    text = `For ${path}, ${name}, start with honest evidence, not fancy wording.\n\n1. Choose one finished project and explain who it helps.\n2. Write the problem, what you did, and what you learned. Do not claim skills you have not practised.\n3. In an interview, use that example to answer a question clearly, then say what you would improve.\n\nOpen your Identity Studio to build a first draft and practise a question.`;
  else if (/job|internship|hackathon|opportunity|scholarship/.test(message))
    text = `${name}, look for beginner-friendly ${/hackathon/.test(message) ? "hackathon or workshop" : "opportunity"} types that fit ${context.profile.level} and your ${path} path.\n\n1. Use your college/school notice board, an official organizer page, or a trusted community to discover options.\n2. Verify the actual deadline, age/degree eligibility, cost, and any safeguarding requirements. I will not invent those details.\n3. Save an opportunity in your tracker only after you check it. Start with one project you can show.\n\nThe Opportunity Radar contains labeled sample types, not live listings.`;
  else if (/compare|pros|cons|choose|stream|branch/.test(message)) {
    const alternative = generatePaths(context.profile).find(
      (option) => option.id !== context.path?.id,
    );
    text = `Let’s compare the work, not just the names, ${name}.\n\n**${path}:** ${context.path?.fit || "Try one small example to see whether the process interests you."} Watch out for: ${context.path?.tradeoff || "Learning takes practice."}\n\n**${alternative?.title || "A second route"}:** ${alternative?.fit || "Choose an alternative from your library."} Watch out for: ${alternative?.tradeoff || "Check the entry requirements."}\n\nUse the Career Library to compare daily work, subjects, and first projects. Try one 20-minute activity in each direction, then discuss course eligibility with a teacher or official institution. This is an early hunch, not a ranking or guarantee.`;
  } else if (/explain|analogy|like i|what is|what does/.test(message)) {
    const focus =
      nodes.find(
        (node) =>
          node.kind !== "student" && message.includes(node.title.toLowerCase()),
      ) ||
      context.lastViewedNode ||
      next;
    text = `${name}, think of **${focus?.title || "a new skill"}** like learning to cook: first understand one ingredient, try one small recipe, then adjust after feedback. You do not need to run a whole restaurant on day one.\n\nFor your ${path} path: ${focus?.description || "Choose one small example and explain what it does."} ${focus?.why || "A useful example makes abstract ideas easier to understand."}\n\nTry one example for 20 minutes, then explain it to a classmate in two sentences. Tell me which word or step still feels unclear.`;
  } else if (/resource|course|community|tutorial/.test(message))
    text = `For ${next?.title || path}, ${name}, start with one beginner lesson or official reference—not ten tabs. Then do one practice exercise.\n\nFree options to check include library or campus study groups, moderated peer communities, and official documentation. Verify cost, beginner level, privacy, and safeguarding; I will not invent a course link.\n\nUse your Learn panel for a 20-minute sprint and save one question to ask afterward.`;
  else if (/plan|week|basics|stuck/.test(message)) {
    const todo = (context.tasks || []).filter((task) => !task.done).slice(0, 3);
    text = `${name}, let’s work with your real ${context.profile.hours}-hour week, not add pressure. You have ${finished} completed map steps.\n\n${todo.length ? todo.map((item, index) => `${index + 1}. **${item.title}** — ${item.minutes} minutes. ${item.description}`).join("\n") : "Start with a 20-minute example of " + (next?.title || "one foundation skill") + ". Stop after one useful attempt."}\n\n${remaining < 20 ? "Your planned time is full. Use Rebalance or shorten a task before adding another." : "Choose one task for today and leave the rest for later."} I will only add or change tasks when you use the controls.`;
  } else if (/30|60|90|roadmap/.test(message))
    text = `Here is a small 30/60/90-day route for ${path}, ${name}:\n\n**Days 1–30:** practise ${next?.title || "one foundation skill"} for 20 minutes at a time and keep examples.\n**Days 31–60:** make one tiny project and ask one person for feedback.\n**Days 61–90:** improve the project, write a clear description, and explore one verified beginner opportunity.\n\nUse your ${context.profile.hours} weekly hours as the limit. It is okay to adjust the dates if life gets busy.`;
  else if (/project|idea|surprise|build/.test(message))
    text = `Try a **tiny student-help project**, ${name}: make a study tracker, subject explorer, or clear one-page guide that helps a classmate. For ${path}, use ${next?.title || "one skill from your map"} rather than learning everything at once.\n\n1. Pick one student problem.\n2. Sketch one useful feature.\n3. Build a small first version.\n4. Ask one classmate to try it, then improve one detail.\n\nYour Build & Showcase panel can turn this into a README and a portfolio example.`;
  else
    text = `${name}, let’s make ${path} feel smaller. You have ${context.profile.hours} hours available this week and ${finished} completed map steps.\n\n1. Start with **${next?.title || "one useful foundation skill"}** for 20 minutes.\n2. Try a tiny example, rather than only watching a tutorial.\n3. Save what you learned and check your step off.\n\nIf you tell me exactly what feels confusing, I can break it into a smaller step.`;
  return { text, tasks: remaining >= 20 ? [task] : [] };
}
