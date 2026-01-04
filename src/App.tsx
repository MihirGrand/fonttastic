import { useState, useEffect } from "react";
import { Search, Grid, List, X, Type, ChevronRight, SlidersHorizontal, Info } from "lucide-react";
import type { Font, FontVariant, FontCategory } from "./types/fonts";

function App() {
  const [fonts, setFonts] = useState<Font[]>([]);
  const [filteredFonts, setFilteredFonts] = useState<Font[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFont, setSelectedFont] = useState<Font | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [previewText, setPreviewText] = useState("The quick brown fox jumps over the lazy dog");
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<FontCategory | "all">("all");

  useEffect(() => {
    loadFonts();
  }, []);

  const loadFonts = async () => {
    try {
      const response = await fetch("/fonts.json");
      if (!response.ok) throw new Error("Failed to load fonts.json");
      const data: Font[] = await response.json();

      // Load fonts into the browser API
      const promises = data.flatMap((font) =>
        font.variants.map((variant) => {
          const fontFace = new FontFace(
            `${font.family}-${variant.name}`, // Unique reference name
            `url(${variant.file})`
          );
          return fontFace.load().then((loadedFace) => {
            document.fonts.add(loadedFace);
          });
        })
      );

      await Promise.allSettled(promises);
      setFonts(data);
      setFilteredFonts(data);
      setLoading(false);
    } catch (error) {
      console.error("Error loading fonts:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = fonts;
    if (searchTerm !== "") {
      filtered = filtered.filter((font) =>
        font.family.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (selectedCategory !== "all") {
      filtered = filtered.filter((font) => font.category === selectedCategory);
    }
    setFilteredFonts(filtered);
  }, [searchTerm, fonts, selectedCategory]);

  // Helper to get the "Main" variant for the card view (Regular > First available)
  const getPrimaryVariant = (font: Font): FontVariant => {
    return (
      font.variants.find((v) => v.name.toLowerCase() === "regular") ||
      font.variants.find((v) => v.name.toLowerCase() === "normal") ||
      font.variants[0]
    );
  };

  const categories: { value: FontCategory | "all"; label: string }[] = [
    { value: "all", label: "All" },
    { value: "serif", label: "Serif" },
    { value: "sans-serif", label: "Sans" },
    { value: "monospace", label: "Mono" },
    { value: "display", label: "Display" },
    { value: "handwriting", label: "Hand" },
  ];

  // Dark mode optimized badges
  const getCategoryStyles = (category: FontCategory) => {
    const styles: Record<FontCategory, string> = {
      serif: "bg-orange-500/10 text-orange-400 border-orange-500/20",
      "sans-serif": "bg-blue-500/10 text-blue-400 border-blue-500/20",
      monospace: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      display: "bg-purple-500/10 text-purple-400 border-purple-500/20",
      handwriting: "bg-pink-500/10 text-pink-400 border-pink-500/20",
      other: "bg-gray-500/10 text-gray-400 border-gray-500/20",
    };
    return styles[category] || styles.other;
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-100 selection:bg-indigo-500/30">
      {/* --- Navbar --- */}
      <header className="sticky top-0 z-40 bg-[#0B0F19]/80 backdrop-blur-xl border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Type className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Font<span className="text-indigo-400">tastic</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 bg-gray-900/50 p-1 rounded-lg border border-gray-800">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded-md transition-all ${
                viewMode === "grid"
                  ? "bg-gray-800 text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 rounded-md transition-all ${
                viewMode === "list"
                  ? "bg-gray-800 text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* --- Controls Section --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Search */}
          <div className="lg:col-span-5 relative group">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
            </div>
            <input
              type="text"
              className="block w-full pl-11 pr-4 py-4 bg-gray-900 border border-gray-800 rounded-2xl text-gray-100 placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none transition-all shadow-sm"
              placeholder="Search font families..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Preview Text Input */}
          <div className="lg:col-span-7">
            <input
              type="text"
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
              placeholder="Type something to preview..."
              className="block w-full px-6 py-4 bg-gray-900 border border-gray-800 rounded-2xl text-gray-100 placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none transition-all shadow-sm"
            />
          </div>
        </div>

        {/* --- Filters --- */}
        <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2 mr-4 text-gray-400 text-sm font-medium">
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </div>
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border ${
                selectedCategory === cat.value
                  ? "bg-gray-100 text-gray-900 border-white shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                  : "bg-gray-900/50 text-gray-400 border-gray-800 hover:border-gray-600 hover:text-gray-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
          <div className="ml-auto text-sm text-gray-500">
            {filteredFonts.length} font{filteredFonts.length !== 1 ? "s" : ""} found
          </div>
        </div>

        {/* --- Loading --- */}
        {loading && (
          <div className="py-20 flex flex-col items-center justify-center text-gray-500">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p>Loading your collection...</p>
          </div>
        )}

        {/* --- Content Grid --- */}
        {!loading && (
          <div
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                : "space-y-4"
            }
          >
            {filteredFonts.map((font) => {
              const mainVariant = getPrimaryVariant(font);

              return (
                <div
                  key={font.family}
                  onClick={() => setSelectedFont(font)}
                  className={`
                    group relative bg-gray-900 border border-gray-800 rounded-2xl cursor-pointer overflow-hidden transition-all duration-300
                    hover:border-gray-600 hover:shadow-[0_0_30px_rgba(0,0,0,0.3)] hover:-translate-y-1
                    ${viewMode === "list" ? "flex items-center p-6 gap-8" : "p-6"}
                  `}
                >
                  {/* Card Header */}
                  <div
                    className={`flex items-start justify-between ${
                      viewMode === "list" ? "w-64 shrink-0 flex-col" : "mb-6"
                    }`}
                  >
                    <div>
                      <h3 className="text-xl font-bold text-gray-100 group-hover:text-indigo-400 transition-colors">
                        {font.family}
                      </h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span
                          className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold rounded border ${getCategoryStyles(
                            font.category
                          )}`}
                        >
                          {font.category}
                        </span>
                        <span className="text-xs text-gray-500">{font.variants.length} styles</span>
                      </div>
                    </div>
                    {viewMode === "grid" && (
                      <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <ChevronRight className="w-4 h-4 text-gray-300" />
                      </div>
                    )}
                  </div>

                  {/* Preview Area - Shows ONLY the Main Variant */}
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-3xl text-gray-300 truncate opacity-90 group-hover:opacity-100 transition-opacity"
                      style={{
                        fontFamily: `"${font.family}-${mainVariant.name}"`,
                      }}
                    >
                      {previewText || "The quick brown fox"}
                    </p>

                    {/* Variant Pips */}
                    {viewMode === "grid" && (
                      <div className="mt-6 flex flex-wrap gap-1">
                        {font.variants.slice(0, 5).map((v, i) => (
                          <div
                            key={i}
                            className="h-1 w-6 bg-gray-800 rounded-full group-hover:bg-gray-700 transition-colors"
                            title={v.name}
                          />
                        ))}
                        {font.variants.length > 5 && (
                          <div className="h-1 w-1 bg-gray-700 rounded-full" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && filteredFonts.length === 0 && (
          <div className="text-center py-24 rounded-3xl border border-dashed border-gray-800 bg-gray-900/30">
            <Search className="w-12 h-12 text-gray-700 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-300">No fonts found</h3>
            <p className="text-gray-500 mt-1">Try adjusting your search filters</p>
            <button
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("all");
              }}
              className="mt-6 text-indigo-400 hover:text-indigo-300 font-medium text-sm"
            >
              Clear filters
            </button>
          </div>
        )}
      </main>

      {/* --- Detail Modal --- */}
      {selectedFont && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-[#0B0F19]/90 backdrop-blur-md transition-opacity"
            onClick={() => setSelectedFont(null)}
          />

          {/* Modal Card */}
          <div className="relative w-full max-w-5xl bg-[#131926] rounded-3xl shadow-2xl border border-gray-800 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-8 py-6 border-b border-gray-800 flex items-center justify-between bg-[#131926] z-10">
              <div>
                <h2 className="text-3xl font-bold text-white mb-2">{selectedFont.family}</h2>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 text-xs font-bold uppercase tracking-wide rounded border ${getCategoryStyles(
                      selectedFont.category
                    )}`}
                  >
                    {selectedFont.category}
                  </span>
                  <span className="text-gray-500 text-sm flex items-center gap-1">
                    <Info className="w-3.5 h-3.5" />
                    {selectedFont.variants.length} styles included
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSelectedFont(null)}
                className="p-2 rounded-xl bg-gray-800/50 hover:bg-red-500/10 hover:text-red-400 text-gray-400 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="overflow-y-auto p-8 space-y-10 custom-scrollbar">
              {/* Large Input for Modal */}
              <div className="sticky top-0 bg-[#131926]/95 backdrop-blur pb-6 z-10 border-b border-gray-800/50 -mx-2 px-2">
                <input
                  type="text"
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  className="w-full bg-transparent text-4xl font-light text-gray-500 placeholder-gray-700 outline-none border-none focus:ring-0 p-0"
                  placeholder="Type to preview..."
                />
              </div>

              <div className="space-y-12">
                {selectedFont.variants.map((variant, idx) => (
                  <div key={idx} className="group">
                    <div className="flex items-center gap-4 mb-4">
                      <span className="text-xs font-semibold uppercase tracking-widest text-indigo-400/80 bg-indigo-500/5 px-2 py-1 rounded">
                        {variant.name}
                      </span>
                      <div className="h-px bg-gray-800 flex-1 group-hover:bg-gray-700 transition-colors" />
                    </div>

                    <div className="space-y-4">
                      {/* Main Preview */}
                      <p
                        className="text-5xl text-gray-100 break-words leading-tight"
                        style={{ fontFamily: `"${selectedFont.family}-${variant.name}"` }}
                      >
                        {previewText || "The quick brown fox"}
                      </p>

                      {/* Alphabet Strips */}
                      <div
                        className="text-lg text-gray-600 space-y-1 opacity-50 group-hover:opacity-100 transition-opacity duration-300"
                        style={{ fontFamily: `"${selectedFont.family}-${variant.name}"` }}
                      >
                        <p>ABCDEFGHIJKLMNOPQRSTUVWXYZ</p>
                        <p>abcdefghijklmnopqrstuvwxyz 0123456789</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-gray-800 bg-gray-950/50 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-start gap-3 text-sm text-gray-500">
            <Info className="w-5 h-5 shrink-0 mt-0.5" />
            <p>
              <strong className="text-gray-400 font-semibold">Disclaimer:</strong> All fonts and
              their associated rights belong to their respective creators and owners. This
              application is intended for personal reference and preview purposes only. No
              commercial use is permitted without proper licensing from the original font makers.
            </p>
          </div>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(31, 41, 55, 0.5);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(75, 85, 99, 0.8);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(99, 102, 241, 0.5);
        }
      `}</style>
    </div>
  );
}

export default App;
