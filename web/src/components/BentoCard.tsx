import React, { useRef } from 'react';

interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  span?: 'col-12' | 'col-8' | 'col-7' | 'col-6' | 'col-5' | 'col-4';
  interactive?: boolean;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  span = 'col-12',
  interactive = false,
  className = '',
  children,
  onMouseMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }
    onMouseMove?.(e);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`bento-card ${span} ${interactive ? 'interactive' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
};
