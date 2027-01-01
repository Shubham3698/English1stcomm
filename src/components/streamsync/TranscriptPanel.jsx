import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import {
  Loader2,
  FileText,
  Clock,
  Volume2,
  Plus,
  X,
  Lock,
  Unlock
} from "lucide-react";

export default function TranscriptPanel({
  script,
  loading,
  error,
  isPlaying,
  activeVideoUrl,
  currentTime,
  savedWords,
  isPlayingAudio,
  isSaving,
  onSeek,
  onSpeak,
  onSaveWord,
  onOpenQuickPaste,
  onOpenPicker
}) {
  const [autoScroll, setAutoScroll] = useState(true);
  const [popup, setPopup] = useState({
    visible: false,
    phrase: "",
    context: "",
    x: 0,
    y: 0,
    isAddingMode: false,
    timestamp: 0
  });

  const transcriptContainerRef = useRef(null);
  const activeLineRef = useRef(null);
  const popupRef = useRef(null);

  const formatTime = (seconds) => {
    const date = new Date(Math.round(seconds) * 1000);
    const hh = date.getUTCHours();
    const mm = date.getUTCMinutes().toString().padStart(2, "0");
    const ss = date.getUTCSeconds().toString().padStart(2, "0");
    if (hh > 0) return `${hh}:${mm}:${ss}`;
    return `${mm}:${ss}`;
  };

  const YouTubeLogoIcon = ({ size = 24 }) => (
    <svg width={size} height={size * 0.7} viewBox="0 0 28 20" fill="none">
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11.5 6L18 10L11.5 14V6Z" fill="white" />
    </svg>
  );

  // Video change hone par khula hua popup band karo
  useEffect(() => {
    setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
  }, [activeVideoUrl]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (event.target.closest(".script-word")) return;
      if (popupRef.current && !popupRef.current.contains(event.target)) {
        setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
        window.getSelection()?.removeAllRanges();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  let activeIndex = -1;
  for (let i = 0; i < script.length; i++) {
    const isLast = i === script.length - 1;
    const nextStart = isLast ? Infinity : script[i + 1].start;
    if (currentTime >= script[i].start && currentTime < nextStart) {
      activeIndex = i;
      break;
    }
  }

  useEffect(() => {
    if (!autoScroll || !activeLineRef.current || !transcriptContainerRef.current) {
      return;
    }
    const container = transcriptContainerRef.current;
    const activeEl = activeLineRef.current;

    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();

    const targetScrollTop =
      container.scrollTop +
      (elRect.top - containerRect.top) -
      container.clientHeight / 2 +
      elRect.height / 2;

    container.scrollTo({
      top: Math.max(0, targetScrollTop),
      behavior: "smooth"
    });
  }, [activeIndex, autoScroll]);

  const handleWordClick = (e, word, fullContext, timestamp) => {
    e.stopPropagation();
    const cleanWord = word
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "")
      .trim()
      .toLowerCase();
    if (!cleanWord) return;

    const popupWidth = 272;
    const popupHeight = 175;

    let x = e.clientX - popupWidth / 2;
    let y = e.clientY - popupHeight - 16;

    if (x < 12) x = 12;
    if (x + popupWidth > window.innerWidth - 12) {
      x = window.innerWidth - popupWidth - 12;
    }
    if (y < 56) y = e.clientY + 24;
    if (y + popupHeight > window.innerHeight - 16) {
      y = Math.max(56, window.innerHeight - popupHeight - 16);
    }

    setPopup((prev) => {
      if (prev.isAddingMode) {
        return {
          ...prev,
          phrase: `${prev.phrase} ${cleanWord}`,
          isAddingMode: false,
          x,
          y
        };
      } else {
        return {
          visible: true,
          phrase: cleanWord,
          context: fullContext,
          x,
          y,
          isAddingMode: false,
          timestamp
        };
      }
    });
  };

  const enableAddingMode = (e) => {
    e.stopPropagation();
    setPopup((prev) => ({ ...prev, isAddingMode: true }));
    toast("Tap next word to combine...", {
      icon: "👆",
      style: { background: "#333", color: "#fff", borderRadius: "20px" }
    });
  };

  const handleSaveClick = async () => {
    const saved = await onSaveWord(popup.phrase, popup.context, popup.timestamp);
    if (saved) {
      setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
    }
  };

  return (
    <>
      <section className="flex-1 min-h-0 lg:flex-1 flex flex-col bg-white lg:rounded-3xl lg:shadow-lg lg:border lg:border-white overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-gray-100 bg-white">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-[#FFB800]" strokeWidth={2.5} />
            <h2 className="text-gray-900 font-black text-base">Transcript</h2>
            {activeVideoUrl && (
              <span className="bg-[#E01A76]/10 text-[#E01A76] px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isPlaying ? "bg-[#E01A76] animate-pulse" : "bg-gray-400"
                  }`}
                />
                {isPlaying ? "Live" : "Paused"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {script.length > 0 && (
              <button
                onClick={() => setAutoScroll((prev) => !prev)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-black flex items-center gap-1 transition-all border ${
                  autoScroll
                    ? "bg-[#8B004A]/10 text-[#8B004A] border-[#8B004A]/20"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                }`}
                title="Toggle Auto-Scroll"
              >
                {autoScroll ? <Lock size={11} /> : <Unlock size={11} />}
                {autoScroll ? "Auto-Sync" : "Free Scroll"}
              </button>
            )}
          </div>
        </div>

        {popup.isAddingMode && (
          <div className="shrink-0 bg-[#FFB800]/20 border-b border-[#FFB800]/40 px-4 py-2 flex items-center justify-between text-xs font-black text-[#8B004A]">
            <span>👆 Tap next word to combine with "{popup.phrase}"</span>
            <button
              onClick={() =>
                setPopup((prev) => ({
                  ...prev,
                  isAddingMode: false,
                  visible: false
                }))
              }
              className="underline text-[#E01A76]"
            >
              Cancel
            </button>
          </div>
        )}

        <div
          ref={transcriptContainerRef}
          className="flex-1 overflow-y-auto px-3 py-3 custom-scrollbar overscroll-contain touch-pan-y"
        >
          {loading ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#8B004A] gap-3">
              <div className="w-12 h-12 rounded-full bg-[#8B004A]/10 flex items-center justify-center border border-[#8B004A]/20">
                <Loader2 size={24} className="animate-spin text-[#8B004A]" />
              </div>
              <p className="font-black text-xs uppercase tracking-widest">
                Extracting Timestamps...
              </p>
            </div>
          ) : error ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-rose-500 font-bold text-center bg-rose-50/50 p-5 rounded-2xl border-2 border-rose-100 border-dashed text-sm gap-3">
              <p>{error}</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenQuickPaste}
                  className="bg-[#8B004A] text-white px-4 py-2 rounded-full text-xs font-black"
                >
                  Paste Link
                </button>
                <button
                  onClick={onOpenPicker}
                  className="bg-gray-900 text-white px-4 py-2 rounded-full text-xs font-black"
                >
                  Browse YouTube
                </button>
              </div>
            </div>
          ) : script.length > 0 ? (
            <div className="flex flex-col gap-1.5 pb-8">
              {script.map((item, index) => {
                const isActive = index === activeIndex;

                return (
                  <div
                    key={index}
                    ref={isActive ? activeLineRef : null}
                    className={`group flex gap-2.5 items-start px-3 py-2.5 rounded-2xl transition-colors border ${
                      isActive
                        ? "bg-[#E01A76]/10 border-[#E01A76]/35 shadow-sm"
                        : "border-transparent hover:bg-[#8B004A]/5"
                    }`}
                  >
                    <button
                      onClick={() => onSeek(item.start)}
                      className={`${
                        isActive
                          ? "bg-[#E01A76] text-white"
                          : "bg-[#8B004A]/90 hover:bg-[#E01A76] text-white"
                      } px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 shrink-0 mt-0.5 transition-colors active:scale-90`}
                    >
                      <Clock size={10} strokeWidth={3} />
                      {formatTime(item.start)}
                    </button>

                    <p
                      className={`text-[15px] leading-relaxed flex-1 flex flex-wrap gap-x-1 ${
                        isActive
                          ? "text-[#8B004A] font-extrabold"
                          : "text-gray-700 font-semibold"
                      }`}
                    >
                      {(item.text || "").split(" ").map((word, wIdx) => {
                        const cleanWord = word
                          .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "")
                          .trim()
                          .toLowerCase();
                        const isSelected =
                          popup.visible &&
                          popup.context === item.text &&
                          cleanWord &&
                          popup.phrase.split(" ").includes(cleanWord);
                        const isSaved =
                          cleanWord &&
                          savedWords.some(
                            (sw) =>
                              sw?.word &&
                              sw.word
                                .toLowerCase()
                                .split(/\s+/)
                                .includes(cleanWord)
                          );

                        return (
                          <span
                            key={wIdx}
                            onClick={(e) =>
                              handleWordClick(e, word, item.text, item.start)
                            }
                            className={`script-word cursor-pointer px-[2px] rounded transition-all inline-block ${
                              isSelected
                                ? "bg-[#FFB800] text-[#8B004A] font-black shadow-sm"
                                : isSaved
                                ? "text-[#E01A76] underline decoration-[#E01A76]/40 underline-offset-2"
                                : "active:bg-[#FFB800]/50 hover:bg-[#FFB800]/40 hover:text-[#8B004A]"
                            }`}
                          >
                            {word}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 font-bold text-center text-sm px-6 gap-2.5">
              <FileText size={32} className="opacity-30" />
              <p>Select or paste any YouTube video above for live transcript.</p>
              <button
                onClick={onOpenPicker}
                className="mt-1 bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-full text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <YouTubeLogoIcon size={16} />
                Open YouTube Feed
              </button>
            </div>
          )}
        </div>
      </section>

      {/* WORD POPUP */}
      {popup.visible && !popup.isAddingMode && (
        <div
          ref={popupRef}
          style={{ top: popup.y, left: popup.x }}
          className="fixed z-[9995] bg-white/95 backdrop-blur-xl border border-gray-100 w-[272px] rounded-2xl shadow-[0_20px_50px_rgba(139,0,74,0.28)] flex flex-col overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#8B004A] to-[#E01A76] px-3.5 py-3 flex items-center relative">
            <span className="text-white font-black text-[17px] tracking-wide lowercase truncate flex-1">
              {popup.phrase}
            </span>
            <button
              onClick={enableAddingMode}
              className="p-1.5 bg-[#FFB800] text-[#8B004A] hover:bg-[#F0AD00] rounded-xl transition-transform active:scale-90 shadow-sm flex items-center"
              title="Combine next word"
            >
              <Plus size={16} strokeWidth={4} />
            </button>
            <button
              onClick={() => {
                setPopup((prev) => ({
                  ...prev,
                  visible: false,
                  isAddingMode: false
                }));
                window.getSelection()?.removeAllRanges();
              }}
              className="text-white/80 hover:text-white p-1.5 ml-1 active:scale-90"
            >
              <X size={18} strokeWidth={3} />
            </button>
          </div>

          <div className="flex flex-col p-3.5 gap-2.5 bg-[#F2EFE7]/60">
            <div className="flex gap-2">
              <button
                onClick={() => onSpeak(popup.phrase)}
                disabled={isPlayingAudio}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Phrase
              </button>
              <button
                onClick={() => onSpeak(popup.context)}
                disabled={isPlayingAudio}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Line
              </button>
            </div>

            <button
              onClick={handleSaveClick}
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-[#8B004A] hover:bg-[#E01A76] transition-all text-white text-[14px] font-black shadow-md disabled:opacity-50 active:scale-95"
            >
              {isSaving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Plus size={18} strokeWidth={3} />
              )}
              {isSaving ? "Saving..." : "Add to Bucket"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}