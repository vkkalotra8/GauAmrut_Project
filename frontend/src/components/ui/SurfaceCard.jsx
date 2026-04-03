import React from 'react';

function SurfaceCard({ children, className = '', hover = false }) {
  return (
    <section className={`card ${hover ? 'card-elevate' : ''} ${className}`}>
      {children}
    </section>
  );
}

export default SurfaceCard;
