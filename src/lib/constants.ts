export const LAUNCH_DATE = new Date("2026-08-01T00:00:00");

export const PHASE_STATUS_LABEL: Record<string, string> = {
  pendiente: "Pendiente",
  en_progreso: "En progreso",
  finalizado: "Finalizado",
  bloqueado: "Bloqueado",
};

export const STATUS_COLORS: Record<string, string> = {
  pendiente: "bg-muted text-muted-foreground border-border",
  en_progreso: "bg-[color:var(--color-accent)]/15 text-[color:var(--color-accent)] border-[color:var(--color-accent)]/30",
  finalizado: "bg-[color:var(--color-success)]/15 text-[color:var(--color-success)] border-[color:var(--color-success)]/30",
  bloqueado: "bg-[color:var(--color-destructive)]/15 text-[color:var(--color-destructive)] border-[color:var(--color-destructive)]/30",
};

export const PRIORITY_LABEL: Record<string, string> = {
  baja: "Baja", media: "Media", alta: "Alta", critica: "Crítica",
};

export const PRIORITY_COLORS: Record<string, string> = {
  baja: "bg-muted text-muted-foreground",
  media: "bg-[color:var(--color-chart-3)]/15 text-[color:var(--color-chart-3)]",
  alta: "bg-[color:var(--color-warning)]/20 text-[color:var(--color-warning-foreground)]",
  critica: "bg-[color:var(--color-destructive)]/15 text-[color:var(--color-destructive)]",
};

export function daysUntilLaunch() {
  const ms = LAUNCH_DATE.getTime() - Date.now();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}
