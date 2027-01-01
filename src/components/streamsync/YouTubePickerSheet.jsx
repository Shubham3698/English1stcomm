import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Loader2,
  Search,
  X,
  ChevronLeft,
  Link2,
  Home,
  Flame,
  User,
  History,
  Layers,
  ListVideo
} from "lucide-react";

const HOME_CATEGORIES = [
  { label: "All", query: "English conversation TED talk podcast" },
  { label: "TED Talks", query: "TED Talk English speech" },
  { label: "Podcasts", query: "English learning podcast conversation" },
  { label: "Daily English", query: "daily English speaking practice conversation" },
  { label: "Movies", query: "learn English with movie scenes clips" },
  { label: "Interviews", query: "celebrity interview English subtitles" },
  { label: "Motivation", query: "best motivational speech English" }
];

const SHORTS_CATEGORIES = [
  { label: "Trending", query: "English speaking tips shorts" },
  { label: "Vocabulary", query: "English vocabulary phrases shorts" },
  { label: "Movies", query: "English movie dialogue clips shorts" },
  { label: "Daily Use", query: "daily use English sentences shorts" },
  { label: "Pronunciation", query: "English pronunciation tips shorts" }
];

export default function YouTubePickerSheet({
  isOpen,
  onClose,
  API_URL,
  recentVideos,
  groupedStreams,
  onSelectVideo
}) {
  const [pickerTab, setPickerTab] = useState("home"); // 'home' | 'shorts' | 'saved'
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeShortsCategory, setActiveShortsCategory] = useState("Trending");
  const [ytSearchQuery, setYtSearchQuery] = useState("");
  const [ytHomeVideos, setYtHomeVideos] = useState([]);
  const [ytHomeChannels, setYtHomeChannels] = useState([]);
  const [ytShortsVideos, setYtShortsVideos] = useState([]);
  const [isSearchingYt, setIsSearchingYt] = useState(false);
  const [ytSearchError, setYtSearchError] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteBoxValue, setPasteBoxValue] = useState("");

  // Channel Page + Playlist states
  const [activeChannel, setActiveChannel] = useState(null);
  const [channelTab, setChannelTab] = useState("videos"); // 'videos' | 'shorts' | 'playlists'
  const [channelData, setChannelData] = useState({
    videos: [],
    shorts: [],
    playlists: []
  });
  const [isLoadingChannel, setIsLoadingChannel] = useState(false);
  const [channelError, setChannelError] = useState("");

  const [activePlaylist, setActivePlaylist] = useState(null);
  const [playlistVideos, setPlaylistVideos] = useState([]);
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);

  const hasLoadedHomeRef = useRef(false);
  const hasLoadedShortsRef = useRef(false);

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

  const pickAndClose = (url, meta = null) => {
    setShowPasteBox(false);
    onClose();
    onSelectVideo(url, meta);
  };

  const handleAutoPasteInput = (e) => {
    const pasted = e.clipboardData?.getData("text")?.trim();
    if (pasted && isValidYouTubeUrl(pasted)) {
      e.preventDefault();
      toast.success("Link detected! Loading... 🎬");
      pickAndClose(pasted);
    }
  };

  const fetchYouTubeFeed = async (rawQuery, mode = "all") => {
    const query = rawQuery.trim();
    if (!query) return;

    if (isValidYouTubeUrl(query)) {
      pickAndClose(query);
      return;
    }

    setIsSearchingYt(true);
    setYtSearchError("");
    try {
      const res = await axios.get(`${API_URL}/api/ytbucket/search`, {
        params: { q: query, type: mode }
      });

      if (res.data?.success && Array.isArray(res.data.videos)) {
        if (mode === "shorts") {
          setYtShortsVideos(res.data.videos);
        } else {
          setYtHomeVideos(res.data.videos);
          setYtHomeChannels(
            Array.isArray(res.data.channels) ? res.data.channels : []
          );
        }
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

  useEffect(() => {
    if (!isOpen || activeChannel) return;
    if (
      pickerTab === "home" &&
      !hasLoadedHomeRef.current &&
      ytHomeVideos.length === 0
    ) {
      hasLoadedHomeRef.current = true;
      fetchYouTubeFeed(HOME_CATEGORIES[0].query, "all");
    } else if (
      pickerTab === "shorts" &&
      !hasLoadedShortsRef.current &&
      ytShortsVideos.length === 0
    ) {
      hasLoadedShortsRef.current = true;
      fetchYouTubeFeed(SHORTS_CATEGORIES[0].query, "shorts");
    }
  }, [isOpen, pickerTab, activeChannel]);

  const handleChannelClick = async (channelObj) => {
    if (!channelObj || !channelObj.name) return;
    setActiveChannel(channelObj);
    setActivePlaylist(null);
    setPlaylistVideos([]);
    setChannelTab("videos");
    setChannelError("");
    setIsLoadingChannel(true);
    setChannelData({ videos: [], shorts: [], playlists: [] });

    try {
      const res = await axios.get(`${API_URL}/api/ytbucket/channel`, {
        params: { name: channelObj.name, url: channelObj.url || "" }
      });
      if (res.data?.success) {
        const videos = Array.isArray(res.data.videos) ? res.data.videos : [];
        const shorts = Array.isArray(res.data.shorts) ? res.data.shorts : [];
        const playlists = Array.isArray(res.data.playlists)
          ? res.data.playlists
          : [];
        setChannelData({ videos, shorts, playlists });

        if (videos.length === 0 && shorts.length > 0) {
          setChannelTab("shorts");
        }
      } else {
        setChannelError("Channel content load nahi ho paya.");
      }
    } catch (err) {
      setChannelError(
        err.response?.data?.error ||
          "Channel route connect nahi hai. Backend update karke restart karein."
      );
    } finally {
      setIsLoadingChannel(false);
    }
  };

  const handlePlaylistClick = async (playlistObj) => {
    if (!playlistObj?.listId) return;
    setActivePlaylist(playlistObj);
    setPlaylistVideos([]);
    setIsLoadingPlaylist(true);

    try {
      const res = await axios.get(`${API_URL}/api/ytbucket/playlist`, {
        params: { listId: playlistObj.listId }
      });
      if (res.data?.success && Array.isArray(res.data.videos)) {
        setPlaylistVideos(res.data.videos);
      } else {
        toast.error("Playlist videos load nahi ho payi");
      }
    } catch (err) {
      toast.error("Could not load playlist");
    } finally {
      setIsLoadingPlaylist(false);
    }
  };

  const handleYtSearch = (e) => {
    if (e) e.preventDefault();
    const q = ytSearchQuery.trim();
    if (!q) return;
    setActiveChannel(null);
    setActivePlaylist(null);
    const mode = pickerTab === "shorts" ? "shorts" : "all";
    if (pickerTab === "saved") setPickerTab("home");
    fetchYouTubeFeed(q, mode);
  };

  const handleCategoryClick = (cat, mode = "all") => {
    setYtSearchQuery("");
    setActiveChannel(null);
    setActivePlaylist(null);
    if (mode === "shorts") {
      setActiveShortsCategory(cat.label);
      fetchYouTubeFeed(cat.query, "shorts");
    } else {
      setActiveCategory(cat.label);
      fetchYouTubeFeed(cat.query, "all");
    }
  };

  const handlePasteLinkClick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (text && isValidYouTubeUrl(text)) {
          toast.success("YouTube link pasted! 🎬");
          pickAndClose(text);
          return;
        }
      }
    } catch (err) {}
    setShowPasteBox((prev) => !prev);
  };

  const handlePasteBoxSubmit = (e) => {
    if (e) e.preventDefault();
    if (!pasteBoxValue.trim()) return;
    const val = pasteBoxValue.trim();
    setPasteBoxValue("");
    pickAndClose(val);
  };

  const handleSelectVideoFromPicker = (video) => {
    const videoUrl =
      video.url || `https://www.youtube.com/watch?v=${video.videoId}`;
    pickAndClose(videoUrl, video);
  };

  const handleSheetBack = () => {
    if (activePlaylist) {
      setActivePlaylist(null);
      setPlaylistVideos([]);
    } else if (activeChannel) {
      setActiveChannel(null);
      setChannelData({ videos: [], shorts: [], playlists: [] });
      setChannelError("");
    } else if (ytSearchQuery) {
      setYtSearchQuery("");
      setYtHomeChannels([]);
      fetchYouTubeFeed(HOME_CATEGORIES[0].query, "all");
    } else if (showPasteBox) {
      setShowPasteBox(false);
    } else {
      onClose();
    }
  };

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[9994] transition-opacity duration-300 ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
        onClick={onClose}
      />

      <div
        className={`fixed bottom-0 left-0 right-0 mx-auto w-full max-w-2xl h-[88dvh] bg-white rounded-t-[1.75rem] z-[9996] shadow-2xl flex flex-col overflow-hidden transform transition-transform duration-300 ease-out ${
          isOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* Sheet Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleSheetBack}
              className="p-1.5 text-gray-800 hover:bg-gray-100 rounded-full active:scale-90"
              title="Back"
            >
              <ChevronLeft size={23} strokeWidth={2.5} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-800 hover:bg-gray-100 rounded-full active:scale-90"
              title="Close"
            >
              <X size={21} strokeWidth={2.5} />
            </button>
          </div>

          <h3 className="text-[16px] font-bold text-gray-900 truncate px-2">
            {activePlaylist
              ? "Playlist"
              : activeChannel
              ? activeChannel.name
              : "YouTube"}
          </h3>

          <button
            onClick={handlePasteLinkClick}
            className="text-[#35B5CC] hover:text-[#2393A7] font-bold text-[14px] px-2 py-1 rounded-lg active:scale-95 shrink-0"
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
              onPaste={handleAutoPasteInput}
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

        {/* YouTube Search Bar Row */}
        <form
          onSubmit={handleYtSearch}
          className="flex items-center gap-2.5 px-4 py-2.5 border-b border-gray-100 shrink-0 bg-white"
        >
          <button
            type="button"
            onClick={() => {
              setActiveChannel(null);
              setActivePlaylist(null);
              setPickerTab("home");
              setYtSearchQuery("");
              setActiveCategory("All");
              fetchYouTubeFeed(HOME_CATEGORIES[0].query, "all");
            }}
            className="shrink-0"
            title="YouTube Home"
          >
            <YouTubeLogoIcon size={30} />
          </button>

          <div className="flex-1 flex items-center bg-[#F2F2F2] rounded-full px-3.5 py-2 focus-within:ring-2 focus-within:ring-gray-300">
            <input
              type="text"
              value={ytSearchQuery}
              onChange={(e) => setYtSearchQuery(e.target.value)}
              onPaste={handleAutoPasteInput}
              placeholder={
                pickerTab === "shorts"
                  ? "Search Shorts..."
                  : "Search YouTube or channel..."
              }
              className="flex-1 min-w-0 bg-transparent outline-none text-sm font-medium text-gray-900 placeholder:text-gray-500"
            />
            {ytSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setYtSearchQuery("");
                  setYtHomeChannels([]);
                  setActiveChannel(null);
                  setActivePlaylist(null);
                  if (pickerTab === "shorts") {
                    fetchYouTubeFeed(SHORTS_CATEGORIES[0].query, "shorts");
                  } else {
                    fetchYouTubeFeed(HOME_CATEGORIES[0].query, "all");
                  }
                }}
                className="text-gray-400 hover:text-gray-700 mr-1"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="submit"
              disabled={isSearchingYt}
              className="text-gray-800 hover:text-black pl-1.5"
            >
              {isSearchingYt ? (
                <Loader2 size={18} className="animate-spin text-red-600" />
              ) : (
                <Search size={18} />
              )}
            </button>
          </div>
        </form>

        {/* Category Chips */}
        {!activeChannel && pickerTab !== "saved" && (
          <div className="shrink-0 flex items-center gap-2 px-4 py-2 overflow-x-auto no-scrollbar border-b border-gray-100 bg-white">
            {(pickerTab === "shorts" ? SHORTS_CATEGORIES : HOME_CATEGORIES).map(
              (cat) => {
                const isSelected =
                  !ytSearchQuery &&
                  (pickerTab === "shorts"
                    ? activeShortsCategory === cat.label
                    : activeCategory === cat.label);
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() =>
                      handleCategoryClick(
                        cat,
                        pickerTab === "shorts" ? "shorts" : "all"
                      )
                    }
                    className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isSelected
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* SCROLLABLE YOUTUBE CONTENT AREA */}
        <div className="flex-1 overflow-y-auto px-4 py-3 bg-white custom-scrollbar">
          {activeChannel ? (
            activePlaylist ? (
              /* SUB-VIEW: PLAYLIST VIDEOS */
              <div className="flex flex-col gap-3 pb-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100">
                  <button
                    onClick={() => {
                      setActivePlaylist(null);
                      setPlaylistVideos([]);
                    }}
                    className="p-1.5 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-800 shrink-0"
                  >
                    <ChevronLeft size={18} strokeWidth={2.5} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-black text-gray-900 truncate">
                      {activePlaylist.title}
                    </h4>
                    <p className="text-xs text-gray-500 font-medium">
                      {activeChannel.name} •{" "}
                      {playlistVideos.length || activePlaylist.videoCount} videos
                    </p>
                  </div>
                </div>

                {isLoadingPlaylist ? (
                  <div className="flex flex-col items-center justify-center py-14 gap-2 text-gray-500">
                    <Loader2 size={28} className="animate-spin text-red-600" />
                    <p className="text-xs font-bold">Loading playlist videos...</p>
                  </div>
                ) : playlistVideos.length === 0 ? (
                  <p className="text-center text-xs text-gray-400 font-semibold py-10">
                    No videos found in this playlist.
                  </p>
                ) : (
                  playlistVideos.map((vid, idx) => (
                    <div
                      key={vid.videoId || idx}
                      onClick={() => handleSelectVideoFromPicker(vid)}
                      className="flex gap-3 p-1.5 rounded-xl hover:bg-gray-50 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="relative w-32 sm:w-40 aspect-video rounded-lg overflow-hidden bg-gray-200 shrink-0">
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        {vid.duration && (
                          <span className="absolute bottom-1 right-1 bg-black/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                            {vid.duration}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-center">
                        <h5 className="text-xs sm:text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                          {vid.title}
                        </h5>
                        <p className="text-[11px] text-gray-500 truncate mt-1">
                          {vid.author}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              /* MAIN CHANNEL VIEW */
              <div className="flex flex-col pb-4">
                <div className="flex items-center gap-3.5 pb-3.5">
                  {activeChannel.thumbnail ? (
                    <img
                      src={activeChannel.thumbnail}
                      alt={activeChannel.name}
                      className="w-16 h-16 rounded-full object-cover bg-gray-200 shrink-0 border border-gray-200"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gray-900 text-white font-black text-2xl flex items-center justify-center shrink-0">
                      {(activeChannel.name || "Y")[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="text-lg font-black text-gray-900 truncate">
                      {activeChannel.name}
                    </h4>
                    <p className="text-xs text-gray-500 font-medium mt-0.5 truncate">
                      {[activeChannel.subs, activeChannel.videoCount]
                        .filter(Boolean)
                        .join(" • ") || "YouTube Channel"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 border-b border-gray-200 mb-3.5 sticky top-0 bg-white z-10">
                  {[
                    { key: "videos", label: "Videos", count: channelData.videos.length },
                    { key: "shorts", label: "Shorts", count: channelData.shorts.length },
                    { key: "playlists", label: "Playlists", count: channelData.playlists.length }
                  ].map((tab) => {
                    const active = channelTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setChannelTab(tab.key)}
                        className={`py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center justify-center gap-1 ${
                          active
                            ? "border-gray-900 text-gray-900"
                            : "border-transparent text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        <span>{tab.label}</span>
                        {!isLoadingChannel && tab.count > 0 && (
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {isLoadingChannel ? (
                  <div className="flex flex-col items-center justify-center py-14 gap-2.5 text-gray-500">
                    <Loader2 size={28} className="animate-spin text-red-600" />
                    <p className="text-xs font-bold">
                      Loading {activeChannel.name}...
                    </p>
                  </div>
                ) : channelError ? (
                  <div className="bg-red-50 border border-red-100 text-red-600 text-xs sm:text-sm font-semibold p-4 rounded-2xl text-center">
                    {channelError}
                  </div>
                ) : channelTab === "videos" ? (
                  channelData.videos.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-xs font-semibold flex flex-col items-center gap-2">
                      <p>No long videos found for this channel.</p>
                      {channelData.shorts.length > 0 && (
                        <button
                          onClick={() => setChannelTab("shorts")}
                          className="bg-gray-900 text-white px-4 py-1.5 rounded-full text-xs font-bold"
                        >
                          View Shorts ({channelData.shorts.length})
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3.5">
                      {channelData.videos.map((vid, idx) => (
                        <div
                          key={vid.videoId || idx}
                          onClick={() => handleSelectVideoFromPicker(vid)}
                          className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 cursor-pointer group active:scale-[0.99] transition-transform"
                        >
                          <div className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-gray-200 shrink-0">
                            <img
                              src={vid.thumbnail}
                              alt={vid.title}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            {vid.duration && (
                              <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
                                {vid.duration}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 px-0.5">
                            <h5 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                              {vid.title}
                            </h5>
                            <p className="text-xs text-gray-500 font-medium mt-1 truncate">
                              {[vid.views, vid.ago].filter(Boolean).join(" • ") ||
                                vid.author}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : channelTab === "shorts" ? (
                  channelData.shorts.length === 0 ? (
                    <p className="text-center py-10 text-gray-400 text-xs font-semibold">
                      No Shorts found for this channel.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {channelData.shorts.map((vid, idx) => (
                        <div
                          key={vid.videoId || idx}
                          onClick={() => handleSelectVideoFromPicker(vid)}
                          className="flex flex-col cursor-pointer group active:scale-[0.98] transition-transform"
                        >
                          <div className="relative w-full aspect-[9/15] rounded-2xl overflow-hidden bg-gray-900 shadow-sm">
                            <img
                              src={vid.thumbnail}
                              alt={vid.title}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                            <div className="absolute top-2 left-2 bg-red-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Flame size={10} /> Shorts
                            </div>
                            <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                              <p className="text-xs font-bold line-clamp-2 leading-snug drop-shadow">
                                {vid.title}
                              </p>
                              {vid.views && (
                                <p className="text-[10px] text-white/80 font-medium mt-1">
                                  {vid.views}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : channelData.playlists.length === 0 ? (
                  <p className="text-center py-10 text-gray-400 text-xs font-semibold">
                    No public playlists found for this channel.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {channelData.playlists.map((pl, idx) => (
                      <div
                        key={pl.listId || idx}
                        onClick={() => handlePlaylistClick(pl)}
                        className="flex gap-3 p-2 rounded-2xl hover:bg-gray-50 cursor-pointer active:scale-[0.99] transition-all border border-gray-100"
                      >
                        <div className="relative w-36 sm:w-44 aspect-video rounded-xl overflow-hidden bg-gray-200 shrink-0">
                          {pl.thumbnail ? (
                            <img
                              src={pl.thumbnail}
                              alt={pl.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gray-800 flex items-center justify-center text-white">
                              <ListVideo size={24} />
                            </div>
                          )}
                          <div className="absolute inset-y-0 right-0 w-14 bg-black/75 flex flex-col items-center justify-center text-white gap-0.5">
                            <ListVideo size={16} />
                            <span className="text-[11px] font-black">
                              {pl.videoCount || ""}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                          <h5 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                            {pl.title}
                          </h5>
                          <p className="text-xs text-gray-500 font-medium mt-1 truncate">
                            {pl.author}
                            {pl.videoCount ? ` • ${pl.videoCount} videos` : ""}
                          </p>
                          <span className="text-[11px] font-extrabold text-[#35B5CC] mt-1">
                            View full playlist →
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : (
            /* NORMAL HOME / SHORTS / YOU TABS */
            <>
              {isSearchingYt && pickerTab !== "saved" && (
                <div className="flex flex-col items-center justify-center gap-3 text-gray-500 py-16">
                  <Loader2 size={30} className="animate-spin text-red-600" />
                  <p className="text-xs font-bold uppercase tracking-wider">
                    Loading YouTube...
                  </p>
                </div>
              )}

              {!isSearchingYt && ytSearchError && pickerTab !== "saved" && (
                <div className="bg-red-50 border border-red-100 text-red-600 text-sm font-semibold p-4 rounded-2xl text-center my-4">
                  {ytSearchError}
                </div>
              )}

              {/* TAB 1: HOME FEED + CHANNELS */}
              {!isSearchingYt && pickerTab === "home" && !ytSearchError && (
                <div className="flex flex-col gap-4 pb-4">
                  {ytHomeChannels.length > 0 && (
                    <div className="flex flex-col gap-2.5">
                      {ytHomeChannels.map((ch, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleChannelClick(ch)}
                          className="flex items-center gap-3.5 p-3 rounded-2xl bg-gray-50 border border-gray-100 hover:border-gray-300 cursor-pointer active:scale-[0.99] transition-all"
                        >
                          {ch.thumbnail ? (
                            <img
                              src={ch.thumbnail}
                              alt={ch.name}
                              className="w-14 h-14 rounded-full object-cover bg-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-full bg-gray-900 text-white font-black text-lg flex items-center justify-center shrink-0">
                              {(ch.name || "Y")[0].toUpperCase()}
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <h4 className="text-[15px] font-bold text-gray-900 truncate">
                              {ch.name}
                            </h4>
                            <p className="text-xs text-gray-500 truncate mt-0.5">
                              {[ch.subs, ch.videoCount]
                                .filter(Boolean)
                                .join(" • ") || "YouTube Channel"}
                            </p>
                          </div>

                          <span className="bg-gray-900 text-white text-xs font-bold px-3.5 py-2 rounded-full shrink-0">
                            Open
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {ytHomeVideos.map((vid, idx) => (
                    <div
                      key={vid.videoId || idx}
                      onClick={() => handleSelectVideoFromPicker(vid)}
                      className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 cursor-pointer group active:scale-[0.99] transition-transform"
                    >
                      <div className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-gray-200 shrink-0">
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {vid.duration && (
                          <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
                            {vid.duration}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2.5 flex-1 min-w-0 px-0.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#8B004A] to-[#E01A76] text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5 sm:hidden">
                          {(vid.author || "Y")[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-[14px] font-bold text-gray-900 line-clamp-2 leading-snug">
                            {vid.title}
                          </h4>
                          <p className="text-xs text-gray-500 font-medium mt-1 truncate">
                            {[vid.author, vid.views, vid.ago]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 2: 2-COLUMN SHORTS GRID */}
              {!isSearchingYt && pickerTab === "shorts" && !ytSearchError && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pb-4">
                  {ytShortsVideos.map((vid, idx) => (
                    <div
                      key={vid.videoId || idx}
                      onClick={() => handleSelectVideoFromPicker(vid)}
                      className="flex flex-col cursor-pointer group active:scale-[0.98] transition-transform"
                    >
                      <div className="relative w-full aspect-[9/15] rounded-2xl overflow-hidden bg-gray-900 shadow-sm">
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                        <div className="absolute top-2 left-2 bg-red-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Flame size={10} /> Shorts
                        </div>
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                          <p className="text-xs font-bold line-clamp-2 leading-snug drop-shadow">
                            {vid.title}
                          </p>
                          {vid.views && (
                            <p className="text-[10px] text-white/80 font-medium mt-1">
                              {vid.views}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] font-semibold text-gray-600 truncate mt-1.5 px-1">
                        {vid.author}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: YOU (HISTORY + SAVED STREAMS) */}
              {pickerTab === "saved" && (
                <div className="flex flex-col gap-5 pb-4">
                  <div>
                    <h4 className="text-sm font-black text-gray-900 flex items-center gap-1.5 mb-2.5">
                      <History size={16} className="text-gray-700" /> Recently
                      Watched
                    </h4>
                    {recentVideos.length === 0 ? (
                      <p className="text-xs text-gray-400 font-medium bg-gray-50 p-4 rounded-xl text-center">
                        No watch history yet. Play any video from Home or Shorts!
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {recentVideos.map((vid, idx) => (
                          <div
                            key={vid.videoId || idx}
                            onClick={() => handleSelectVideoFromPicker(vid)}
                            className="flex gap-3 p-1.5 rounded-xl hover:bg-gray-50 cursor-pointer active:scale-[0.99]"
                          >
                            <div className="relative w-32 aspect-video rounded-lg overflow-hidden bg-gray-200 shrink-0">
                              <img
                                src={vid.thumbnail}
                                alt={vid.title}
                                className="w-full h-full object-cover"
                              />
                              {vid.duration && (
                                <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[10px] font-bold px-1 rounded">
                                  {vid.duration}
                                </span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                              <p className="text-xs font-bold text-gray-900 line-clamp-2">
                                {vid.title}
                              </p>
                              <p className="text-[11px] text-gray-500 truncate mt-1">
                                {vid.author}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-gray-900 flex items-center gap-1.5 mb-2.5">
                      <Layers size={16} className="text-[#E01A76]" /> Saved
                      Streams ({Object.keys(groupedStreams).length})
                    </h4>
                    {Object.keys(groupedStreams).length === 0 ? (
                      <p className="text-xs text-gray-400 font-medium bg-gray-50 p-4 rounded-xl text-center">
                        Save any word from a transcript to see your stream
                        collection here.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {Object.keys(groupedStreams).map((url, idx) => {
                          const vidId = getYouTubeID(url);
                          const thumb = vidId
                            ? `https://img.youtube.com/vi/${vidId}/mqdefault.jpg`
                            : "";
                          const count = groupedStreams[url].length;
                          return (
                            <div
                              key={idx}
                              onClick={() => pickAndClose(url)}
                              className="rounded-xl overflow-hidden border border-gray-200 cursor-pointer active:scale-95 transition-transform bg-white"
                            >
                              <div className="relative aspect-video bg-gray-200">
                                {thumb && (
                                  <img
                                    src={thumb}
                                    alt={`Stream ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <span className="absolute bottom-1 left-1 bg-[#E01A76] text-white text-[10px] font-black px-1.5 py-0.5 rounded">
                                  {count} {count === 1 ? "Word" : "Words"}
                                </span>
                              </div>
                              <p className="p-2 text-xs font-bold text-gray-800 truncate">
                                Stream #{idx + 1}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* BOTTOM TAB BAR */}
        <div className="shrink-0 grid grid-cols-3 border-t border-gray-200 bg-white py-1.5 px-2">
          <button
            type="button"
            onClick={() => {
              setActiveChannel(null);
              setActivePlaylist(null);
              setPickerTab("home");
            }}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              !activeChannel && pickerTab === "home"
                ? "text-gray-900 font-black"
                : "text-gray-500 font-medium"
            }`}
          >
            <Home
              size={21}
              strokeWidth={!activeChannel && pickerTab === "home" ? 2.6 : 2}
            />
            <span className="text-[11px] mt-0.5">Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveChannel(null);
              setActivePlaylist(null);
              setPickerTab("shorts");
            }}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              !activeChannel && pickerTab === "shorts"
                ? "text-red-600 font-black"
                : "text-gray-500 font-medium"
            }`}
          >
            <Flame
              size={21}
              strokeWidth={!activeChannel && pickerTab === "shorts" ? 2.6 : 2}
            />
            <span className="text-[11px] mt-0.5">Shorts</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveChannel(null);
              setActivePlaylist(null);
              setPickerTab("saved");
            }}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              !activeChannel && pickerTab === "saved"
                ? "text-[#8B004A] font-black"
                : "text-gray-500 font-medium"
            }`}
          >
            <User
              size={21}
              strokeWidth={!activeChannel && pickerTab === "saved" ? 2.6 : 2}
            />
            <span className="text-[11px] mt-0.5">You</span>
          </button>
        </div>
      </div>
    </>
  );
}