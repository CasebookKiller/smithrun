// src/components/KnowledgeCard.tsx
//
// Мостик из приложения в «Знания» (статьи и энциклопедия).
// Стоит внизу главной и вкладки «План», чтобы не занимать шапку.

import AppIcon from './AppIcon';
import { learnPath } from '../lib/router';

export default function KnowledgeCard() {
  return (
    <section className="knowledge-card">
      <div className="knowledge-card-head">
        <AppIcon name="menu_book" size={18} />
        <h2 className="knowledge-card-title">Знания</h2>
        <span className="knowledge-card-note">
          методика, термины, разборы
        </span>
      </div>
      <div className="knowledge-card-links">
        <a href={learnPath(null, 'article')}>
          <AppIcon name="article" size={16} />
          <span>Статьи</span>
        </a>
        <a href={learnPath(null, 'term')}>
          <AppIcon name="book" size={16} />
          <span>Энциклопедия</span>
        </a>
        <a className="is-primary" href={learnPath()}>
          <span>Все материалы</span>
          <AppIcon name="arrow_forward" size={16} />
        </a>
      </div>
    </section>
  );
}
