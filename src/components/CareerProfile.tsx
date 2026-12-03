import { ArrowRight, BookOpen, Clock3, Compass, GraduationCap, Heart, Lightbulb, PencilLine, Sparkles, UserRound } from "lucide-react";
import type { CareerState, Interest } from "../../shared/types";

export interface CareerProfileProps {
  state: CareerState;
  /** Zero-based intake step: education 0, interests 1, subjects/strengths 2, time 3, clarity 4. */
  onEdit: (step?: number) => void;
  onChangePath: () => void;
  onLibrary: () => void;
}
const interestLabels: Record<Interest, string> = {
  ai: "Apps & AI", design: "Websites & design", data: "Data & numbers", unsure: "Still exploring",
  software: "Software development", cybersecurity: "Cybersecurity", games: "Games", robotics: "Hardware & robots",
  business: "Business & money", health: "Health & life sciences", "social-impact": "Social impact",
  media: "Content & media", teaching: "Teaching & helping people", science: "Science & research",
  law: "Law & public service", arts: "Arts & performance",
};
function Choices({ values, empty = "Not added yet" }: { values: string[]; empty?: string }) {
  return values.length ? <ul className="cos-profile-chips">{values.map((value, index) => <li key={`${value}-${index}`}>{value}</li>)}</ul> : <p className="cos-profile-empty-value">{empty}</p>;
}
export default function CareerProfile({ state, onEdit, onChangePath, onLibrary }: CareerProfileProps) {
  const { profile, path } = state;
  const interests = profile ? (profile.interests?.length ? profile.interests : [profile.interest]).map((value) => interestLabels[value] || value) : [];
  const confusions = profile ? profile.confusions?.length ? profile.confusions : profile.confusion ? [profile.confusion] : [] : [];
  const education = profile ? [profile.level, profile.streamOther || profile.stream, profile.branchOther || profile.branch].filter((value): value is string => !!value) : [];
  const edit = (label: string, step: number) => <button type="button" className="cos-profile-edit" onClick={() => onEdit(step)} aria-label={`Edit ${label}`}><PencilLine size={15} aria-hidden="true" /><span>Edit</span></button>;
  return <div className="cos-career-profile">
    <header className="cos-profile-heading"><div><p className="cos-eyebrow">PERSONAL DIRECTION</p><h1>Career Profile</h1><p>Your starting point, interests and chosen career — always open to change.</p></div><button type="button" className="cos-button cos-button-quiet" onClick={() => onEdit()}><PencilLine size={17} aria-hidden="true" />{profile ? "Edit career setup" : "Complete career setup"}</button></header>
    <section className="cos-glass cos-profile-identity" aria-labelledby="cos-person-title"><span className="cos-profile-avatar" aria-hidden="true">{profile?.name.trim().charAt(0).toUpperCase() || <UserRound size={28} />}</span><div><h2 id="cos-person-title">{profile?.name || "Your personal starting point"}</h2><p>{profile ? `${profile.level} · ${profile.hours} hours each week` : "Add a little about yourself to personalise your career tools."}</p></div>{edit("name and education", 0)}</section>
    <section className="cos-glass cos-chosen-career" aria-labelledby="cos-chosen-title"><div className="cos-card-top"><span className="cos-eyebrow"><Compass size={16} aria-hidden="true" />CHOSEN CAREER</span><span className="cos-status">{path ? "Current direction" : "Not selected"}</span></div><h2 id="cos-chosen-title">{path?.title || "Choose a path to try."}</h2><p>{path?.subtitle || "Explore possible careers and choose a direction that fits your interests. You can change it as you learn."}</p>{path && <><Choices values={path.tags} /><div className="cos-profile-path-notes"><div><h3>Why this path</h3><p>{path.fit}</p></div><div><h3>Worth considering</h3><p>{path.tradeoff}</p></div></div></>}<div className="cos-profile-actions"><button type="button" className="cos-button cos-button-gold" onClick={onChangePath}>{path ? "Change chosen path" : "Choose a career"}<ArrowRight size={17} aria-hidden="true" /></button><button type="button" className="cos-button cos-button-quiet" onClick={onLibrary}><BookOpen size={17} aria-hidden="true" />Career Library</button></div></section>
    <section aria-labelledby="cos-intake-title"><div className="cos-profile-section-heading"><h2 id="cos-intake-title">What shapes your plan</h2><p>Your current setup choices. Edit any part as your priorities change.</p></div><div className="cos-profile-intake-grid">
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><GraduationCap size={18} aria-hidden="true" />Education</h3>{edit("education", 0)}</div><Choices values={education} /></article>
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><Heart size={18} aria-hidden="true" />Interests</h3>{edit("interests", 1)}</div><Choices values={interests} /></article>
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><BookOpen size={18} aria-hidden="true" />Subjects</h3>{edit("subjects", 2)}</div><Choices values={profile?.subjects || []} /></article>
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><Sparkles size={18} aria-hidden="true" />Strengths</h3>{edit("strengths", 2)}</div><Choices values={profile?.strengths || []} /></article>
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><Clock3 size={18} aria-hidden="true" />Available time</h3>{edit("available time", 3)}</div>{profile ? <p className="cos-profile-hours"><strong>{profile.hours}</strong> hours per week</p> : <p className="cos-profile-empty-value">Not set yet</p>}<p className="cos-caption">A comfortable time budget, not a target to exceed.</p></article>
      <article className="cos-glass cos-intake-card"><div className="cos-card-top"><h3><Lightbulb size={18} aria-hidden="true" />Clarity you want</h3>{edit("what feels unclear", 4)}</div><Choices values={confusions} /></article>
    </div></section>
    {!!profile?.quizAnswers?.length && <section className="cos-glass cos-profile-quiz" aria-labelledby="cos-quiz-title"><h2 id="cos-quiz-title">Deeper reflection</h2><p className="cos-caption">Your saved answers from the optional career quiz.</p><ul>{profile.quizAnswers.map((answer, index) => <li key={index}>{answer}</li>)}</ul><button type="button" className="cos-text-link" onClick={() => onEdit(4)}>Revisit your reflection<ArrowRight size={16} aria-hidden="true" /></button></section>}
  </div>;
}
