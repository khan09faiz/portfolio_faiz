/**
 * ProjectCard Component
 * Individual project card with hover effects
 */

'use client'

import { motion } from 'framer-motion'
import { Github, ExternalLink, Star } from 'lucide-react'
import { Project } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import TechIcon from '@/components/ui/TechIcon'
import { useTilt } from '@/lib/hooks/useTilt'

interface ProjectCardProps {
  project: Project
  onClick: () => void
  index?: number
}

export function ProjectCard({ project, onClick, index = 0 }: ProjectCardProps) {
  // 3D tilt on an INNER wrapper — the modal is rendered elsewhere, but keeping
  // transforms off the motion root avoids fighting Framer's own transform.
  const tilt = useTilt<HTMLDivElement>({ max: 7, lift: 10 })

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -30, scale: 0.95 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ 
        duration: 0.5,
        ease: [0.4, 0, 0.2, 1],
        delay: index * 0.1 
      }}
      onClick={onClick}
      className="cursor-pointer h-full [perspective:1000px]"
    >
      <div ref={tilt} className="h-full rounded-xl">
      <Card hover variant="elevated" className="h-full flex flex-col group relative overflow-hidden">
        {/* Glare that follows the pointer (driven by useTilt's CSS vars) */}
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at var(--tilt-x,50%) var(--tilt-y,50%), rgb(var(--vermillion) / 0.08), transparent 60%)',
          }}
        />
        
        <div className="relative z-10">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            {/* Category Badge */}
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-medium mb-2 ${
                project.category === 'AI/ML'
                  ? 'bg-crimson/12 text-crimson'
                  : project.category === 'Frontend'
                  ? 'bg-sumi/10 text-sumi'
                  : project.category === 'Backend'
                  ? 'bg-gold/18 text-gold'
                  : 'bg-[rgb(39,74,120)]/12 text-[rgb(39,74,120)]'
              }`}
            >
              {project.category}
            </span>
            
            {/* Featured Star */}
            {project.featured && (
              <Star className="inline-block ml-2 h-4 w-4 text-yellow-500 fill-yellow-500" />
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="text-lg sm:text-xl font-bold mb-3 text-foreground group-hover:text-primary transition-colors line-clamp-2">
          {project.title}
        </h3>

        {/* Description */}
        <p className="text-sm text-muted-foreground mb-5 line-clamp-3 flex-1 leading-relaxed">
          {project.description}
        </p>

        {/* Tech Stack */}
        <div className="flex flex-wrap gap-2 mb-5">
          {project.technologies.slice(0, 5).map((tech, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/20 hover:border-primary/40 hover:bg-primary/15 transition-all duration-200"
              title={tech}
            >
              <TechIcon name={tech} className="h-3.5 w-3.5" />
              <span className="text-xs font-medium text-foreground/90">{tech}</span>
            </div>
          ))}
          {project.technologies.length > 5 && (
            <div className="flex items-center px-2.5 py-1.5 rounded-lg bg-muted/30 text-xs font-medium text-muted-foreground">
              +{project.technologies.length - 5}
            </div>
          )}
        </div>

        {/* Footer - Links */}
        <div className="flex gap-4 pt-4 border-t border-primary/10 group-hover:border-primary/20 transition-colors">
          {project.links?.github && (
            <a
              href={project.links.github}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary transition-all hover:translate-x-0.5"
            >
              <Github className="h-4 w-4" />
              <span>Code</span>
            </a>
          )}
          {project.links?.live && (
            <a
              href={project.links.live}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary transition-all hover:translate-x-0.5"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Live</span>
            </a>
          )}
          <button
            onClick={onClick}
            className="ml-auto text-sm font-semibold text-primary hover:underline flex items-center gap-1 group/btn"
          >
            View Details
            <span className="inline-block transition-transform group-hover/btn:translate-x-1">→</span>
          </button>
        </div>
        </div>
      </Card>
      </div>
    </motion.div>
  )
}
