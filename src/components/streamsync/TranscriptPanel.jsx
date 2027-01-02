import React, { useState, useEffect, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Loader2,
  FileText,
  Clock,
  Volume2,
  Plus,
  X,
  Lock,
  Unlock,
  Pencil,
  Check,
  Trash2
} from "lucide-react";

export default function TranscriptPanel({
  API_URL,
  script,
  captionType,
  captionLabel,
  loading,
  error,
  isPlaying,
  activeVideoUrl,
  currentTime,
  savedWords,
  isPlayingAudio,
  isSaving,
  onSeek,
  onPause,
  onSpeak,
  onSaveWord,
  onOpenQuickPaste,
  onOpenPicker
}) {
  const [autoScroll, setAutoScroll] = useState(true);
  const [customLines, setCustomLines] = useState([]);
  const [isSavingLine, setIsSavingLine] = useState(false);

  // Add / Edit Custom Timestamp Line Modal State
  const [lineModal, setLineModal] = useState({
    open: false,
    editId: null,
    timeStr: "00:00",
    text: ""
  });

  const [popup, setPopup] = useState({
    visible: false,
    phrase: "",
    context: "",
    x: 0,
    y: 0,
    isAddingMode: false,
    isEditing: false,
    timestamp: 0
  });

  const transcriptContainerRef = useRef(null);
  const activeLineRef = useRef(null);
  const popupRef = useRef(null);
  const editInputRef = useRef(null);
  const lineTextareaRef = useRef(null);

  const getUserEmail = () =>
    localStorage.getItem("eng_userEmail") || "guest_user@gmail.com";

  const getYouTubeID = (url) => {
    if (!url) return "";
    if (url.length === 11 && !url.includes("http")) return url;
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : url;
  };

  const formatTime = (seconds) => {
    const safeSec = Math.max(0, Math.round(Number(seconds) || 0));
    const date = new Date(safeSec * 1000);
    const hh = date.getUTCHours();
    const mm = date.getUTCMinutes().toString().padStart(2, "0");
    const ss = date.getUTCSeconds().toString().padStart(2, "0");
    if (hh > 0) return `${hh}:${mm}:${ss}`;
    return `${mm}:${ss}`;
  };

  const parseTimeInput = (str) => {
    const clean = String(str || "").trim();
    if (!clean) return null;
    if (/^\d+(\.\d+)?$/.test(clean)) return Math.max(0, parseFloat(clean));
    const parts = clean.split(":").map((p) => p.trim());
    if (parts.some((p) => p === "" || isNaN(Number(p)))) return null;
    if (parts.length === 2) {
      return Math.max(0, Number(parts[0]) * 60 + Number(parts[1]));
    }
    if (parts.length === 3) {
      return Math.max(
        0,
        Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
      );
    }
    return null;
  };

  const YouTubeLogoIcon = ({ size = 24 }) => (
    <svg width={size} height={size * 0.7} viewBox="0 0 28 20" fill="none">
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11.5 6L18 10L11.5 14V6Z" fill="white" />
    </svg>
  );

  const videoId = getYouTubeID(activeVideoUrl);
  const storageKey = videoId ? `streamsync_custom_lines_${videoId}` : "";

  const writeLocalCache = (lines) => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines));
    } catch {}
  };

  // Video load hone par pehle local cache dikhao, phir MongoDB se latest sync karo
  useEffect(() => {
    setPopup((prev) => ({
      ...prev,
      visible: false,
      isAddingMode: false,
      isEditing: false
    }));
    setLineModal({ open: false, editId: null, timeStr: "00:00", text: "" });

    if (!videoId) {
      setCustomLines([]);
      return;
    }

    let cancelled = false;

    // 1. Instant local cache
    try {
      const cached = JSON.parse(localStorage.getItem(storageKey) || "[]");
      setCustomLines(Array.isArray(cached) ? cached : []);
    } catch {
      setCustomLines([]);
    }

    // 2. Backend MongoDB fetch
    const fetchDbLines = async () => {
      if (!API_URL) return;
      try {
        const email = encodeURIComponent(getUserEmail());
        const res = await fetch(
          `${API_URL}/api/ytbucket/custom-lines?videoId=${encodeURIComponent(
            videoId
          )}&email=${email}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.lines)) {
          const normalized = data.lines.map((l) => ({
            id: l._id,
            start: Number(l.start),
            text: l.text
          }));
          setCustomLines(normalized);
          writeLocalCache(normalized);
        }
      } catch {
        // Offline hone par local cache active rahega
      }
    };

    fetchDbLines();
    return () => {
      cancelled = true;
    };
  }, [videoId, storageKey, API_URL]);

  // YouTube transcript + Custom lines ko timestamp ke hisaab se merge & sort karo
  const mergedScript = useMemo(() => {
    const base = (Array.isArray(script) ? script : []).map((item, idx) => ({
      ...item,
      _key: `yt-${idx}-${item.start}`,
      isCustom: false
    }));
    const custom = (Array.isArray(customLines) ? customLines : []).map(
      (item) => ({
        ...item,
        _key: item.id || item._id,
        isCustom: true
      })
    );
    return [...base, ...custom].sort(
      (a, b) => Number(a.start || 0) - Number(b.start || 0)
    );
  }, [script, customLines]);

  useEffect(() => {
    if (lineModal.open && lineTextareaRef.current) {
      setTimeout(() => lineTextareaRef.current?.focus(), 80);
    }
  }, [lineModal.open]);

  useEffect(() => {
    if (popup.isEditing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [popup.isEditing]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (event.target.closest(".script-word")) return;
      if (popupRef.current && !popupRef.current.contains(event.target)) {
        setPopup((prev) => ({
          ...prev,
          visible: false,
          isAddingMode: false,
          isEditing: false
        }));
        window.getSelection()?.removeAllRanges();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  let activeIndex = -1;
  for (let i = 0; i < mergedScript.length; i++) {
    const isLast = i === mergedScript.length - 1;
    const nextStart = isLast ? Infinity : mergedScript[i + 1].start;
    if (currentTime >= mergedScript[i].start && currentTime < nextStart) {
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

  const openAddLineModal = (suggestedSeconds = null) => {
    if (typeof onPause === "function") onPause();
    const targetSec =
      suggestedSeconds !== null ? suggestedSeconds : Math.floor(currentTime || 0);
    setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
    setLineModal({
      open: true,
      editId: null,
      timeStr: formatTime(targetSec),
      text: ""
    });
  };

  const openInsertAfterLine = (index) => {
    const currItem = mergedScript[index];
    const nextItem = mergedScript[index + 1];
    let suggested = Math.round((currItem?.start || 0) + 2);

    if (nextItem) {
      if (currentTime > currItem.start && currentTime < nextItem.start) {
        suggested = Math.floor(currentTime);
      } else {
        suggested = Math.round((currItem.start + nextItem.start) / 2);
      }
    } else if (currentTime > (currItem?.start || 0)) {
      suggested = Math.floor(currentTime);
    }
    openAddLineModal(suggested);
  };

  const openEditCustomLine = (item) => {
    if (typeof onPause === "function") onPause();
    setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
    setLineModal({
      open: true,
      editId: item.id || item._id,
      timeStr: formatTime(item.start),
      text: item.text || ""
    });
  };

  const adjustModalTime = (deltaSeconds) => {
    const parsed = parseTimeInput(lineModal.timeStr);
    const base = parsed !== null ? parsed : Math.floor(currentTime || 0);
    setLineModal((prev) => ({
      ...prev,
      timeStr: formatTime(Math.max(0, base + deltaSeconds))
    }));
  };

  // 🔥 SAVE / UPDATE TO MONGODB + LOCAL CACHE
  const handleSaveCustomLine = async (e) => {
    if (e) e.preventDefault();
    const parsedSec = parseTimeInput(lineModal.timeStr);
    if (parsedSec === null) {
      toast.error("Valid time daalein (e.g. 38:45)");
      return;
    }
    const cleanText = lineModal.text.trim();
    if (!cleanText) {
      toast.error("Dialogue text khali nahi ho sakta!");
      return;
    }

    const userEmail = getUserEmail();
    setIsSavingLine(true);

    try {
      if (lineModal.editId) {
        const isLocalOnlyId = String(lineModal.editId).startsWith("custom-");

        if (API_URL && !isLocalOnlyId) {
          const res = await fetch(
            `${API_URL}/api/ytbucket/custom-lines/${lineModal.editId}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                start: parsedSec,
                text: cleanText,
                userEmail
              })
            }
          );
          if (!res.ok) throw new Error("Update failed");
        }

        const updated = customLines.map((item) =>
          (item.id || item._id) === lineModal.editId
            ? { ...item, start: parsedSec, text: cleanText }
            : item
        );
        setCustomLines(updated);
        writeLocalCache(updated);
        toast.success("Saved to cloud! ✏️");
      } else {
        let savedLine = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          start: parsedSec,
          text: cleanText
        };

        if (API_URL && videoId) {
          const res = await fetch(`${API_URL}/api/ytbucket/custom-lines`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              videoId,
              videoUrl: activeVideoUrl,
              start: parsedSec,
              text: cleanText,
              userEmail
            })
          });
          const data = await res.json();
          if (res.ok && data.success && data.line?._id) {
            savedLine = {
              id: data.line._id,
              start: Number(data.line.start),
              text: data.line.text
            };
          } else {
            throw new Error(data.error || "Save failed");
          }
        }

        const nextLines = [...customLines, savedLine];
        setCustomLines(nextLines);
        writeLocalCache(nextLines);
        toast.success(`Saved at ${formatTime(parsedSec)} in DB! ✅`);
      }

      setLineModal({ open: false, editId: null, timeStr: "00:00", text: "" });
    } catch (err) {
      toast.error("Backend save failed — check server connection");
    } finally {
      setIsSavingLine(false);
    }
  };

  // 🔥 DELETE FROM MONGODB + LOCAL CACHE
  const handleDeleteCustomLine = async (id) => {
    const prevLines = customLines;
    const nextLines = customLines.filter((item) => (item.id || item._id) !== id);
    setCustomLines(nextLines);
    writeLocalCache(nextLines);

    const isLocalOnlyId = String(id).startsWith("custom-");
    if (API_URL && !isLocalOnlyId) {
      try {
        const res = await fetch(
          `${API_URL}/api/ytbucket/custom-lines/${id}?email=${encodeURIComponent(
            getUserEmail()
          )}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error("Delete failed");
      } catch {
        setCustomLines(prevLines);
        writeLocalCache(prevLines);
        toast.error("Delete failed — server error");
        return;
      }
    }
    toast.success("Custom line deleted 🗑️");
  };

  const handleWordClick = (e, word, fullContext, timestamp) => {
    e.stopPropagation();
    const cleanWord = word
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "")
      .trim()
      .toLowerCase();
    if (!cleanWord) return;

    const popupWidth = 284;
    const popupHeight = 185;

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
          isEditing: false,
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
          isEditing: false,
          timestamp
        };
      }
    });
  };

  const enableAddingMode = (e) => {
    e.stopPropagation();
    setPopup((prev) => ({ ...prev, isAddingMode: true, isEditing: false }));
    toast("Tap next word to combine...", {
      icon: "👆",
      style: { background: "#333", color: "#fff", borderRadius: "20px" }
    });
  };

  const toggleEditMode = (e) => {
    e.stopPropagation();
    setPopup((prev) => {
      const nextEditing = !prev.isEditing;
      const safeTop = nextEditing
        ? Math.min(prev.y, Math.max(64, window.innerHeight * 0.22))
        : prev.y;
      return {
        ...prev,
        isEditing: nextEditing,
        y: safeTop
      };
    });
  };

  const handleSaveClick = async () => {
    const cleanPhrase = popup.phrase.trim();
    const cleanContext = popup.context.trim();
    if (!cleanPhrase) {
      toast.error("Word khali nahi ho sakta!");
      return;
    }
    const saved = await onSaveWord(cleanPhrase, cleanContext, popup.timestamp);
    if (saved) {
      setPopup((prev) => ({
        ...prev,
        visible: false,
        isAddingMode: false,
        isEditing: false
      }));
    }
  };

  return (
    <>
      <section className="flex-1 min-h-0 lg:flex-1 flex flex-col bg-white lg:rounded-3xl lg:shadow-lg lg:border lg:border-white overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-3.5 py-2 border-b border-gray-100 bg-white gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <FileText
              size={18}
              className="text-[#FFB800] shrink-0"
              strokeWidth={2.5}
            />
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
            {script.length > 0 && captionType && (
              <span
                className={`hidden sm:flex px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider items-center gap-1 border ${
                  captionType === "manual"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {captionType === "manual" && <Check size={10} strokeWidth={3.5} />}
                {captionLabel || (captionType === "manual" ? "Manual CC" : "Auto CC")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeVideoUrl && (
              <button
                type="button"
                onClick={() => openAddLineModal(null)}
                className="px-2.5 py-1 rounded-full text-[11px] font-black flex items-center gap-1 bg-[#E01A76] hover:bg-[#8B004A] text-white shadow-sm active:scale-95 transition-all"
                title="Add missing dialogue at current video time"
              >
                <Plus size={12} strokeWidth={3.5} />
                <span>Line</span>
              </button>
            )}

            {mergedScript.length > 0 && (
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
                <span className="hidden xs:inline">
                  {autoScroll ? "Auto-Sync" : "Free Scroll"}
                </span>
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
          ) : mergedScript.length > 0 ? (
            <div className="flex flex-col gap-1.5 pb-24">
              {mergedScript.map((item, index) => {
                const isActive = index === activeIndex;

                return (
                  <div
                    key={item._key || index}
                    ref={isActive ? activeLineRef : null}
                    className={`group flex gap-2 items-start px-3 py-2.5 rounded-2xl transition-colors border ${
                      isActive
                        ? "bg-[#E01A76]/10 border-[#E01A76]/35 shadow-sm"
                        : item.isCustom
                        ? "bg-[#FFB800]/10 border-[#FFB800]/40"
                        : "border-transparent hover:bg-[#8B004A]/5"
                    }`}
                  >
                    <div className="flex flex-col items-start gap-1 shrink-0 mt-0.5">
                      <button
                        onClick={() => onSeek(item.start)}
                        className={`${
                          isActive
                            ? "bg-[#E01A76] text-white"
                            : item.isCustom
                            ? "bg-[#FFB800] text-[#8B004A]"
                            : "bg-[#8B004A]/90 hover:bg-[#E01A76] text-white"
                        } px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-colors active:scale-90`}
                      >
                        <Clock size={10} strokeWidth={3} />
                        {formatTime(item.start)}
                      </button>

                      {item.isCustom && (
                        <span className="text-[9px] font-black uppercase tracking-wider text-[#8B004A]/70 pl-1">
                          Saved
                        </span>
                      )}
                    </div>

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
                          popup.phrase
                            .toLowerCase()
                            .split(" ")
                            .includes(cleanWord);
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

                    <div className="flex items-center gap-1 shrink-0 mt-0.5">
                      {item.isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditCustomLine(item);
                            }}
                            className="p-1.5 rounded-lg text-[#8B004A]/70 hover:text-[#8B004A] hover:bg-white/80 active:scale-90"
                            title="Edit custom line"
                          >
                            <Pencil size={13} strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustomLine(item.id || item._id);
                            }}
                            className="p-1.5 rounded-lg text-rose-500/70 hover:text-rose-600 hover:bg-white/80 active:scale-90"
                            title="Delete custom line"
                          >
                            <Trash2 size={13} strokeWidth={2.5} />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInsertAfterLine(index);
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-[#E01A76] hover:bg-[#E01A76]/10 active:scale-90 transition-colors"
                        title="Insert missed dialogue below this timestamp"
                      >
                        <Plus size={14} strokeWidth={2.75} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : error ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-rose-500 font-bold text-center bg-rose-50/50 p-5 rounded-2xl border-2 border-rose-100 border-dashed text-sm gap-3">
              <p>{error}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => openAddLineModal(null)}
                  className="bg-[#E01A76] text-white px-4 py-2 rounded-full text-xs font-black flex items-center gap-1"
                >
                  <Plus size={13} strokeWidth={3} /> Add Custom Line
                </button>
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

      {/* ADD / EDIT MISSING TIMESTAMP DIALOGUE MODAL */}
      {lineModal.open && (
        <div
          className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 pt-16 sm:pt-4"
          onClick={() =>
            !isSavingLine &&
            setLineModal({ open: false, editId: null, timeStr: "00:00", text: "" })
          }
        >
          <form
            onSubmit={handleSaveCustomLine}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
          >
            <div className="bg-gradient-to-r from-[#8B004A] to-[#E01A76] px-4 py-3 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Clock size={17} strokeWidth={2.75} />
                <h3 className="font-black text-sm">
                  {lineModal.editId
                    ? "Edit Saved Dialogue"
                    : "Insert Missed Dialogue"}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSavingLine}
                onClick={() =>
                  setLineModal({
                    open: false,
                    editId: null,
                    timeStr: "00:00",
                    text: ""
                  })
                }
                className="p-1 text-white/80 hover:text-white active:scale-90"
              >
                <X size={18} strokeWidth={3} />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3.5 bg-[#F2EFE7]/60">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase tracking-wider text-[#8B004A]">
                    Timestamp (MM:SS)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setLineModal((prev) => ({
                        ...prev,
                        timeStr: formatTime(Math.floor(currentTime || 0))
                      }))
                    }
                    className="text-[11px] font-black text-[#E01A76] hover:underline"
                  >
                    Use Now ({formatTime(Math.floor(currentTime || 0))})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustModalTime(-1)}
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-black text-gray-700 active:scale-95"
                  >
                    -1s
                  </button>
                  <input
                    type="text"
                    value={lineModal.timeStr}
                    onChange={(e) =>
                      setLineModal((prev) => ({
                        ...prev,
                        timeStr: e.target.value
                      }))
                    }
                    placeholder="38:45"
                    className="flex-1 text-center bg-white border-2 border-gray-200 focus:border-[#E01A76] rounded-xl py-2 text-sm font-black text-gray-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => adjustModalTime(1)}
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-black text-gray-700 active:scale-95"
                  >
                    +1s
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-[#8B004A]">
                  Dialogue Line
                </label>
                <textarea
                  ref={lineTextareaRef}
                  rows={3}
                  value={lineModal.text}
                  onChange={(e) =>
                    setLineModal((prev) => ({ ...prev, text: e.target.value }))
                  }
                  placeholder="Type missed dialogue (e.g. Struck a nerve, did I?!)"
                  className="w-full bg-white border-2 border-gray-200 focus:border-[#E01A76] rounded-2xl p-3 text-sm font-semibold text-gray-900 outline-none resize-none leading-snug"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSavingLine}
                  onClick={() =>
                    setLineModal({
                      open: false,
                      editId: null,
                      timeStr: "00:00",
                      text: ""
                    })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-600 text-xs font-black active:scale-95 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingLine}
                  className="flex-[1.6] py-2.5 rounded-xl bg-gradient-to-r from-[#E01A76] to-[#8B004A] text-white text-xs font-black shadow-md flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60"
                >
                  {isSavingLine ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} strokeWidth={3.5} />
                  )}
                  {isSavingLine
                    ? "Saving..."
                    : lineModal.editId
                    ? "Update Line"
                    : "Save Timestamp"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* EDITABLE WORD POPUP */}
      {popup.visible && !popup.isAddingMode && (
        <div
          ref={popupRef}
          style={{ top: popup.y, left: popup.x }}
          className="fixed z-[9995] bg-white/95 backdrop-blur-xl border border-gray-100 w-[284px] rounded-2xl shadow-[0_20px_50px_rgba(139,0,74,0.28)] flex flex-col overflow-hidden transition-[top] duration-200"
        >
          <div className="bg-gradient-to-r from-[#8B004A] to-[#E01A76] px-3 py-2.5 flex items-center gap-1.5 relative">
            {popup.isEditing ? (
              <input
                ref={editInputRef}
                type="text"
                value={popup.phrase}
                onChange={(e) =>
                  setPopup((prev) => ({ ...prev, phrase: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setPopup((prev) => ({ ...prev, isEditing: false }));
                  }
                }}
                placeholder="Correct word..."
                className="flex-1 min-w-0 bg-white text-[#8B004A] font-black text-[15px] px-2.5 py-1 rounded-lg outline-none shadow-inner"
              />
            ) : (
              <button
                type="button"
                onClick={toggleEditMode}
                title="Tap to edit word"
                className="text-left text-white font-black text-[17px] tracking-wide truncate flex-1 hover:underline decoration-white/50 underline-offset-2"
              >
                {popup.phrase}
              </button>
            )}

            <button
              type="button"
              onClick={toggleEditMode}
              className={`p-1.5 rounded-xl transition-transform active:scale-90 shadow-sm flex items-center shrink-0 ${
                popup.isEditing
                  ? "bg-emerald-400 text-emerald-950 hover:bg-emerald-300"
                  : "bg-white/20 text-white hover:bg-white/30"
              }`}
              title={popup.isEditing ? "Done editing" : "Edit wrong word"}
            >
              {popup.isEditing ? (
                <Check size={15} strokeWidth={3.5} />
              ) : (
                <Pencil size={14} strokeWidth={2.75} />
              )}
            </button>

            {!popup.isEditing && (
              <button
                type="button"
                onClick={enableAddingMode}
                className="p-1.5 bg-[#FFB800] text-[#8B004A] hover:bg-[#F0AD00] rounded-xl transition-transform active:scale-90 shadow-sm flex items-center shrink-0"
                title="Combine next word"
              >
                <Plus size={15} strokeWidth={4} />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPopup((prev) => ({
                  ...prev,
                  visible: false,
                  isAddingMode: false,
                  isEditing: false
                }));
                window.getSelection()?.removeAllRanges();
              }}
              className="text-white/80 hover:text-white p-1 active:scale-90 shrink-0"
            >
              <X size={18} strokeWidth={3} />
            </button>
          </div>

          <div className="flex flex-col p-3.5 gap-2.5 bg-[#F2EFE7]/60">
            {popup.isEditing && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#8B004A]/80">
                  Fix Context Line (Optional)
                </span>
                <textarea
                  rows={2}
                  value={popup.context}
                  onChange={(e) =>
                    setPopup((prev) => ({ ...prev, context: e.target.value }))
                  }
                  placeholder="Edit transcript line if auto-caption is wrong..."
                  className="w-full bg-white border border-[#8B004A]/25 focus:border-[#E01A76] rounded-xl p-2 text-xs font-semibold text-gray-800 outline-none resize-none leading-snug"
                />
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSpeak(popup.phrase.trim())}
                disabled={isPlayingAudio || !popup.phrase.trim()}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Phrase
              </button>
              <button
                type="button"
                onClick={() => onSpeak(popup.context.trim())}
                disabled={isPlayingAudio || !popup.context.trim()}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Line
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveClick}
              disabled={isSaving || !popup.phrase.trim()}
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