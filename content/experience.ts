import type { Localized } from './projects';

/** Experience — real, verified data. */
export type Experience = {
  org: Localized;
  role: Localized;
  period: string;
  summary: Localized;
};

export const EXPERIENCE: Experience[] = [
  {
    org: {
      zh: '日秀美學股份有限公司',
      en: 'Manience Inc.',
    },
    role: { zh: '全端開發', en: 'Full-Stack Developer' },
    period: '2025.06 — 2026.12',
    summary: {
      zh: 'AI 美甲平台與 Django 微服務的全端開發。',
      en: 'Full-stack development of the AI nail platform and Django microservices.',
    },
  },
  {
    org: {
      zh: '國立高雄科技大學 智慧商務系',
      en: 'NKUST — Dept. of Intelligent Commerce',
    },
    role: { zh: '在學學生', en: 'Undergraduate student' },
    period: '— PRESENT',
    summary: {
      zh: '一邊完成學業,一邊建造實際上線的校內系統。',
      en: 'Finishing my degree while shipping systems that run in production on campus.',
    },
  },
  {
    org: {
      zh: 'DIGI⁺Talent 跨域數位人才加速躍升計畫',
      en: 'DIGI⁺Talent Cross-domain Digital Talent Program',
    },
    role: {
      zh: '學員 · 代表商業發展研究院(商研院)發表',
      en: 'Trainee · presented on behalf of CDRI',
    },
    period: '2023',
    summary: {
      zh: '以環飽 EcoBǎo 剩食訂購平台參與經濟部 DIGI⁺Talent 計畫,代表商研院發表成果。',
      en: 'Presented the EcoBǎo food-surplus platform for the MOEA DIGI⁺Talent program on behalf of CDRI.',
    },
  },
  {
    org: {
      zh: '國立科學工藝博物館 × 教育部 113 年度 AI 健康應用計畫',
      en: 'National Science and Technology Museum × MOE 2024 AI Health Application Program',
    },
    role: { zh: '參與學生 · 全端 + AI 模型開發', en: 'Participating student · full-stack + AI model' },
    period: '2024',
    summary: {
      zh: '以「四時煮食時」食療推薦平台參與計畫,獨立開發後端、前端與 BERT 推薦模型。',
      en: 'Built “Four Times for Cook”, a food-therapy platform: backend, frontend and a BERT-based recommender.',
    },
  },
];
