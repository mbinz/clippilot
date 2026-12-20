export const kindLabel = (m: { shot: string | null; role: string | null }): string => [m.shot, m.role].filter(Boolean).join(' ');
