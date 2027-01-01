import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Loader2,
  Search,
  PlaySquare,
  FastForward,
  X,
  ChevronLeft,
  Layers,
  Link2,
  Play,
  Pause,
  RotateCcw,
  RotateCw
} from "lucide-react";
import { Capacitor } from "@capacitor/core";

import TranscriptPanel from "../components/streamsync/TranscriptPanel";
import SavedStreamsDrawer from "../components/streamsync/SavedStreamsDrawer";
import YouTubePickerSheet from "../components/streamsync/YouTubePickerSheet";

export default function YoutubePlayer() {
  const navigate = useNavigate();

  const [inputUrl, setInputUrl] = useState("");
  const [activeVideoUrl, setActiveVideoUrl] = useState("");
  const [script, setScript] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const playerRef = useRef(null);
  const timeUpdateInterval = useRef(null);
  const emptyPasteInputRef = useRef(null);
  const quickPasteInputRef = useRef(null);

  const API_URL = Capacitor.isNativePlatform()
    ? "https://serdeptry1st.onrender.com"
    : window.location.hostname === "localhost"
    ? "http://localhost:3000"
    : "https://serdeptry1st.onrender.com";

  const [savedWords, setSavedWords] = useState([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const [showQuickPasteBar, setShowQuickPasteBar] = useState(false);
  const [quickPasteValue, setQuickPasteValue] = useState("");

  const [recentVideos, setRecentVideos] = useState(() => {
    try {
      const stored = JSON.parse(
        localStorage.getItem("streamsync_recent_videos") || "[]"
      );
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  });

  const isValidYouTubeUrl = (text) => {
    if (!text) return false;
    const trimmed = text.trim();
    return (
      trimmed.includes("youtube.com/") ||
      trimmed.includes("youtu.be/") ||
      /^[a-zA-Z0-9_-]{11}$/.test(trimmed)
    );
  };

  const getYouTubeID = (url) => {
    if (!url) return "";
    if (url.length === 11 && !url.includes("http")) return url;
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : url;
  };

  const YouTubeLogoIcon = ({ size = 24 }) => (
    <svg width={size} height={size * 0.7} viewBox="0 0 28 20" fill="none">
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11.5 6L18 10L11.5 14V6Z" fill="white" />
    </svg>
  );

  useEffect(() => {
    const fetchSavedVocab = async () => {
      const userEmail =
        localStorage.getItem("eng_userEmail") || "guest_user@gmail.com";
      try {
        const res = await fetch(
          `${API_URL}/api/ytbucket/vocab?email=${userEmail}`
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.vocab)) {
            setSavedWords(data.vocab.filter(Boolean));
          }
        }
      } catch (err) {
        console.log("Could not fetch old words");
      }
    };
    fetchSavedVocab();
  }, [API_URL]);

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

  const saveRecentVideo = (url, meta = null) => {
    const vidId = meta?.videoId || getYouTubeID(url);
    if (!vidId) return;
    const entry = {
      videoId: vidId,
      url,
      title: meta?.title || `YouTube Video (${vidId})`,
      author: meta?.author || "YouTube",
      thumbnail:
        meta?.thumbnail || `https://img.youtube.com/vi/${vidId}/mqdefault.jpg`,
      duration: meta?.duration || ""
    };
    setRecentVideos((prev) => {
      const next = [
        entry,
        ...prev.filter((item) => item.videoId !== vidId)
      ].slice(0, 15);
      try {
        localStorage.setItem("streamsync_recent_videos", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const loadVideoAndScript = async (urlToLoad, meta = null) => {
    if (!urlToLoad) return false;
    setInputUrl(urlToLoad);
    setActiveVideoUrl(urlToLoad);
    saveRecentVideo(urlToLoad, meta);
    setShowQuickPasteBar(false);
    setQuickPasteValue("");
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
        setScript(
          Array.isArray(response.data.script) ? response.data.script : []
        );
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

  const handleAutoPasteInput = (e) => {
    const pasted = e.clipboardData?.getData("text")?.trim();
    if (pasted && isValidYouTubeUrl(pasted)) {
      e.preventDefault();
      setIsPickerOpen(false);
      setShowQuickPasteBar(false);
      toast.success("Link detected! Loading... 🎬");
      loadVideoAndScript(pasted);
    }
  };

  const handleOneTapClipboardPaste = async (focusRef = null) => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (text && isValidYouTubeUrl(text)) {
          setIsPickerOpen(false);
          setShowQuickPasteBar(false);
          toast.success("Pasted & playing! 🎬");
          loadVideoAndScript(text);
          return;
        } else if (text) {
          toast.error("Clipboard mein valid YouTube link nahi mila");
          if (focusRef?.current) focusRef.current.focus();
          return;
        }
      }
    } catch (err) {}
    if (focusRef?.current) {
      focusRef.current.focus();
      toast("Yahan long-press karke Paste kar do 👇", { icon: "📋" });
    }
  };

  const handleSeek = (timeInSeconds) => {
    if (playerRef.current && typeof playerRef.current.seekTo === "function") {
      playerRef.current.seekTo(timeInSeconds, true);
      playerRef.current.playVideo();
      setCurrentTime(timeInSeconds);
      setIsPlaying(true);
    }
  };

  // 🔥 FLOATING PLAY / PAUSE HANDLER
  const handleTogglePlayPause = () => {
    if (!playerRef.current) return;
    const state =
      typeof playerRef.current.getPlayerState === "function"
        ? playerRef.current.getPlayerState()
        : null;
    const currentlyPlaying =
      state !== null
        ? state === window.YT?.PlayerState?.PLAYING
        : isPlaying;

    if (currentlyPlaying) {
      if (typeof playerRef.current.pauseVideo === "function") {
        playerRef.current.pauseVideo();
        setIsPlaying(false);
      }
    } else {
      if (typeof playerRef.current.playVideo === "function") {
        playerRef.current.playVideo();
        setIsPlaying(true);
      }
    }
  };

  // 🔥 FLOATING BACKWARD (-5s) / FORWARD (+5s) HANDLER
  const handleSkip = (offsetSeconds) => {
    if (!playerRef.current || typeof playerRef.current.seekTo !== "function") {
      return;
    }
    const now =
      typeof playerRef.current.getCurrentTime === "function"
        ? playerRef.current.getCurrentTime()
        : currentTime;
    const duration =
      typeof playerRef.current.getDuration === "function"
        ? playerRef.current.getDuration()
        : 0;

    let target = now + offsetSeconds;
    if (target < 0) target = 0;
    if (duration > 0 && target > duration) target = duration;

    playerRef.current.seekTo(target, true);
    setCurrentTime(target);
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

  const handleSaveToBucket = async (phrase, context, timestamp) => {
    setIsSaving(true);
    const userEmail =
      localStorage.getItem("eng_userEmail") || "guest_user@gmail.com";

    try {
      const response = await fetch(`${API_URL}/api/ytbucket/add-vocab`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: phrase,
          context,
          videoUrl: activeVideoUrl,
          timestamp,
          userEmail
        })
      });

      if (response.ok) {
        toast.success(`'${phrase}' saved to YT Bucket! 🎯`);
        setSavedWords((prev) => [
          {
            word: phrase,
            context,
            videoUrl: activeVideoUrl,
            timestamp
          },
          ...prev
        ]);
        return true;
      } else {
        toast.error("Failed to save ❌");
        return false;
      }
    } catch (err) {
      toast.error("Network Error ❌");
      return false;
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

  const handleMobileBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/home");
    }
  };

  const groupedStreams = {};
  if (Array.isArray(savedWords)) {
    savedWords.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const url = item.videoUrl || "Unknown Stream";
      if (!groupedStreams[url]) {
        groupedStreams[url] = [];
      }
      groupedStreams[url].push(item);
    });
  }

  return (
    <div className="fixed inset-0 z-[900] h-[100dvh] lg:static lg:inset-auto lg:z-auto lg:h-[calc(100dvh-80px)] w-full bg-[#F2EFE7] flex flex-col overflow-hidden font-sans pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:pt-0 lg:pb-0">
      {/* COMPACT TOP BAR */}
      <header className="shrink-0 bg-white/95 backdrop-blur-md border-b border-gray-200/80 px-2.5 sm:px-5 py-2 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleMobileBack}
            className="lg:hidden p-1.5 -ml-1 rounded-full text-gray-800 hover:bg-gray-100 active:scale-90 transition-all"
            title="Go Back"
          >
            <ChevronLeft size={22} strokeWidth={2.75} />
          </button>

          <PlaySquare size={20} className="text-[#E01A76]" strokeWidth={2.5} />
          <h1 className="text-base sm:text-xl font-black text-gray-900 tracking-tight leading-none">
            Stream
            <span className="text-transparent bg-clip-text bg-gradient-to-br from-[#8B004A] to-[#E01A76]">
              Sync
            </span>
          </h1>
        </div>

        {/* Desktop Inline URL Bar */}
        <div className="hidden md:flex flex-1 max-w-xl items-center bg-[#F2EFE7] rounded-full px-3 py-1 border border-gray-200 focus-within:border-[#E01A76]/50">
          <Link2 size={16} className="text-[#8B004A] mr-2 shrink-0" />
          <input
            type="text"
            placeholder="Paste YouTube Link (auto-plays on paste)..."
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            onPaste={handleAutoPasteInput}
            onKeyDown={(e) => e.key === "Enter" && handleFetchVideo()}
            className="flex-1 bg-transparent border-none outline-none py-1 text-sm font-bold text-gray-900 placeholder:text-gray-400"
          />
          <button
            onClick={() =>
              inputUrl.trim()
                ? handleFetchVideo()
                : handleOneTapClipboardPaste()
            }
            disabled={loading}
            className="bg-gradient-to-r from-[#E01A76] to-[#8B004A] text-white px-4 py-1.5 rounded-full font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : inputUrl.trim() ? (
              <>
                <FastForward size={13} /> Stream
              </>
            ) : (
              <>Paste</>
            )}
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeVideoUrl && (
            <button
              onClick={() => {
                setShowQuickPasteBar((prev) => !prev);
                setTimeout(() => quickPasteInputRef.current?.focus(), 60);
              }}
              className={`md:hidden px-2.5 py-1.5 rounded-full text-xs font-black flex items-center gap-1 shadow-sm active:scale-95 transition-all border ${
                showQuickPasteBar
                  ? "bg-[#E01A76] text-white border-[#E01A76]"
                  : "bg-[#F2EFE7] text-[#8B004A] border-[#8B004A]/20"
              }`}
              title="Paste Link"
            >
              <Link2 size={14} strokeWidth={2.75} />
              <span>Link</span>
            </button>
          )}

          <button
            onClick={() => setIsPickerOpen(true)}
            className={`${
              activeVideoUrl ? "flex" : "hidden sm:flex"
            } bg-gray-900 hover:bg-black text-white px-3 py-1.5 rounded-full text-xs font-black items-center gap-1.5 shadow-sm active:scale-95 transition-all`}
          >
            <YouTubeLogoIcon size={16} />
            <span>{activeVideoUrl ? "Browse" : "YouTube"}</span>
          </button>

          <button
            onClick={() => setIsDrawerOpen(true)}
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

      {/* SLIDE-DOWN QUICK PASTE BAR */}
      {showQuickPasteBar && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (quickPasteValue.trim()) {
              loadVideoAndScript(quickPasteValue.trim());
            } else {
              handleOneTapClipboardPaste(quickPasteInputRef);
            }
          }}
          className="md:hidden shrink-0 bg-white border-b border-gray-200 px-3 py-2 flex items-center gap-2 z-20 shadow-sm"
        >
          <div className="flex-1 flex items-center bg-[#F2EFE7] rounded-full px-3 py-1.5 border border-[#8B004A]/20 focus-within:border-[#E01A76]">
            <Link2 size={15} className="text-[#8B004A] shrink-0 mr-2" />
            <input
              ref={quickPasteInputRef}
              type="text"
              value={quickPasteValue}
              onChange={(e) => setQuickPasteValue(e.target.value)}
              onPaste={handleAutoPasteInput}
              placeholder="Paste YouTube link (auto-plays)..."
              className="flex-1 min-w-0 bg-transparent outline-none text-xs font-bold text-gray-900 placeholder:text-gray-400"
            />
            {quickPasteValue && (
              <button
                type="button"
                onClick={() => setQuickPasteValue("")}
                className="text-gray-400 hover:text-gray-700 ml-1"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-gradient-to-r from-[#E01A76] to-[#8B004A] text-white px-4 py-2 rounded-full text-xs font-black shrink-0 active:scale-95"
          >
            {quickPasteValue.trim() ? "Play" : "Paste"}
          </button>
          <button
            type="button"
            onClick={() => setShowQuickPasteBar(false)}
            className="p-1.5 text-gray-400 hover:text-gray-700"
          >
            <X size={16} />
          </button>
        </form>
      )}

      {/* MAIN SPLIT WORKSPACE */}
      <main className="flex-1 min-h-0 w-full max-w-[1550px] mx-auto flex flex-col lg:flex-row lg:gap-4 lg:p-4 overflow-hidden">
        {/* VIDEO CONTAINER */}
        <section className="shrink-0 w-full lg:flex-[1.75] lg:h-full flex flex-col">
          <div
            className={`w-full ${
              activeVideoUrl
                ? "aspect-video max-h-[38dvh]"
                : "min-h-[224px] aspect-video max-h-[40dvh]"
            } lg:max-h-none lg:min-h-0 lg:aspect-auto lg:flex-1 bg-[#0B0D10] lg:rounded-3xl overflow-hidden shadow-md relative lg:border lg:border-white/50`}
          >
            {activeVideoUrl ? (
              <div
                id="live-video-frame"
                className="absolute inset-0 w-full h-full pointer-events-auto"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col justify-between bg-[#0B0D10] text-white p-3.5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <YouTubeLogoIcon size={24} />
                    <span className="font-bold text-white text-sm sm:text-base tracking-tight">
                      YouTube
                    </span>
                  </div>

                  <button
                    onClick={() => setIsPickerOpen(true)}
                    className="bg-[#12252A] hover:bg-[#19333A] text-[#35D0E6] px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 active:scale-95 transition-all border border-[#35D0E6]/25"
                  >
                    <Search size={13} />
                    Browse YouTube
                  </button>
                </div>

                <div className="flex flex-col items-center text-center w-full max-w-md mx-auto my-auto px-1">
                  <p className="text-white/90 text-xs sm:text-base font-medium mb-3">
                    Paste a YouTube link or browse videos for live transcript
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (inputUrl.trim()) {
                        handleFetchVideo();
                      } else {
                        handleOneTapClipboardPaste(emptyPasteInputRef);
                      }
                    }}
                    className="w-full flex items-center bg-white/10 backdrop-blur-md border border-white/15 focus-within:border-[#35D0E6]/70 rounded-full p-1 pl-3.5 transition-all shadow-lg"
                  >
                    <Link2 size={16} className="text-[#35D0E6] shrink-0 mr-2" />
                    <input
                      ref={emptyPasteInputRef}
                      type="text"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      onPaste={handleAutoPasteInput}
                      placeholder="Paste YouTube link here..."
                      className="flex-1 min-w-0 bg-transparent border-none outline-none text-xs sm:text-sm font-semibold text-white placeholder:text-white/45 py-1.5"
                    />
                    {inputUrl && (
                      <button
                        type="button"
                        onClick={() => setInputUrl("")}
                        className="text-white/50 hover:text-white p-1 mr-0.5"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="bg-[#12252A] hover:bg-[#19333A] text-[#35D0E6] border border-[#35D0E6]/30 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                    >
                      {loading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : inputUrl.trim() ? (
                        <>
                          <Play size={13} className="fill-current" /> Play
                        </>
                      ) : (
                        <>Paste</>
                      )}
                    </button>
                  </form>
                </div>

                <p className="text-[11px] text-white/40 text-center font-medium">
                  Tap Paste or open Browse YouTube — auto-plays with live captions
                </p>
              </div>
            )}
          </div>
        </section>

        {/* TRANSCRIPT + WORD POPUP COMPONENT */}
        <TranscriptPanel
          script={script}
          loading={loading}
          error={error}
          isPlaying={isPlaying}
          activeVideoUrl={activeVideoUrl}
          currentTime={currentTime}
          savedWords={savedWords}
          isPlayingAudio={isPlayingAudio}
          isSaving={isSaving}
          onSeek={handleSeek}
          onSpeak={speakWord}
          onSaveWord={handleSaveToBucket}
          onOpenQuickPaste={() => {
            setShowQuickPasteBar(true);
            setTimeout(() => quickPasteInputRef.current?.focus(), 60);
          }}
          onOpenPicker={() => setIsPickerOpen(true)}
        />
      </main>

      {/* 🔥 FLOATING BOTTOM-CENTER THUMB CONTROLLER (-5s | PLAY/PAUSE | +5s) 🔥 */}
      {activeVideoUrl && !isDrawerOpen && !isPickerOpen && (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[950] pointer-events-auto">
          <div className="flex items-center gap-2 bg-gray-900/90 backdrop-blur-xl text-white px-2.5 py-2 rounded-full shadow-[0_12px_35px_rgba(0,0,0,0.35)] border border-white/15">
            {/* Back 5s */}
            <button
              type="button"
              onClick={() => handleSkip(-5)}
              className="flex items-center gap-1 px-3 py-2 rounded-full hover:bg-white/10 active:bg-white/20 active:scale-90 transition-all"
              title="Back 5 seconds"
            >
              <RotateCcw size={18} strokeWidth={2.5} />
              <span className="text-[11px] font-black">5s</span>
            </button>

            {/* Play / Pause */}
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className="w-12 h-12 rounded-full bg-gradient-to-r from-[#E01A76] to-[#8B004A] text-white flex items-center justify-center shadow-lg shadow-[#E01A76]/35 active:scale-90 transition-transform"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause size={22} className="fill-white" />
              ) : (
                <Play size={22} className="fill-white ml-0.5" />
              )}
            </button>

            {/* Forward 5s */}
            <button
              type="button"
              onClick={() => handleSkip(5)}
              className="flex items-center gap-1 px-3 py-2 rounded-full hover:bg-white/10 active:bg-white/20 active:scale-90 transition-all"
              title="Forward 5 seconds"
            >
              <span className="text-[11px] font-black">5s</span>
              <RotateCw size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}

      {/* SAVED STREAMS DRAWER COMPONENT */}
      <SavedStreamsDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        savedWords={savedWords}
        groupedStreams={groupedStreams}
        activeVideoUrl={activeVideoUrl}
        onLoadStream={(url) => loadVideoAndScript(url)}
        onJumpToPhrase={handleJumpToPhrase}
        onSpeak={speakWord}
      />

      {/* YOUTUBE PICKER SHEET COMPONENT */}
      <YouTubePickerSheet
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        API_URL={API_URL}
        recentVideos={recentVideos}
        groupedStreams={groupedStreams}
        onSelectVideo={loadVideoAndScript}
      />
    </div>
  );
}