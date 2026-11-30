export { SkillsSection } from './SkillsSection'

/*
  SkillsConstellation (the 3D view) is deliberately NOT re-exported here.

  page.tsx imports SkillsSection from this barrel. Re-exporting the old SkillsGlobe put
  it in the same module graph, so three / @react-three/fiber / drei — 233KB —
  were pulled into the initial bundle on every visit, and the dynamic import
  inside SkillsSection did nothing at all.

  Import it by path if it is ever needed directly.
*/
