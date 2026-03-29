import type { NextConfig } from "next"
import { PHASE_DEVELOPMENT_SERVER } from "next/constants"

export default function createNextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER

  return {
    // Keep dev artifacts isolated from production builds so `next build`
    // cannot corrupt an active `next dev` session on Next 15.
    distDir: isDevServer ? ".next-dev" : ".next",
    devIndicators: false,
  }
}
