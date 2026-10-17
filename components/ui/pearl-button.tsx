'use client';

import React from 'react';

export interface PearlButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'primary' | 'secondary' | 'danger';
  pill?: boolean;
  icon?: React.ReactNode;
  as?: 'button' | 'span';
}

export const PearlButton: React.FC<PearlButtonProps> = ({
  label,
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  pill = false,
  icon,
  disabled,
  as = 'button',
  ...props
}) => {
  const content = children || label || 'Action';
  const buttonClassName = `pearl-button pearl-${size} pearl-${variant} ${pill ? 'pearl-pill' : ''} ${className}`;

  const innerContent = (
    <>
      <div className="glass-shine" aria-hidden="true" />
      <span className="btn-content">
        {icon && <span className="btn-icon">{icon}</span>}
        <span>{content}</span>
      </span>
    </>
  );

  if (as === 'span') {
    return (
      <span
        className={buttonClassName}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        suppressHydrationWarning
        {...(props as React.HTMLAttributes<HTMLSpanElement>)}
      >
        {innerContent}
      </span>
    );
  }

  return (
    <button
      className={buttonClassName}
      disabled={disabled}
      suppressHydrationWarning
      {...props}
    >
      {innerContent}
    </button>
  );
};

