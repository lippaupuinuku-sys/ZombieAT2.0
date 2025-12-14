import React, { useEffect, useRef, useState } from 'react';

interface JoystickProps {
  onMove: (x: number, y: number) => void;
  onStop: () => void;
  size?: number;
}

export const Joystick: React.FC<JoystickProps> = ({ onMove, onStop, size = 100 }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const touchId = useRef<number | null>(null);

  const handleStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchId.current !== null) return;
    const touch = e.changedTouches[0] as React.Touch;
    touchId.current = touch.identifier;
    setActive(true);
    updatePosition(touch.clientX, touch.clientY);
  };

  const handleMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchId.current === null) return;
    // Find the touch that started this joystick
    const touch = (Array.from(e.changedTouches) as React.Touch[]).find(t => t.identifier === touchId.current);
    if (touch) {
      updatePosition(touch.clientX, touch.clientY);
    }
  };

  const handleEnd = (e: React.TouchEvent<HTMLDivElement>) => {
     const touch = (Array.from(e.changedTouches) as React.Touch[]).find(t => t.identifier === touchId.current);
     if (touch) {
         touchId.current = null;
         setActive(false);
         setPosition({ x: 0, y: 0 });
         onStop();
     }
  };

  const updatePosition = (clientX: number, clientY: number) => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const maxDist = size / 2;

    let finalX = dx;
    let finalY = dy;

    if (distance > maxDist) {
      const angle = Math.atan2(dy, dx);
      finalX = Math.cos(angle) * maxDist;
      finalY = Math.sin(angle) * maxDist;
    }

    setPosition({ x: finalX, y: finalY });
    
    // Normalize output -1 to 1
    onMove(finalX / maxDist, finalY / maxDist);
  };

  return (
    <div
      ref={wrapperRef}
      className="absolute bottom-8 left-8 rounded-full bg-gray-800/50 border-2 border-gray-600 backdrop-blur-sm touch-none"
      style={{ width: size, height: size }}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
    >
      <div
        className={`absolute rounded-full bg-white shadow-lg transition-transform duration-75 ${active ? 'bg-blue-400' : 'bg-gray-400'}`}
        style={{
          width: size / 2,
          height: size / 2,
          top: '50%',
          left: '50%',
          marginTop: -size / 4,
          marginLeft: -size / 4,
          transform: `translate(${position.x}px, ${position.y}px)`,
        }}
      />
    </div>
  );
};