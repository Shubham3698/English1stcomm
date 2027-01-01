import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import {
  ChevronLeft,
  Layers,
  X,
  ArrowRight,
  Volume2,
  PlaySquare
} from "lucide-react";

export default function SavedStreamsDrawer({
  isOpen,
  onClose,
  savedWords,
  groupedStreams,
  activeVideoUrl,
  onLoadStream,
  onJumpToPhrase,
  onSpeak
}) {
  const [selectedStream, setSelectedStream] = useState(null);

  const getYouTubeID = (url) => {
    if (!url) return "";
    if (url.length === 11 && !url.includes("http")) return url;
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : url;
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedStream(null);
    }
  }, [isOpen]);

  return (
    <>
      <div
        className={`fixed inset-0 bg-[#4A0027]/40 backdrop-blur-sm z-[9990] transition-opacity duration-300 ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
        onClick={onClose}
      />

      <div
        className={`fixed top-0 right-0 h-full w-[88%] max-w-[360px] bg-[#F2EFE7] border-l-4 border-[#8B004A] z-[9992] transform transition-transform duration-300 ease-in-out flex flex-col shadow-2xl ${
          isOpen ? "translate-x-0" : "translate-x-full"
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
            onClick={onClose}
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
                      onLoadStream(url);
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
            (groupedStreams[selectedStream] || []).map((item, idx) => (
              <div
                key={idx}
                onClick={() => onJumpToPhrase(item)}
                className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-100 hover:border-[#FFB800] hover:shadow-md transition-all group flex flex-col gap-1.5 cursor-pointer active:scale-[0.98]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSpeak(item.word);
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
    </>
  );
}