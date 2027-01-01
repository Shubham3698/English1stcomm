import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import {
  Loader2,
  Search,
  FileText,
  PlaySquare,
  Clock,
  FastForward,
  Volume2,
  Plus,
  X,
  ArrowRight,
  ChevronLeft,
  Layers,
  Link2,
  Play,
  Lock,
  Unlock
} from "lucide-react";
// 🚀 Capacitor for mobile app
import { Capacitor } from "@capacitor/core";

export default function YoutubePlayer() {
  const [inputUrl, setInputUrl] = useState("");
  const [activeVideoUrl, setActiveVideoUrl] = useState("");
  const [script, setScript] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [autoScroll, setAutoScroll] = useState(true);

  const playerRef = useRef(null);
  const timeUpdateInterval = useRef(null);
  const transcriptContainerRef = useRef(null);
  const activeLineRef = useRef(null);
  const popupRef = useRef(null);

  // 🚀 App ke liye live server, Web ke liye localhost
  const API_URL = Capacitor.isNativePlatform()
    ? "https://serdeptry1st.onrender.com"
    : window.location.hostname === "localhost"
    ? "http://localhost:3000"
    : "https://serdeptry1st.onrender.com";

  const [savedWords, setSavedWords] = useState([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [selectedStream, setSelectedStream] = useState(null);

  // YouTube Picker Bottom Sheet states
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [ytSearchQuery, setYtSearchQuery] = useState("");
  const [ytSearchResults, setYtSearchResults] = useState([]);
  const [isSearchingYt, setIsSearchingYt] = useState(false);
  const [ytSearchError, setYtSearchError] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteBoxValue, setPasteBoxValue] = useState("");

  const [popup, setPopup] = useState({
    visible: false,
    phrase: "",
    context: "",
    x: 0,
    y: 0,
    isAddingMode: false,
    timestamp: 0
  });

  useEffect(() => {
    const fetchSavedVocab = async () => {
      const userEmail =
        localStorage.getItem("eng_userEmail") || "guest_user@gmail.com";
      try {
        const res = await fetch(`${API_URL}/api/ytbucket/vocab?email=${userEmail}`);
        if (res.ok) {
          const data = await res.json();
          if (data.vocab) setSavedWords(data.vocab);
        }
      } catch (err) {
        console.log("Could not fetch old words");
      }
    };
    fetchSavedVocab();
  }, [API_URL]);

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

  const getYouTubeID = (url) => {
    if (!url) return "";
    if (url.length === 11 && !url.includes("http")) return url;
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : url;
  };

  useEffect(() => {
    window.YTConfig = { host: "https://www.youtube.com" };
    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
    return () => {
      if (timeUpdateInterval.current) clearInterval(timeUpdateInterval.current);
    };
  }, []);

  useEffect(() => {
    if (!activeVideoUrl) return;

    const initPlayer = () => {
      if (!document.getElementById("live-video-frame")) return;
      const safeVideoId = getYouTubeID(activeVideoUrl);
      if (playerRef.current && playerRef.current.destroy) {
        playerRef.current.destroy();
      }

      playerRef.current = new window.YT.Player("live-video-frame", {
        height: "100%",
        width: "100%",
        videoId: safeVideoId,
        playerVars: { controls: 1, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              if (timeUpdateInterval.current)
                clearInterval(timeUpdateInterval.current);
              timeUpdateInterval.current = setInterval(() => {
                if (playerRef.current && playerRef.current.getCurrentTime) {
                  setCurrentTime(playerRef.current.getCurrentTime());
                }
              }, 300);
            } else {
              setIsPlaying(false);
              if (timeUpdateInterval.current)
                clearInterval(timeUpdateInterval.current);
            }
          }
        }
      });
    };

    if (window.YT && window.YT.Player) {
      setTimeout(initPlayer, 150);
    } else {
      const interval = setInterval(() => {
        if (window.YT && window.YT.Player) {
          clearInterval(interval);
          setTimeout(initPlayer, 150);
        }
      }, 500);
      return () => clearInterval(interval);
    }
  }, [activeVideoUrl]);

  const loadVideoAndScript = async (urlToLoad) => {
    if (!urlToLoad) return false;
    setInputUrl(urlToLoad);
    setActiveVideoUrl(urlToLoad);
    setLoading(true);
    setError("");
    setScript([]);
    setIsPlaying(false);
    setCurrentTime(0);

    try {
      const response = await axios.post(
        `${API_URL}/api/ytbucket/get-transcript`,
        { videoUrl: urlToLoad }
      );
      if (response.data.success) {
        setScript(response.data.script);
        return true;
      }
    } catch (err) {
      setError(
        err.response?.data?.error || "Captions not found for this video."
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleFetchVideo = () => {
    if (!inputUrl.trim()) return;
    loadVideoAndScript(inputUrl.trim());
  };

  // Reusable YouTube Search helper (form + chips dono ke liye)
  const runYtSearch = async (rawQuery) => {
    const query = rawQuery.trim();
    if (!query) return;

    if (query.includes("youtube.com/") || query.includes("youtu.be/")) {
      setIsPickerOpen(false);
      loadVideoAndScript(query);
      return;
    }

    setIsSearchingYt(true);
    setYtSearchError("");
    try {
      const res = await axios.get(`${API_URL}/api/ytbucket/search`, {
        params: { q: query }
      });
      if (res.data?.success && Array.isArray(res.data.videos)) {
        setYtSearchResults(res.data.videos);
        if (res.data.videos.length === 0) {
          setYtSearchError("No videos found. Try another keyword.");
        }
      } else {
        setYtSearchError("Search failed. Try again.");
      }
    } catch (err) {
      setYtSearchError(
        err.response?.data?.error ||
          "Search route not connected yet. You can still use 'Paste link'!"
      );
    } finally {
      setIsSearchingYt(false);
    }
  };

  const handleYtSearch = (e) => {
    if (e) e.preventDefault();
    runYtSearch(ytSearchQuery);
  };

  const handlePasteLinkClick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (text && (text.includes("youtube.com") || text.includes("youtu.be"))) {
          setIsPickerOpen(false);
          setShowPasteBox(false);
          toast.success("YouTube link pasted! 🎬");
          loadVideoAndScript(text);
          return;
        }
      }
    } catch (err) {
      // Clipboard blocked hone par inline box khul jayega
    }
    setShowPasteBox((prev) => !prev);
  };

  const handlePasteBoxSubmit = (e) => {
    if (e) e.preventDefault();
    if (!pasteBoxValue.trim()) return;
    setIsPickerOpen(false);
    setShowPasteBox(false);
    loadVideoAndScript(pasteBoxValue.trim());
    setPasteBoxValue("");
  };

  const handleSelectVideoFromPicker = (video) => {
    const videoUrl =
      video.url || `https://www.youtube.com/watch?v=${video.videoId}`;
    setIsPickerOpen(false);
    setShowPasteBox(false);
    loadVideoAndScript(videoUrl);
  };

  const formatTime = (seconds) => {
    const date = new Date(Math.round(seconds) * 1000);
    const hh = date.getUTCHours();
    const mm = date.getUTCMinutes().toString().padStart(2, "0");
    const ss = date.getUTCSeconds().toString().padStart(2, "0");
    if (hh > 0) return `${hh}:${mm}:${ss}`;
    return `${mm}:${ss}`;
  };

  const handleSeek = (timeInSeconds) => {
    if (playerRef.current && typeof playerRef.current.seekTo === "function") {
      playerRef.current.seekTo(timeInSeconds, true);
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  };

  const speakWord = (text) => {
    if (!text || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setIsPlayingAudio(true);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    utterance.pitch = 1.1;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);
    window.speechSynthesis.speak(utterance);
  };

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
    // Mobile par video ke upar overlap na kare, isliye zaroorat par neeche khole
    if (y < 70) y = e.clientY + 24;
    if (y + popupHeight > window.innerHeight - 12) {
      y = Math.max(70, window.innerHeight - popupHeight - 12);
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

  const handleSaveToBucket = async () => {
    setIsSaving(true);
    const userEmail =
      localStorage.getItem("eng_userEmail") || "guest_user@gmail.com";

    try {
      const response = await fetch(`${API_URL}/api/ytbucket/add-vocab`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: popup.phrase,
          context: popup.context,
          videoUrl: activeVideoUrl,
          timestamp: popup.timestamp,
          userEmail: userEmail
        })
      });

      if (response.ok) {
        toast.success(`'${popup.phrase}' saved to YT Bucket! 🎯`);
        setSavedWords((prev) => [
          {
            word: popup.phrase,
            context: popup.context,
            videoUrl: activeVideoUrl,
            timestamp: popup.timestamp
          },
          ...prev
        ]);
        setPopup((prev) => ({ ...prev, visible: false, isAddingMode: false }));
      } else {
        toast.error(`Failed to save ❌`);
      }
    } catch (err) {
      toast.error(`Network Error ❌`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleJumpToPhrase = async (savedItem) => {
    if (savedItem.timestamp !== undefined) {
      if (savedItem.videoUrl && savedItem.videoUrl !== activeVideoUrl) {
        toast.success("Loading that stream... 🎬");
        const success = await loadVideoAndScript(savedItem.videoUrl);
        if (success) {
          setTimeout(() => handleSeek(savedItem.timestamp), 1500);
          setIsDrawerOpen(false);
        }
      } else {
        handleSeek(savedItem.timestamp);
        setIsDrawerOpen(false);
        toast.success("Jumped to exact moment! 🎬");
      }
    } else {
      toast.error("Timestamp not available for this word.");
    }
  };

  let activeIndex = -1;
  for (let i = 0; i < script.length; i++) {
    const isLast = i === script.length - 1;
    const nextStart = isLast ? Infinity : script[i + 1].start;
    if (currentTime >= script[i].start && currentTime < nextStart) {
      activeIndex = i;
      break;
    }
  }

  // 🔥 FIXED SCROLL: Sirf transcript box scroll hoga, video/page bilkul nahi hilega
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

  const groupedStreams = {};
  savedWords.forEach((item) => {
    const url = item.videoUrl || "Unknown Stream";
    if (!groupedStreams[url]) {
      groupedStreams[url] = [];
    }
    groupedStreams[url].push(item);
  });

  const YouTubeLogoIcon = ({ size = 24 }) => (
    <svg width={size} height={size * 0.7} viewBox="0 0 28 20" fill="none">
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11.5 6L18 10L11.5 14V6Z" fill="white" />
    </svg>
  );

  return (
    /* 🔥 LOCKED FULL-HEIGHT APP SHELL: Video + Transcript hamesha saath dikhenge 🔥 */
    <div className="h-[100dvh] w-full bg-[#F2EFE7] flex flex-col overflow-hidden font-sans relative">
      <Toaster position="top-center" />

      {/* 🔥 COMPACT TOP BAR (Mobile-first, zero wasted height) 🔥 */}
      <header className="shrink-0 bg-white/95 backdrop-blur-md border-b border-gray-200/80 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 z-20">
        {/* Brand */}
        <div className="flex items-center gap-1.5 shrink-0">
          <PlaySquare size={22} className="text-[#E01A76]" strokeWidth={2.5} />
          <h1 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight leading-none">
            Stream
            <span className="text-transparent bg-clip-text bg-gradient-to-br from-[#8B004A] to-[#E01A76]">
              Sync
            </span>
          </h1>
        </div>

        {/* Desktop Inline URL Bar (Mobile par hidden taaki video ko poori jagah mile) */}
        <div className="hidden md:flex flex-1 max-w-xl items-center bg-[#F2EFE7] rounded-full px-3 py-1 border border-gray-200 focus-within:border-[#E01A76]/50">
          <Search size={16} className="text-[#8B004A] mr-2 shrink-0" />
          <input
            type="text"
            placeholder="Paste YouTube Link (e.g. https://youtu.be/...)"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleFetchVideo()}
            className="flex-1 bg-transparent border-none outline-none py-1 text-sm font-bold text-gray-900 placeholder:text-gray-400"
          />
          <button
            onClick={handleFetchVideo}
            disabled={loading || !inputUrl.trim()}
            className="bg-gradient-to-r from-[#E01A76] to-[#8B004A] text-white px-4 py-1.5 rounded-full font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <>
                <FastForward size={13} /> Stream
              </>
            )}
          </button>
        </div>

        {/* Right Actions: Add/Change Video + My Streams */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsPickerOpen(true)}
            className="bg-gray-900 hover:bg-black text-white px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
          >
            <YouTubeLogoIcon size={16} />
            <span>{activeVideoUrl ? "Change" : "Add video"}</span>
          </button>

          <button
            onClick={() => {
              setIsDrawerOpen(true);
              setSelectedStream(null);
            }}
            className="relative bg-gradient-to-r from-[#FFB800] to-[#F0AD00] text-[#8B004A] px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
            title="My Streams"
          >
            <Layers size={15} strokeWidth={2.5} />
            <span className="hidden sm:inline">Streams</span>
            {Object.keys(groupedStreams).length > 0 && (
              <span className="bg-[#E01A76] text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full">
                {Object.keys(groupedStreams).length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 🔥 MAIN SPLIT WORKSPACE: Mobile = Video Top (Sticky) + Transcript Bottom | Desktop = Side-by-Side 🔥 */}
      <main className="flex-1 min-h-0 w-full max-w-[1550px] mx-auto flex flex-col lg:flex-row lg:gap-4 lg:p-4 overflow-hidden">
        {/* VIDEO CONTAINER: Mobile par exact 16:9 edge-to-edge aur hamesha top par fixed */}
        <section className="shrink-0 w-full lg:flex-[1.75] lg:h-full flex flex-col">
          <div className="w-full aspect-video lg:aspect-auto lg:flex-1 bg-[#0B0D10] lg:rounded-3xl overflow-hidden shadow-md relative lg:border lg:border-white/50">
            {activeVideoUrl ? (
              <div
                id="live-video-frame"
                className="absolute inset-0 w-full h-full pointer-events-auto"
              />
            ) : (
              /* SCREENSHOT STYLE EMPTY CARD */
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D10] text-white p-4">
                <div className="absolute top-3.5 left-4 flex items-center gap-1.5">
                  <YouTubeLogoIcon size={24} />
                  <span className="font-bold text-white text-sm sm:text-base tracking-tight">
                    YouTube
                  </span>
                </div>

                <div className="flex flex-col items-center text-center max-w-sm px-4 mt-3">
                  <p className="text-white/95 text-sm sm:text-xl font-medium leading-snug mb-4 sm:mb-6">
                    Choose a YouTube video to watch and practice with live
                    transcript
                  </p>
                  <button
                    onClick={() => setIsPickerOpen(true)}
                    className="bg-[#12252A] hover:bg-[#19333A] text-[#35D0E6] px-7 py-2.5 sm:px-9 sm:py-3 rounded-full font-bold text-sm sm:text-base tracking-wide transition-all active:scale-95 shadow-lg border border-[#35D0E6]/20"
                  >
                    Add video
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* TRANSCRIPT CONTAINER: Bachi hui poori screen leta hai aur sirf yahi scroll hota hai */}
        <section className="flex-1 min-h-0 lg:flex-1 flex flex-col bg-white lg:rounded-3xl lg:shadow-lg lg:border lg:border-white overflow-hidden">
          {/* Compact Transcript Header */}
          <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-white">
            <div className="flex items-center gap-2">
              <FileText
                size={18}
                className="text-[#FFB800]"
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
            </div>

            <div className="flex items-center gap-2">
              {/* Auto-Scroll Lock/Unlock Toggle */}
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

          {/* Combine Word Mode Active Banner */}
          {popup.isAddingMode && (
            <div className="shrink-0 bg-[#FFB800]/20 border-b border-[#FFB800]/40 px-4 py-2 flex items-center justify-between text-xs font-black text-[#8B004A]">
              <span>
                👆 Tap next word to combine with "{popup.phrase}"
              </span>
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

          {/* INDEPENDENTLY SCROLLABLE TRANSCRIPT BODY */}
          <div
            ref={transcriptContainerRef}
            className="flex-1 overflow-y-auto px-3 py-3 custom-scrollbar overscroll-contain"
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
                <button
                  onClick={() => setIsPickerOpen(true)}
                  className="bg-gray-900 text-white px-4 py-2 rounded-full text-xs font-black"
                >
                  Try Another Video
                </button>
              </div>
            ) : script.length > 0 ? (
              <div className="flex flex-col gap-1.5 pb-16">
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
                        onClick={() => handleSeek(item.start)}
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
                        {item.text.split(" ").map((word, wIdx) => {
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
                            savedWords.some((sw) =>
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
              <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 font-bold text-center text-sm px-6 gap-2">
                <FileText size={32} className="opacity-30" />
                <p>Select a video above to see live interactive transcript here.</p>
                <p className="text-xs font-medium text-gray-400/80">
                  Tap any word in the transcript to hear pronunciation or save it
                  to your Bucket.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 🔥 WORD POPUP (INTACT & VIEWPORT SAFE) 🔥 */}
      {popup.visible && !popup.isAddingMode && (
        <div
          ref={popupRef}
          style={{ top: popup.y, left: popup.x }}
          className="fixed z-50 bg-white/95 backdrop-blur-xl border border-gray-100 w-[272px] rounded-2xl shadow-[0_20px_50px_rgba(139,0,74,0.28)] flex flex-col overflow-hidden"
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
                setPopup({ visible: false, isAddingMode: false });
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
                onClick={() => speakWord(popup.phrase)}
                disabled={isPlayingAudio}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Phrase
              </button>
              <button
                onClick={() => speakWord(popup.context)}
                disabled={isPlayingAudio}
                className="flex-1 flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FFB800] text-gray-700 text-[12px] font-black shadow-sm disabled:opacity-50 active:scale-95"
              >
                <Volume2 size={16} strokeWidth={2.5} /> Line
              </button>
            </div>

            <button
              onClick={handleSaveToBucket}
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

      {/* 🔥 SAVED WORDS SIDEBAR / DRAWER (INTACT) 🔥 */}
      <div
        className={`fixed inset-0 bg-[#4A0027]/40 backdrop-blur-sm z-[110] transition-opacity duration-300 ${
          isDrawerOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
        onClick={() => setIsDrawerOpen(false)}
      />

      <div
        className={`fixed top-0 right-0 h-full w-[88%] max-w-[360px] bg-[#F2EFE7] border-l-4 border-[#8B004A] z-[120] transform transition-transform duration-300 ease-in-out flex flex-col shadow-2xl ${
          isDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="bg-white p-5 flex justify-between items-center border-b border-gray-200">
          {selectedStream ? (
            <button
              onClick={() => setSelectedStream(null)}
              className="flex items-center gap-1 text-[#8B004A] font-black hover:text-[#E01A76] transition-colors"
            >
              <ChevronLeft size={20} strokeWidth={3} /> Back to Streams
            </button>
          ) : (
            <h2 className="text-lg font-black text-[#8B004A] flex items-center gap-2">
              <Layers size={20} /> My Streams
            </h2>
          )}
          <button
            onClick={() => setIsDrawerOpen(false)}
            className="p-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-gray-600 transition-colors"
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {savedWords.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 opacity-60">
              <Layers size={44} className="mb-3" />
              <p className="font-bold text-base">No streams yet</p>
              <p className="text-xs mt-1">
                Tap any word in the transcript to save it here.
              </p>
            </div>
          ) : selectedStream === null ? (
            Object.keys(groupedStreams).map((url, idx) => {
              const vidId = getYouTubeID(url);
              const thumbnail = vidId
                ? `https://img.youtube.com/vi/${vidId}/mqdefault.jpg`
                : "https://via.placeholder.com/300x169.png?text=Unknown+Video";
              const wordsCount = groupedStreams[url].length;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedStream(url);
                    if (activeVideoUrl !== url) {
                      toast.success("Loading Stream & Script... 🎬");
                      loadVideoAndScript(url);
                    }
                  }}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 hover:border-[#FFB800] transition-all cursor-pointer group overflow-hidden"
                >
                  <div className="h-28 w-full relative bg-gray-200">
                    <img
                      src={thumbnail}
                      alt="Video Thumbnail"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-3">
                      <span className="text-white text-xs font-black bg-[#E01A76] px-2 py-1 rounded-lg shadow-sm">
                        {wordsCount} {wordsCount === 1 ? "Word" : "Words"} Saved
                      </span>
                    </div>
                  </div>
                  <div className="p-3 bg-white flex justify-between items-center">
                    <p className="text-sm font-bold text-gray-700 truncate pr-2">
                      Stream #{idx + 1}
                    </p>
                    <ArrowRight
                      size={16}
                      className="text-gray-400 group-hover:text-[#8B004A]"
                      strokeWidth={2.5}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            groupedStreams[selectedStream].map((item, idx) => (
              <div
                key={idx}
                onClick={() => handleJumpToPhrase(item)}
                className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-100 hover:border-[#FFB800] hover:shadow-md transition-all group flex flex-col gap-1.5 cursor-pointer active:scale-[0.98]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(item.word);
                      }}
                      className="w-8 h-8 shrink-0 rounded-full bg-[#8B004A]/10 text-[#8B004A] hover:bg-[#E01A76] hover:text-white flex items-center justify-center transition-colors shadow-sm"
                      title="Pronounce Word"
                    >
                      <Volume2 size={15} strokeWidth={2.5} />
                    </button>
                    <h3 className="font-black text-[#8B004A] text-base group-hover:text-[#E01A76] transition-colors">
                      {item.word}
                    </h3>
                  </div>
                  <div className="bg-gray-50 p-1.5 rounded-lg group-hover:bg-[#FFB800]/20">
                    <PlaySquare
                      size={14}
                      className="text-gray-400 group-hover:text-[#8B004A]"
                      strokeWidth={3}
                    />
                  </div>
                </div>
                <p className="text-gray-500 text-xs line-clamp-2 leading-relaxed ml-[42px] italic">
                  "{item.context}"
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 🔥 YOUTUBE PICKER BOTTOM SHEET (INTACT) 🔥 */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[130] transition-opacity duration-300 ${
          isPickerOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
        onClick={() => setIsPickerOpen(false)}
      />

      <div
        className={`fixed bottom-0 left-0 right-0 mx-auto w-full max-w-2xl h-[86dvh] bg-white rounded-t-[1.75rem] z-[140] shadow-2xl flex flex-col overflow-hidden transform transition-transform duration-300 ease-out ${
          isPickerOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* Sheet Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (ytSearchResults.length > 0 || showPasteBox) {
                  setYtSearchResults([]);
                  setYtSearchError("");
                  setShowPasteBox(false);
                } else {
                  setIsPickerOpen(false);
                }
              }}
              className="p-1.5 text-gray-800 hover:bg-gray-100 rounded-full active:scale-90"
              title="Back"
            >
              <ChevronLeft size={23} strokeWidth={2.5} />
            </button>
            <button
              onClick={() => setIsPickerOpen(false)}
              className="p-1.5 text-gray-800 hover:bg-gray-100 rounded-full active:scale-90"
              title="Close"
            >
              <X size={21} strokeWidth={2.5} />
            </button>
          </div>

          <h3 className="text-[16px] font-bold text-gray-900">YouTube</h3>

          <button
            onClick={handlePasteLinkClick}
            className="text-[#35B5CC] hover:text-[#2393A7] font-bold text-[14px] px-2 py-1 rounded-lg active:scale-95"
          >
            Paste link
          </button>
        </div>

        {/* Inline Paste Link Bar */}
        {showPasteBox && (
          <form
            onSubmit={handlePasteBoxSubmit}
            className="px-4 py-2.5 bg-[#F4F9FA] border-b border-[#35B5CC]/20 flex items-center gap-2 shrink-0"
          >
            <Link2 size={18} className="text-[#35B5CC] shrink-0" />
            <input
              type="text"
              autoFocus
              value={pasteBoxValue}
              onChange={(e) => setPasteBoxValue(e.target.value)}
              placeholder="Paste YouTube video link here..."
              className="flex-1 bg-white border border-gray-200 rounded-full px-3.5 py-2 text-sm font-semibold text-gray-800 outline-none focus:border-[#35B5CC]"
            />
            <button
              type="submit"
              className="bg-[#35B5CC] text-white px-4 py-2 rounded-full text-xs font-black active:scale-95"
            >
              Play
            </button>
          </form>
        )}

        {/* YouTube Sub-Header */}
        <div className="flex items-center justify-between px-5 py-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <YouTubeLogoIcon size={28} />
            <span className="font-black text-lg tracking-tighter text-gray-900">
              YouTube
            </span>
          </div>
          <button
            onClick={handleYtSearch}
            className="p-2 text-gray-700 hover:bg-gray-100 rounded-full"
          >
            <Search size={20} />
          </button>
        </div>

        {/* Main Scrollable Picker Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 flex flex-col">
          {ytSearchResults.length === 0 && !isSearchingYt && (
            <div className="flex justify-center mt-4 mb-4">
              <YouTubeLogoIcon size={64} />
            </div>
          )}

          {/* Search Input */}
          <form
            onSubmit={handleYtSearch}
            className="flex items-center gap-2 mb-5 sticky top-0 bg-white py-2 z-10"
          >
            <div className="flex-1 flex items-center bg-[#F1F1F1] rounded-full px-4 py-2.5 focus-within:ring-2 focus-within:ring-gray-300">
              <input
                type="text"
                value={ytSearchQuery}
                onChange={(e) => setYtSearchQuery(e.target.value)}
                placeholder="Search YouTube"
                className="flex-1 bg-transparent outline-none text-[15px] font-medium text-gray-900 placeholder:text-gray-500"
              />
              {ytSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setYtSearchQuery("");
                    setYtSearchResults([]);
                    setYtSearchError("");
                  }}
                  className="text-gray-400 hover:text-gray-700 mr-1"
                >
                  <X size={16} />
                </button>
              )}
              <button
                type="submit"
                disabled={isSearchingYt}
                className="text-gray-700 hover:text-black pl-2"
              >
                {isSearchingYt ? (
                  <Loader2 size={19} className="animate-spin" />
                ) : (
                  <Search size={19} />
                )}
              </button>
            </div>
          </form>

          {isSearchingYt && (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-500 py-10">
              <Loader2 size={30} className="animate-spin text-red-600" />
              <p className="text-sm font-bold">Searching YouTube...</p>
            </div>
          )}

          {!isSearchingYt && ytSearchError && (
            <div className="bg-red-50 border border-red-100 text-red-600 text-sm font-semibold p-4 rounded-2xl text-center mb-4">
              {ytSearchError}
            </div>
          )}

          {!isSearchingYt && ytSearchResults.length === 0 && !ytSearchError && (
            <div className="bg-white rounded-2xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.08)] border border-gray-100 text-center mt-1">
              <h4 className="text-lg font-black text-gray-900 mb-1.5">
                Try searching to get started
              </h4>
              <p className="text-gray-500 text-xs sm:text-sm leading-relaxed mb-4">
                Search any English podcast, movie clip, or TED Talk to watch
                with interactive transcript.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  "TED Talk English",
                  "English Conversation",
                  "Steve Jobs Speech",
                  "Podcast English"
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setYtSearchQuery(chip);
                      runYtSearch(chip);
                    }}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-3.5 py-1.5 rounded-full transition-colors active:scale-95"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isSearchingYt && ytSearchResults.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {ytSearchResults.map((vid, idx) => (
                <div
                  key={vid.videoId || idx}
                  onClick={() => handleSelectVideoFromPicker(vid)}
                  className="flex gap-3 p-2 rounded-2xl hover:bg-gray-50 active:scale-[0.99] cursor-pointer transition-all border border-transparent hover:border-gray-200"
                >
                  <div className="relative w-32 sm:w-36 h-20 rounded-xl overflow-hidden bg-gray-200 shrink-0">
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      className="w-full h-full object-cover"
                    />
                    {vid.duration && (
                      <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                        {vid.duration}
                      </span>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/25 transition-colors">
                      <Play
                        size={20}
                        className="text-white opacity-0 hover:opacity-100 fill-white"
                      />
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <h4 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                      {vid.title}
                    </h4>
                    <p className="text-xs text-gray-500 font-medium mt-1 truncate">
                      {vid.author}
                      {vid.views ? ` • ${vid.views}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}