import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Image as ImageIcon,
  Loader2,
  ArrowRight,
  X,
  RefreshCw,
  Sparkles,
  Upload,
  Globe,
  Search,
  AlertCircle,
  ArrowLeft
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Capacitor } from "@capacitor/core";
import toast from "react-hot-toast";

// 🔥 Helper: String, Google/Bing object, ya Pexels { src: { medium, large } } sabse exact URL nikalega
function extractImageUrl(imgItem, preferThumb = false) {
  if (!imgItem) return "";
  if (typeof imgItem === "string") return imgItem.trim();
  if (typeof imgItem === "object") {
    if (imgItem.src && typeof imgItem.src === "object") {
      return preferThumb
        ? imgItem.src.medium || imgItem.src.large || imgItem.src.original || ""
        : imgItem.src.large || imgItem.src.original || imgItem.src.medium || "";
    }
    if (typeof imgItem.src === "string") return imgItem.src.trim();
    return (
      (preferThumb
        ? imgItem.thumbnail || imgItem.preview || imgItem.url || imgItem.image || imgItem.link || imgItem.original
        : imgItem.url || imgItem.original || imgItem.image || imgItem.link || imgItem.thumbnail) || ""
    );
  }
  return "";
}

export default function VisualAnchor({
  activeWord,
  imageGallery,
  isImageExpanded,
  setIsImageExpanded,
  isImageLoading,
  isUploading,
  handleGenerateImage,
  handleCustomImageUpload,
  handleRemoveImage,
  handleWebImport,
  fileInputRef
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [imageError, setImageError] = useState(false);

  // WEB SEARCH MODAL STATES
  const [isWebSearchOpen, setIsWebSearchOpen] = useState(false);
  const [isSearchingWeb, setIsSearchingWeb] = useState(false);
  const [webImages, setWebImages] = useState([]);
  const [failedUrls, setFailedUrls] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState(activeWord);

  // 🔥 Capacitor + Localhost + Live Render teeno ke liye consistent API_URL
  const isApp = Capacitor.isNativePlatform();
  let API_URL = "https://serdeptry1st.onrender.com";
  if (!isApp) {
    const currentHost = window.location.hostname;
    if (currentHost === "localhost" || currentHost === "127.0.0.1") {
      API_URL = "http://localhost:3000";
    } else if (currentHost.startsWith("192.168.")) {
      API_URL = `http://${currentHost}:3000`;
    }
  }

  const safeGallery = Array.isArray(imageGallery) ? imageGallery : [];
  const galleryLength = safeGallery.length;

  useEffect(() => {
    setCurrentIndex(0);
    setIsConfirmingDelete(false);
    setImageError(false);
    setSearchQuery(activeWord);
  }, [activeWord]);

  useEffect(() => {
    if (galleryLength > 0 && currentIndex >= galleryLength) {
      setCurrentIndex(Math.max(0, galleryLength - 1));
    }
  }, [galleryLength, currentIndex]);

  // Modal open hone par background scroll lock
  useEffect(() => {
    if (isWebSearchOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isWebSearchOpen]);

  const searchWebForImages = async (queryToSearch = activeWord) => {
    const cleanQuery = (queryToSearch || "").trim();
    if (!cleanQuery) return;

    setIsWebSearchOpen(true);
    setIsSearchingWeb(true);
    setWebImages([]);
    setFailedUrls(new Set());

    try {
      const res = await fetch(
        `${API_URL}/api/image/search-web?word=${encodeURIComponent(cleanQuery)}`
      );
      const data = await res.json();
      const list = Array.isArray(data.images)
        ? data.images
        : Array.isArray(data.photos)
        ? data.photos
        : [];

      if (res.ok && list.length > 0) {
        setWebImages(list);
      } else {
        toast.error(data.error || "No images found online.");
      }
    } catch (err) {
      console.error("Web Search Error", err);
      toast.error("Failed to connect to search.");
    } finally {
      setIsSearchingWeb(false);
    }
  };

  const onWebImageSelect = (imgData) => {
    const finalUrl = extractImageUrl(imgData, false);
    if (!finalUrl) {
      toast.error("Invalid Image URL!");
      return;
    }
    setIsWebSearchOpen(false);
    handleWebImport(finalUrl);
  };

  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);

  const nextImage = () => {
    if (!isConfirmingDelete && galleryLength > 0) {
      setImageError(false);
      setCurrentIndex((prev) => (prev + 1) % galleryLength);
    }
  };

  const prevImage = () => {
    if (!isConfirmingDelete && galleryLength > 0) {
      setImageError(false);
      setCurrentIndex((prev) => (prev - 1 + galleryLength) % galleryLength);
    }
  };

  const minSwipeDistance = 50;
  const onTouchStart = (e) => {
    if (isConfirmingDelete || galleryLength === 0) return;
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };
  const onTouchMove = (e) => {
    if (!isConfirmingDelete && galleryLength > 0) {
      setTouchEnd(e.targetTouches[0].clientX);
    }
  };
  const onTouchEnd = () => {
    if (!touchStart || !touchEnd || isConfirmingDelete || galleryLength === 0) return;
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) nextImage();
    if (distance < -minSwipeDistance) prevImage();
  };

  // Visible (non-broken) web images list
  const validWebImages = webImages
    .map((item) => ({
      item,
      displayUrl: extractImageUrl(item, true)
    }))
    .filter(({ displayUrl }) => displayUrl && !failedUrls.has(displayUrl));

  // 🔥 Full-Screen Modal rendered via Portal (never clipped inside chat card)
  const webSearchModal = (
    <AnimatePresence>
      {isWebSearchOpen && (
        <motion.div
          initial={{ x: "100%", opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 28, stiffness: 220 }}
          className="fixed inset-0 bg-[#F2EFE7] z-[9999] flex flex-col w-full h-[100dvh]"
        >
          {/* STICKY GLASS HEADER */}
          <div className="bg-white/90 backdrop-blur-xl border-b border-gray-200 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 shadow-sm z-10 shrink-0">
            <div className="flex items-center gap-3 mb-3.5">
              <button
                onClick={() => setIsWebSearchOpen(false)}
                className="w-10 h-10 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center text-[#8B004A] active:scale-90 transition-all border border-gray-200"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
              </button>
              <div className="flex flex-col">
                <h3 className="font-heading text-xl font-black text-gray-900 leading-tight">
                  Image Search
                </h3>
                <span className="text-[11px] text-[#E01A76] font-bold uppercase tracking-widest">
                  Select an anchor
                </span>
              </div>
            </div>

            {/* SEARCH BAR IN HEADER */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && searchWebForImages(searchQuery)}
                  placeholder="Refine search..."
                  className="w-full bg-white border-2 border-gray-200 rounded-2xl py-3 pl-11 pr-4 font-bold text-gray-900 font-heading outline-none focus:border-[#8B004A] transition-colors shadow-sm"
                />
                <Search size={20} strokeWidth={3} className="absolute left-4 top-[14px] text-gray-400" />
              </div>
              <button
                onClick={() => searchWebForImages(searchQuery)}
                disabled={isSearchingWeb}
                className="bg-[#8B004A] hover:bg-[#600033] text-white px-5 h-[50px] rounded-2xl font-black font-heading text-[14px] shadow-sm active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center shrink-0 border-b-4 border-[#5A0030] active:border-b-0 active:translate-y-1"
              >
                {isSearchingWeb ? <Loader2 size={18} className="animate-spin" /> : "Find"}
              </button>
            </div>
          </div>

          {/* FULL PAGE SCROLLABLE GRID */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-[#F2EFE7]">
            {isSearchingWeb ? (
              <div className="flex flex-col items-center justify-center h-full pb-20">
                <div className="p-4 bg-[#8B004A]/10 rounded-full mb-4 shadow-inner">
                  <Loader2 className="animate-spin text-[#8B004A] w-10 h-10" strokeWidth={3} />
                </div>
                <p className="font-heading font-black text-gray-800 text-lg">Scanning the web...</p>
                <p className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-1">
                  Looking for visual context
                </p>
              </div>
            ) : validWebImages.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pb-10 max-w-4xl mx-auto">
                {validWebImages.map(({ item, displayUrl }, idx) => (
                  <div
                    key={`${displayUrl}-${idx}`}
                    onClick={() => onWebImageSelect(item)}
                    className="relative rounded-[1.5rem] overflow-hidden aspect-square border-2 border-gray-100 hover:border-[#E01A76] cursor-pointer group shadow-sm bg-white transition-all hover:shadow-md"
                  >
                    <img
                      src={displayUrl}
                      alt={`Search result ${idx}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      onError={(e) => {
                        // 🔥 Step 1: Direct block hone par free proxy se retry karo
                        if (!e.currentTarget.dataset.proxied) {
                          e.currentTarget.dataset.proxied = "true";
                          e.currentTarget.src = `https://wsrv.nl/?url=${encodeURIComponent(displayUrl)}&w=500&output=webp`;
                        } else {
                          // 🔥 Step 2: Agar proxy se bhi fail ho toh broken tile hata do
                          setFailedUrls((prev) => {
                            const next = new Set(prev);
                            next.add(displayUrl);
                            return next;
                          });
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#8B004A]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-4 backdrop-blur-[1px]">
                      <span className="bg-white text-[#8B004A] text-[11px] font-black font-heading px-4 py-2 rounded-xl shadow-lg uppercase tracking-widest transform translate-y-4 group-hover:translate-y-0 transition-transform">
                        Save Anchor
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center pb-20">
                <div className="p-5 bg-white rounded-full mb-4 shadow-sm border border-gray-200">
                  <Globe size={40} className="text-gray-400" strokeWidth={2.5} />
                </div>
                <p className="font-heading font-black text-gray-900 text-lg">No loadable images found</p>
                <p className="font-body text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">
                  Try modifying the search term
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="pt-2 w-full animate-stagger-4 relative">
      <div className="flex justify-between items-center mb-4">
        <span className="text-gray-500 text-[10px] uppercase font-bold tracking-widest flex items-center gap-1.5">
          <ImageIcon size={14} className="text-[#E01A76]" /> Visual Anchor ({galleryLength})
        </span>
      </div>

      <div
        className={`w-full rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden relative transition-all duration-500 ${
          !isImageExpanded && galleryLength > 0 ? "py-10" : "p-3"
        }`}
      >
        {(isImageLoading || isUploading) && (
          <div className="flex flex-col items-center justify-center gap-4 absolute inset-0 bg-white/80 backdrop-blur-sm z-40 min-h-[160px]">
            <Loader2 size={32} className="animate-spin text-[#E01A76]" strokeWidth={2} />
            <p className="text-[#8B004A] font-bold text-[10px] uppercase tracking-widest animate-pulse">
              {isUploading ? "Uploading..." : "Rendering Concept..."}
            </p>
          </div>
        )}

        {galleryLength === 0 && !isImageLoading && !isUploading && (
          <div className="flex flex-col items-center justify-center text-center px-4 py-8 w-full">
            <div className="bg-red-500/10 p-4 rounded-full mb-3 text-red-500">
              <ImageIcon size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">Visual Missing</h3>
            <p className="text-gray-400 font-medium text-[11px]">
              Find an image for "{activeWord}" online,<br />
              generate it with AI, or upload your own!
            </p>
          </div>
        )}

        {galleryLength > 0 && !isImageExpanded && !isImageLoading && !isUploading && (
          <div className="flex flex-col items-center text-center px-4 w-full">
            <div className="bg-[#8B004A]/10 p-4 rounded-full mb-3 text-[#8B004A]">
              <ImageIcon size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">Visual Ready</h3>
            <p className="text-gray-400 font-medium text-[11px] mb-5">
              Tap to reveal {galleryLength > 1 ? `${galleryLength} memory anchors` : "the memory anchor"} for "{activeWord}"
            </p>
            <button
              onClick={() => setIsImageExpanded(true)}
              className="px-8 py-3 bg-gray-900 hover:bg-[#E01A76] text-white text-[12px] font-bold uppercase tracking-wider rounded-xl transition-colors active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-gray-900/20"
            >
              Reveal Image <ArrowRight size={14} strokeWidth={2} />
            </button>
          </div>
        )}

        {galleryLength > 0 && isImageExpanded && (
          <div
            className="relative w-full bg-black/5 rounded-xl group aspect-square flex items-center justify-center overflow-hidden touch-pan-y border border-gray-200 shadow-inner"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            {!imageError ? (
              <img
                key={`${activeWord}-${currentIndex}-${safeGallery[currentIndex]}`}
                src={safeGallery[currentIndex]}
                alt={`${activeWord}-${currentIndex}`}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-contain transition-all duration-300 ${
                  isConfirmingDelete ? "opacity-40 blur-sm scale-95" : "opacity-100"
                }`}
                loading="lazy"
                onError={(e) => {
                  const raw = safeGallery[currentIndex];
                  if (raw && !e.currentTarget.dataset.proxied) {
                    e.currentTarget.dataset.proxied = "true";
                    e.currentTarget.src = `https://wsrv.nl/?url=${encodeURIComponent(raw)}&w=800&output=webp`;
                  } else {
                    setImageError(true);
                  }
                }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center w-full h-full bg-gray-100 text-gray-400">
                <AlertCircle size={40} className="mb-2 opacity-50" />
                <span className="font-heading text-sm font-bold">Image Unavailable</span>
                <span className="text-[10px] uppercase tracking-widest mt-1">
                  Please delete or regenerate
                </span>
              </div>
            )}

            {!isConfirmingDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsConfirmingDelete(true);
                }}
                className="absolute top-3 right-3 bg-white/90 hover:bg-red-50 text-red-500 p-2.5 rounded-full opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-md shadow-md z-20 active:scale-90 border border-gray-200"
              >
                <X size={16} strokeWidth={3} />
              </button>
            )}

            {isConfirmingDelete && (
              <div className="absolute inset-0 flex flex-col items-center justify-center z-30 px-6 bg-black/40 backdrop-blur-sm">
                <span className="text-gray-900 text-sm font-black mb-4 tracking-wide bg-white px-5 py-3 rounded-2xl shadow-xl border-2 border-gray-100 text-center leading-snug">
                  Permanently delete this image?
                </span>
                <div className="flex gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsConfirmingDelete(false);
                    }}
                    className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-700 text-[11px] uppercase font-bold tracking-wider rounded-xl shadow-sm border border-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsConfirmingDelete(false);
                      handleRemoveImage(currentIndex);
                    }}
                    className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white text-[11px] uppercase font-bold tracking-wider rounded-xl shadow-lg shadow-red-600/30 border border-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {galleryLength > 1 && !isConfirmingDelete && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 bg-black/30 px-3 py-1.5 rounded-full backdrop-blur-md z-10 transition-opacity shadow-sm border border-white/10">
                {safeGallery.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentIndex(idx);
                      setImageError(false);
                    }}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === currentIndex
                        ? "bg-[#FFB800] w-6 shadow-[0_0_8px_rgba(255,184,0,0.8)]"
                        : "bg-white/60 hover:bg-white w-2"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {(galleryLength === 0 || isImageExpanded) && (
        <div className="grid grid-cols-2 gap-2 mt-4 w-full animate-stagger-2">
          <button
            onClick={() => handleGenerateImage("regenerate", activeWord)}
            disabled={isImageLoading || isUploading || isConfirmingDelete}
            className="py-3 px-2 bg-gray-50 hover:bg-white text-gray-700 text-[10px] font-bold rounded-xl border-2 border-gray-100 hover:border-[#8B004A]/30 hover:shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={16} strokeWidth={2.5} className="text-[#8B004A]" /> AI Auto
          </button>

          <button
            onClick={() => {
              const userIdea = window.prompt("Custom prompt (e.g., 'A modern neon city'):");
              if (userIdea && userIdea.trim() !== "") {
                handleGenerateImage("refine", activeWord, userIdea);
              }
            }}
            disabled={isImageLoading || isUploading || isConfirmingDelete}
            className="py-3 px-2 bg-gray-50 hover:bg-white text-gray-700 text-[10px] font-bold rounded-xl border-2 border-gray-100 hover:border-[#FFB800]/50 hover:shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider active:scale-95 disabled:opacity-50"
          >
            <Sparkles size={16} strokeWidth={2.5} className="text-[#FFB800]" /> AI Custom
          </button>

          <button
            onClick={() => searchWebForImages(activeWord)}
            disabled={isImageLoading || isUploading || isConfirmingDelete}
            className="py-3 px-2 bg-gray-50 hover:bg-white text-gray-700 text-[10px] font-bold rounded-xl border-2 border-gray-100 hover:border-indigo-200 hover:shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider active:scale-95 disabled:opacity-50"
          >
            <Globe size={16} strokeWidth={2.5} className="text-indigo-500" /> Search Web
          </button>

          <button
            onClick={() => fileInputRef.current.click()}
            disabled={isImageLoading || isUploading || isConfirmingDelete}
            className="py-3 px-2 bg-gray-50 hover:bg-white text-gray-700 text-[10px] font-bold rounded-xl border-2 border-gray-100 hover:border-emerald-200 hover:shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider active:scale-95 disabled:opacity-50"
          >
            <Upload size={16} strokeWidth={2.5} className="text-emerald-500" /> Upload File
          </button>

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleCustomImageUpload}
            className="hidden"
          />
        </div>
      )}

      {typeof document !== "undefined" && createPortal(webSearchModal, document.body)}
    </div>
  );
}