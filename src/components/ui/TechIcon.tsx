import {
  siAntdesign,
  siCelery,
  siDjango,
  siFirebase,
  siFlask,
  siFlutter,
  siHtml5,
  siJsonwebtokens,
  siLaravel,
  siMui,
  siMysql,
  siNextdotjs,
  siNginx,
  siPhp,
  siPwa,
  siPytorch,
  siReact,
  siReactquery,
  siRedis,
  siStyledcomponents,
  siTailwindcss,
  siTypescript,
  siUltralytics,
  siVite,
  type SimpleIcon,
} from 'simple-icons';

/**
 * Stack label → brand glyph. Keys are the exact uppercase strings in
 * content/projects.ts. Labels with no honest brand mark (DRF, ZUSTAND,
 * PLAYWRIGHT, BERT, ECPAY and the generic AI / AR / B2B) are left out on
 * purpose: they render as text only rather than borrowing a lookalike logo.
 */
const ICONS: Record<string, SimpleIcon> = {
  REACT: siReact,
  REACTNATIVE: siReact,
  DJANGO: siDjango,
  MYSQL: siMysql,
  VITE: siVite,
  TAILWIND: siTailwindcss,
  REDIS: siRedis,
  TYPESCRIPT: siTypescript,
  CELERY: siCelery,
  LUMEN: siLaravel,
  JWT: siJsonwebtokens,
  YOLO: siUltralytics,
  'STYLED-COMPONENTS': siStyledcomponents,
  'REACT-QUERY': siReactquery,
  PYTORCH: siPytorch,
  PWA: siPwa,
  PHP: siPhp,
  NGINX: siNginx,
  NEXTJS: siNextdotjs,
  MUI: siMui,
  FLUTTER: siFlutter,
  FLASK: siFlask,
  FIREBASE: siFirebase,
  CANVAS: siHtml5,
  ANTD: siAntdesign,
};

/** Monochrome (currentColor) so it follows the blueprint palette and hover states. */
export function TechIcon({ name, size = 16 }: { name: string; size?: number }) {
  const icon = ICONS[name.toUpperCase()];
  if (!icon) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={icon.path} />
    </svg>
  );
}

type Titled = { title: { zh: string; en: string }; stack: string[] };

/** tech label → titles of every project that used it. Pure, so server and client can both build it from the data they already hold. */
export function techUsage(items: Titled[], l: 'zh' | 'en'): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const item of items) {
    for (const tech of item.stack) (out[tech] ??= []).push(item.title[l]);
  }
  return out;
}

/**
 * A row of stack chips: glyph + name. Hovering a chip lists the projects that
 * used it. Chips with a glyph are marked so CSS can drop the name on phones.
 * Hover only: touch screens fall back to the native title.
 */
export function TechList({
  stack,
  usage,
  l = 'zh',
  className = '',
}: {
  stack: string[];
  usage?: Record<string, string[]>;
  l?: 'zh' | 'en';
  className?: string;
}) {
  return (
    <ul className={`tech-list ${className}`}>
      {stack.map((s) => {
        const projects = usage?.[s] ?? [];
        return (
          <li key={s} className="tech-chip" data-icon={ICONS[s.toUpperCase()] ? '' : undefined}>
            <TechIcon name={s} />
            <span className="tech-name">{s}</span>
            {projects.length > 0 && (
              <span className="tech-tip" role="tooltip">
                <b>{l === 'zh' ? `${s} · 用在 ${projects.length} 個專案` : `${s} · used in ${projects.length}`}</b>
                {projects.slice(0, 6).map((t) => (
                  <i key={t}>{t}</i>
                ))}
                {projects.length > 6 && <i>…</i>}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
