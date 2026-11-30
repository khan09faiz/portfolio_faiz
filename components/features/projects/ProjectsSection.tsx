/**
 * ProjectsSection Component
 * Main projects showcase with filtering
 */

'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Code2 } from 'lucide-react'
import { Project } from '@/lib/types'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { FilterButton, FilterButtonGroup } from '@/components/ui/FilterButton'
import { ProjectCard } from './ProjectCard'
import { ProjectModal } from './ProjectModal'

const categories = ['All', 'AI/ML', 'Frontend', 'Backend', 'Full-Stack']

interface ProjectsSectionProps {
  /** Fetched on the server in app/page.tsx — this component no longer reads
      lib/content itself, so the backing store stays server-side. */
  projects: Project[]
}

export function ProjectsSection({ projects }: ProjectsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Filter projects
  const filteredProjects = projects.filter((project) => {
    if (selectedCategory === 'All') return true
    return project.category === selectedCategory
  })

  // Sort: featured first, then by date
  const sortedProjects = [...filteredProjects].sort((a, b) => {
    if (a.featured && !b.featured) return -1
    if (!a.featured && b.featured) return 1
    return new Date(b.date).getTime() - new Date(a.date).getTime()
  })

  // Get category counts
  const categoryCounts = categories.reduce((acc, category) => {
    if (category === 'All') {
      acc[category] = projects.length
    } else {
      acc[category] = projects.filter((p) => p.category === category).length
    }
    return acc
  }, {} as Record<string, number>)

  // Modal navigation
  const handleOpenModal = (project: Project) => {
    setSelectedProject(project)
    setIsModalOpen(true)
  }

  // The command palette opens a project by id via a window event, so it does
  // not need a reference to this component's state.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const id = (e as CustomEvent<string>).detail
      const project = projects.find((p) => p.id === id)
      if (!project) return
      setSelectedCategory('All')
      handleOpenModal(project)
    }
    window.addEventListener('open-project', onOpen)
    return () => window.removeEventListener('open-project', onOpen)
  }, [projects])

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setTimeout(() => setSelectedProject(null), 200)
  }

  const handleNext = () => {
    if (!selectedProject) return
    const currentIndex = sortedProjects.findIndex((p) => p.id === selectedProject.id)
    const nextIndex = (currentIndex + 1) % sortedProjects.length
    setSelectedProject(sortedProjects[nextIndex])
  }

  const handlePrevious = () => {
    if (!selectedProject) return
    const currentIndex = sortedProjects.findIndex((p) => p.id === selectedProject.id)
    const previousIndex = (currentIndex - 1 + sortedProjects.length) % sortedProjects.length
    setSelectedProject(sortedProjects[previousIndex])
  }

  return (
    <section id="projects" className="section-padding">
      <div className="container">
        {/* Header */}
        <SectionHeader
          chapter="02 · Works"
          terminalPath="~/projects"
          title="Selected Works"
          description="LLM systems, reinforcement learning, computer vision and agents. Hover a card to tilt it, open one for the full story."
        />

        {/* Filter Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1], delay: 0.2 }}
        >
          <FilterButtonGroup className="mt-8 mb-12">
          {categories.filter((c) => categoryCounts[c] > 0).map((category) => (
            <FilterButton
              key={category}
              label={category}
              isActive={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              count={categoryCounts[category]}
            />
          ))}
        </FilterButtonGroup>
        </motion.div>

        {/* Projects Grid */}
        {sortedProjects.length > 0 ? (
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
          >
            {sortedProjects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                onClick={() => handleOpenModal(project)}
                index={index}
              />
            ))}
          </motion.div>
        ) : (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6">
              <Code2 className="w-10 h-10 text-primary" />
            </div>
            <p className="text-lg text-muted-foreground mb-2">
              No projects found in this category
            </p>
            <p className="text-sm text-muted-foreground/60">
              Try selecting a different filter
            </p>
          </div>
        )}

        {/* Project Modal */}
        <ProjectModal
          project={selectedProject}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onNext={sortedProjects.length > 1 ? handleNext : undefined}
          onPrevious={sortedProjects.length > 1 ? handlePrevious : undefined}
        />
      </div>
    </section>
  )
}
