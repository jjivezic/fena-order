import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside';
  id?: string;
}

/** Bordered surface with an optional small uppercase heading. */
export function Card({ title, children, className = '', as: Tag = 'div', id }: CardProps) {
  return (
    <Tag id={id} className={`card ${className}`}>
      {title ? <h2 className="section-title">{title}</h2> : null}
      {children}
    </Tag>
  );
}
