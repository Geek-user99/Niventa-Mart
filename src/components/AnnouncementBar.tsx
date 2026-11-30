import React from 'react';
import { useStore } from '../context/StoreContext';

export const AnnouncementBar: React.FC = () => {
  const { settings } = useStore();

  if (!settings.announcementEnabled || !settings.announcementText.trim()) {
    return null;
  }

  const speed = Math.max(8, Math.min(90, settings.announcementSpeedSeconds || 26));

  return (
    <div
      className="relative overflow-hidden bg-[#0B0D0C] text-white h-9 flex items-center border-b border-white/10"
      role="region"
      aria-label="Store Announcement"
    >
      {settings.announcementMarquee ? (
        <div
          className="animate-marquee text-xs font-medium tracking-wide"
          style={{ ['--marquee-duration' as string]: `${speed}s` }}
        >
          <span className="px-10 whitespace-nowrap">{settings.announcementText}</span>
          <span className="px-10 whitespace-nowrap" aria-hidden="true">
            {settings.announcementText}
          </span>
          <span className="px-10 whitespace-nowrap" aria-hidden="true">
            {settings.announcementText}
          </span>
          <span className="px-10 whitespace-nowrap" aria-hidden="true">
            {settings.announcementText}
          </span>
        </div>
      ) : (
        <div className="w-full px-4 text-center text-xs font-medium tracking-wide truncate">
          {settings.announcementText}
        </div>
      )}
    </div>
  );
};
