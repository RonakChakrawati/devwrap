import type { PlatformWrap } from '@/lib/providers/types';
import type { StoryStats } from '@/lib/story';

export interface Archetype {
  id: string;
  title: string;
  /** Human-readable reason. Always names the number that fired the rule. */
  line: string;
}

/** Grouping is manual so the copy is identical regardless of the runtime locale. */
function count(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function pickArchetype(wrap: PlatformWrap, stats: StoryStats): Archetype {
  const commits = wrap.totals.commits ?? 0;
  const pulls = wrap.totals.pulls ?? 0;
  const reviews = wrap.totals.reviews ?? 0;
  const newRepos = wrap.totals.newRepos ?? 0;

  if (stats.activeDays >= 330) {
    return {
      id: 'the-machine',
      title: 'The Machine',
      line: `${count(stats.activeDays)} active days. The graph barely has a gap in it.`,
    };
  }

  if (stats.longestStreak >= 100) {
    return {
      id: 'the-streak-keeper',
      title: 'The Streak Keeper',
      line: `${count(stats.longestStreak)} days in a row without breaking the chain.`,
    };
  }

  if (stats.weekendShare >= 0.4) {
    return {
      id: 'the-weekend-warrior',
      title: 'The Weekend Warrior',
      line: `${percent(stats.weekendShare)} of your contributions landed on a weekend.`,
    };
  }

  if (pulls >= 50) {
    return {
      id: 'the-closer',
      title: 'The Closer',
      line: `${count(pulls)} pull requests merged into other people's work.`,
    };
  }

  if (reviews >= commits * 0.2) {
    return {
      id: 'the-architect',
      title: 'The Architect',
      line: `${count(reviews)} reviews against ${count(commits)} commits. You spend real time on the gate.`,
    };
  }

  if (newRepos >= 12) {
    return {
      id: 'the-spark',
      title: 'The Spark',
      line: `${count(newRepos)} new repositories. You start more than most people finish.`,
    };
  }

  if (stats.activeDays >= 150) {
    return {
      id: 'the-steadfast',
      title: 'The Steadfast',
      line: `${count(stats.activeDays)} active days, no single run worth bragging about.`,
    };
  }

  if (stats.activeDays <= 9) {
    return {
      id: 'the-beginning',
      title: 'The Beginning',
      line: `${count(stats.activeDays)} active days. Not much to go on, but it started.`,
    };
  }

  return {
    id: 'the-returning',
    title: 'The Returning',
    line: `${count(stats.activeDays)} active days. In and out, never gone.`,
  };
}
