import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function KpiCard({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <Card className="border border-border/80 bg-white/92 shadow-[0_16px_50px_rgba(15,23,42,0.05)]">
      <CardHeader className="pb-0">
        <CardTitle className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-2xl font-semibold tracking-tight text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  )
}
