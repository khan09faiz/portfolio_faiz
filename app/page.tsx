/**
 * Home page — a SERVER component, laid out as a walkthrough.
 *
 * The visitor walks six chapters — 序 Prologue, 作 Works, 技 Skills, 道 Path,
 * 碼 Code, 縁 Connect — opened by the IntroGate and tracked by the
 * ChapterRail. Content is fetched here on the server and passed down as props;
 * sections stay presentational with respect to content.
 *
 * Ornaments were trimmed from one-per-section to two: with the 3D constellation
 * and the chapter kanji, every extra motif was competing for attention.
 */

import { Hero } from '@/components/features/hero/Hero'
import { ProjectsSection } from '@/components/features/projects'
import { SkillsSection } from '@/components/features/skills'
import { TimelineSection } from '@/components/features/timeline'
import { GitHubSection } from '@/components/features/github'
import { ContactSection } from '@/components/features/contact'
import { ScrollIndicator } from '@/components/ui/ScrollIndicator'
import { InkReveal } from '@/components/ui/InkReveal'
import { SectionOrnament } from '@/components/ui/sumie/SectionOrnament'
import { IntroGate } from '@/components/walkthrough/IntroGate'
import { ChapterRail } from '@/components/walkthrough/ChapterRail'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SITE_CONFIG } from '@/lib/constants'
import { getHomeContent } from '@/lib/content'
import type { ReactNode } from 'react'

function Section({ children, ornament }: { children: ReactNode; ornament?: ReactNode }) {
  return (
    <InkReveal>
      <div className="relative overflow-hidden">
        {ornament}
        <div className="relative z-10">{children}</div>
      </div>
    </InkReveal>
  )
}

export default async function Home() {
  const { projects, skills, timeline } = await getHomeContent()

  return (
    <>
      <IntroGate name={SITE_CONFIG.name} />
      <ScrollIndicator />
      <ChapterRail />

      <main className="relative min-h-screen overflow-hidden pt-16">
        <Hero />

        <Section>
          <ProjectsSection projects={projects} />
        </Section>

        <Section>
          <SkillsSection skills={skills} projects={projects} timeline={timeline} />
        </Section>

        <Section
          ornament={
            <SectionOrnament motif="sakura" position="top-right" size="w-64 lg:w-80" opacity={10} sway />
          }
        >
          <TimelineSection timeline={timeline} />
        </Section>

        <Section>
          <GitHubSection />
        </Section>

        <Section
          ornament={<SectionOrnament motif="crane" position="top-right" size="w-48 lg:w-64" opacity={9} sway />}
        >
          <ContactSection />
        </Section>
      </main>

      <SiteFooter />
    </>
  )
}
