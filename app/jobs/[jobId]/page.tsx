import { JobScreenEntry } from "@/features/results/job-screen-entry"

export default async function JobPage({
  params,
}: {
  params: Promise<{ jobId: string }>
}) {
  const { jobId } = await params
  return <JobScreenEntry jobId={jobId} />
}
