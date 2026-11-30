/**
 * Skill graph — derives the constellation's structure from real content.
 *
 * Nothing here is hand-drawn: two skills are linked only when they appear
 * together in the same project or role, and a skill's "used in" list is exactly
 * the projects and roles whose technology list names it. Editing the CMS
 * content reshapes the 3D view with no further work.
 *
 * Pure and dependency-free so it can run on the server or in the browser.
 */

import type { Project, SkillCategory, TimelineItem } from './types'

export interface SkillNode {
  id: string
  category: string
  color: string
  /** Where this skill was used — project titles and "Role · Org" strings. */
  usedIn: string[]
}

export interface SkillEdge {
  a: string
  b: string
  /** How many projects/roles used both. */
  weight: number
}

export interface SkillGraph {
  categories: Array<{ name: string; color: string; skills: string[] }>
  nodes: SkillNode[]
  edges: SkillEdge[]
}

const key = (s: string) => s.trim().toLowerCase()

export function buildSkillGraph(
  skills: SkillCategory[],
  projects: Project[],
  timeline: TimelineItem[]
): SkillGraph {
  const canonical = new Map<string, string>()
  const nodes = new Map<string, SkillNode>()

  for (const cat of skills) {
    for (const skill of cat.skills) {
      if (canonical.has(key(skill))) continue
      canonical.set(key(skill), skill)
      nodes.set(skill, { id: skill, category: cat.category, color: cat.color, usedIn: [] })
    }
  }

  const sources: Array<{ label: string; tech: string[] }> = [
    ...projects.map((p) => ({ label: p.title.split(' — ')[0], tech: p.technologies })),
    ...timeline
      .filter((t) => t.type === 'work')
      .map((t) => ({ label: `${t.organization.split(' (')[0]}`, tech: t.technologies ?? [] })),
  ]

  const weights = new Map<string, number>()

  for (const source of sources) {
    const present = [
      ...new Set(
        source.tech.map((t) => canonical.get(key(t))).filter((t): t is string => Boolean(t))
      ),
    ]
    for (const skill of present) nodes.get(skill)!.usedIn.push(source.label)

    for (let i = 0; i < present.length; i++) {
      for (let j = i + 1; j < present.length; j++) {
        const [a, b] = [present[i], present[j]].sort()
        const k = `${a}\u0000${b}`
        weights.set(k, (weights.get(k) ?? 0) + 1)
      }
    }
  }

  const edges: SkillEdge[] = [...weights.entries()].map(([k, weight]) => {
    const [a, b] = k.split('\u0000')
    return { a, b, weight }
  })

  return {
    categories: skills.map((c) => ({ name: c.category, color: c.color, skills: c.skills })),
    nodes: [...nodes.values()],
    edges,
  }
}
