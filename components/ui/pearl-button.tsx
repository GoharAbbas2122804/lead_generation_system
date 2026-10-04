'use client';

import React from 'react';

export interface PearlButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
  as?: 'button' | 'span';
}

export const PearlButton: React.FC<PearlButtonProps> = ({
  label,
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  icon,
  disabled,
  as = 'button',
  ...props
}) => {
  const content = children || label || 'Smoky Button';
  const buttonClassName = `pearl-button pearl-${size} pearl-${variant} ${className}`;

  const innerContent = (
    <>
      <div className="smoke-layer" aria-hidden="true">
        <div className="smoke-blob-1" />
        <div className="smoke-blob-2" />
        <div className="smoke-blob-3" />
      </div>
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
