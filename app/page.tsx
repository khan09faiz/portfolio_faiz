/**
 * Home page — a SERVER component, laid out as a walkthrough.
 *
 * The visitor walks six chapters — Prologue, Works, Skills, The Path,
 * Code, Connect — opened by the IntroGate and tracked by the
 * ChapterRail. Content is fetched here on the server and passed down as props;
 * sections stay presentational with respect to content.
 *
 * Between chapters, full-screen ChapterScenes play as you scroll — each
 * chapter is entered like a new act; a velocity
 * marquee bridges the prologue into the works; Lenis smooths the whole ride and
 * the command palette (Ctrl/⌘K) lets a visitor jump anywhere.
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
import { SmoothScroll } from '@/components/walkthrough/SmoothScroll'
import { CommandPalette } from '@/components/walkthrough/CommandPalette'
import { VelocityMarquee } from '@/components/walkthrough/VelocityMarquee'
import { ChapterScene } from '@/components/walkthrough/ChapterScene'
import { LanternMode } from '@/components/walkthrough/LanternMode'
import { SealPassport } from '@/components/walkthrough/SealPassport'
import { DojoTeaser } from '@/components/features/dojo/DojoTeaser'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SITE_CONFIG } from '@/lib/constants'
import { getHomeContent } from '@/lib/content'
import { getPublicResumeRoles } from '@/lib/resume'
import { ResumePicker } from '@/components/walkthrough/ResumePicker'
import { PlayLauncher } from '@/components/walkthrough/PlayLauncher'
import type { ReactNode } from 'react'

/**
 * Static, regenerated in the background at most every 5 minutes (ISR) —
 * matches DB_CACHE_SECONDS in lib/db/client.ts. Admin edits revalidate "/"
 * immediately, so this only bounds changes made outside the admin.
 */
export const revalidate = 300

function Section({ children, ornament }: { children: ReactNode; ornament?: ReactNode }) {
  return (
    <InkReveal>
      {/* overflow-x-clip, NOT overflow-hidden: hidden creates a scroll
          container and breaks position:sticky (the pinned Path journey). */}
      <div className="relative overflow-x-clip">
        {ornament}
        <div className="relative z-10">{children}</div>
      </div>
    </InkReveal>
  )
}

export default async function Home() {
  const [{ projects, skills, timeline }, resumeRoles] = await Promise.all([getHomeContent(), getPublicResumeRoles()])

  return (
    <>
      <IntroGate name={SITE_CONFIG.name} />
      <SmoothScroll />
      <ScrollIndicator />
      <ChapterRail />
      <CommandPalette projects={projects} />
      <LanternMode />
      <SealPassport />
      <ResumePicker roles={resumeRoles} />
      <PlayLauncher />

      <main className="relative min-h-screen overflow-x-clip pt-16">
        <Hero projects={projects} timeline={timeline} skills={skills} />

        <VelocityMarquee />

        <ChapterScene number="02" kanji="作" title="Works" line="Things I built, and what they changed." tone="--vermillion" />

        <Section>
          <ProjectsSection projects={projects} />
        </Section>

        <ChapterScene number="03" kanji="技" title="Skills" line="The craft — a constellation of tools, linked by where I used them." tone="--gold" />

        <Section>
          <SkillsSection skills={skills} projects={projects} timeline={timeline} />
        </Section>

        <ChapterScene number="04" kanji="道" title="The Path" line="Where I have trained, and what each stop taught me." tone="--sakura" />

        <Section
          ornament={
            <SectionOrnament motif="sakura" position="top-right" size="w-64 lg:w-80" opacity={10} sway />
          }
        >
          <TimelineSection timeline={timeline} />
        </Section>

        <ChapterScene number="05" kanji="書" title="Code" line="The work, as it happens — live from GitHub." tone="--sumi" />

        <Section>
          <GitHubSection />
        </Section>

        <ChapterScene number="06" kanji="闘" title="Dojo" line="A break between chapters. Bring a blade." tone="--vermillion" />

        <Section>
          <DojoTeaser />
        </Section>

        <ChapterScene number="07" kanji="縁" title="Connect" line="Every good thing starts with a hello." tone="--gold" />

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
