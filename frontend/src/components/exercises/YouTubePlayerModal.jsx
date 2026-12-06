import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X, ArrowRight, ExternalLink, Youtube } from 'lucide-react';

export function extractYouTubeVideoId(url = '') {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  return match ? match[1] : null;
}

export function YouTubePlayerModal({
  isOpen,
  onClose,
  exercise,
  subRegionLabel = '',
  equipmentLabel = '',
  showDetailLink = true,
}) {
  const videoId = extractYouTubeVideoId(exercise?.youtubeUrl);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !exercise || !videoId || typeof document === 'undefined') {
    return null;
  }

  const embedSrc = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  const subtitleText = [
    subRegionLabel || exercise.targetMusclePart || exercise.category,
    equipmentLabel || exercise.equipment?.[0]?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} YouTube tutorial`}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl rounded-2xl bg-[#102E27] border border-white/15 shadow-2xl overflow-hidden text-[#F1F2E8]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#DC2626] flex items-center justify-center text-white shrink-0 shadow-sm">
              <Youtube className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              {subtitleText && (
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#35E68A] truncate">
                  {subtitleText}
                </p>
              )}
              <h3 className="text-sm sm:text-base font-extrabold font-display truncate text-white">
                {exercise.name} — YouTube Tutorial
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {exercise.youtubeUrl && (
              <a
                href={exercise.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-[#F1F2E8] transition-colors"
                title="Open video on YouTube if embed is unavailable"
              >
                <span>YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video player"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 16:9 Embedded YouTube Player */}
        <div className="relative w-full aspect-video bg-black">
          <iframe
            key={videoId}
            src={embedSrc}
            title={`${exercise.name} YouTube Video`}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>

        {/* Footer Info & Full Guide Shortcut */}
        <div className="px-4 py-2.5 bg-[#0B211C] flex flex-wrap items-center justify-between gap-2 text-xs text-[#D2D9C5]">
          <span>
            {exercise.recommendedSets && exercise.recommendedReps
              ? `Recommended: ${exercise.recommendedSets} sets × ${exercise.recommendedReps}`
              : 'Focus on controlled eccentric lowering and full range of motion.'}
          </span>

          <div className="flex items-center gap-3">
            {exercise.youtubeUrl && (
              <a
                href={exercise.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:hidden inline-flex items-center gap-1 font-semibold text-[#D2D9C5] hover:text-white"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {showDetailLink && (
              <Link
                to={`/exercises/${exercise.slug}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 font-bold text-[#35E68A] hover:underline"
              >
                <span>Open Full Step-by-Step Guide</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
